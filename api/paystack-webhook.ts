import type { VercelRequest, VercelResponse } from '@vercel/node';
import { FieldValue } from 'firebase-admin/firestore';
import crypto from 'crypto';
import { adminDb } from '../server/firebase-admin.js';
import { confirmFoodBatchReservation } from '../server/food-batch.js';
import { creditWallet, ensureWalletUser, WALLET_FUNDING_MAX, WALLET_FUNDING_MIN, resolveFundingAmount, markFundingIntentUsed } from '../server/wallet.js';
import { resolveOrderVertical } from '../src/services/orderVertical.js';
import { calculateServerOrderTotal, validateAndResolveOrderHostel } from '../server/order-utils.js';
import { claimFirstOrderDiscount, mergeDiscountOntoOrder } from '../server/first-order-discount.js';
import { recordEvent, monitoringFromError } from '../server/monitoring.js';
import { resolveFoodGroupPricing } from '../src/services/groupPricing.js';
import { formatCafeteriaSectionLabel } from '../src/services/cafeterias.js';
import { createTrackingToken } from '../server/order-tracking.js';

export const config = { api: { bodyParser: false } };

async function readRawRequestBody(req: VercelRequest): Promise<Buffer> {
    const existing = (req as any).rawBody ?? req.body;
    if (Buffer.isBuffer(existing)) return existing;
    if (typeof existing === 'string') return Buffer.from(existing);
    if (existing !== undefined && existing !== null) return Buffer.from(JSON.stringify(existing));

    const chunks: Buffer[] = [];
    for await (const chunk of req as any) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
}

function metadataValue(metadata: any, key: string) {
    if (metadata?.[key] !== undefined && metadata?.[key] !== null) return metadata[key];
    const field = Array.isArray(metadata?.custom_fields)
        ? metadata.custom_fields.find((item: any) => item?.variable_name === key || item?.display_name === key)
        : null;
    return field?.value;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
    // Paystack only sends POST
    if (req.method !== 'POST') return res.status(405).end();

    try {
        const db = adminDb();

        const paystackSecret = process.env.PAYSTACK_SECRET_KEY;
        const relaySecret = process.env.ICA_WEBHOOK_RELAY_SECRET;

        // Read the original request bytes because ICA signs the exact JSON it forwards.
        const rawBody = await readRawRequestBody(req);
        const signatureMatches = (secret: string | undefined, signature: string | string[] | undefined) => {
            if (!secret || typeof signature !== 'string' || !/^[a-f0-9]{128}$/i.test(signature)) return false;
            const expected = crypto.createHmac('sha512', secret).update(rawBody).digest();
            const provided = Buffer.from(signature, 'hex');
            return provided.length === expected.length && crypto.timingSafeEqual(provided, expected);
        };

        // Paystack direct signatures remain supported during migration. Once the
        // dashboard points to ICA, forwarded requests authenticate with its relay secret.
        const isPaystackSigned = signatureMatches(paystackSecret, req.headers['x-paystack-signature']);
        const isIcaRelaySigned = signatureMatches(relaySecret, req.headers['x-ica-relay-signature']);

        if (!isPaystackSigned && !isIcaRelaySigned) {
            console.warn('[Webhook] Invalid signature');
            await recordEvent({
                severity: 'high',
                category: 'payment',
                service: 'webhook',
                eventType: 'webhook_failed',
                humanTitle: 'Paystack webhook signature was invalid',
                humanSummary: 'A webhook was rejected because its signature did not match. This can be a configuration problem or an untrusted request.',
                suggestedAction: 'Confirm PAYSTACK_SECRET_KEY or ICA_WEBHOOK_RELAY_SECRET is configured correctly and that the Paystack webhook points to ICA.',
                errorCode: 'INVALID_WEBHOOK_SIGNATURE',
                endpoint: '/api/paystack-webhook',
                httpStatus: 401,
            });
            return res.status(401).end();
        }

        const event = JSON.parse(rawBody.toString('utf8'));

        // 2. Only process successful and failed charges
        if (event.event !== 'charge.success' && event.event !== 'charge.failed') {
            return res.status(200).json({ received: true });
        }

        const paymentData = event.data;
        const reference = paymentData.reference;
        const metadata = paymentData.metadata || {};
        const paidAmount = paymentData.amount / 100;

        const walletPurpose = String(metadataValue(metadata, 'purpose') || '').toUpperCase();
        const walletSource = String(metadataValue(metadata, 'source') || '').toLowerCase();
        const isWalletFunding = walletSource === 'calebnet_wallet' || walletPurpose === 'CALEBNET_WALLET_FUNDING';

        if (isWalletFunding) {
            if (event.event === 'charge.failed') {
                console.log(`[Webhook] CalebNet wallet funding failed: ${reference}`);
                return res.status(200).json({ received: true, failed: true, walletFunding: true });
            }

            const userId = String(metadataValue(metadata, 'userId') || '').trim();
            if (!userId) {
                console.warn(`[Webhook] Wallet funding missing userId: ${reference}`);
                return res.status(200).json({ received: true, error: true, walletFunding: true, reason: 'missing_user_id' });
            }

            // Amount range is validated after intent resolution below — a Paystack
            // surcharge on the charged amount must not reject a valid funding.

            await ensureWalletUser(userId, {
                email: metadataValue(metadata, 'email') || paymentData.customer?.email || null,
                displayName: metadataValue(metadata, 'displayName') || null,
                phoneNumber: metadataValue(metadata, 'phoneNumber') || null,
            });

            // Credit what the user ASKED to fund (server-recorded intent), not what
            // Paystack reports as charged — surcharges never leak into the wallet.
            const intent = await resolveFundingAmount(userId, reference, paidAmount);
            const creditAmount = intent ? intent.amount : paidAmount;
            if (intent) {
                console.info(`[Webhook] ${reference} crediting intent amount ₦${creditAmount} (charged ₦${paidAmount})`);
            }
            if (!Number.isFinite(creditAmount) || creditAmount < WALLET_FUNDING_MIN || creditAmount > WALLET_FUNDING_MAX) {
                console.warn(`[Webhook] Wallet funding amount outside allowed range: ${reference} (${creditAmount})`);
                return res.status(200).json({ received: true, error: true, walletFunding: true, reason: 'invalid_amount' });
            }

            const result = await creditWallet({
                userId,
                amount: creditAmount,
                reference,
                purpose: 'WALLET_FUNDING',
                relatedOrderId: null,
                metadataSafe: {
                    source: 'paystack_webhook',
                    paystackStatus: paymentData.status,
                    channel: paymentData.channel || null,
                    paidAt: paymentData.paid_at || paymentData.paidAt || null,
                    customerEmail: paymentData.customer?.email || null,
                    chargedAmount: paidAmount,
                    creditedFromIntent: !!intent,
                },
            });

            if (intent) {
                await markFundingIntentUsed(reference).catch(err =>
                    console.warn(`[Webhook] Failed to mark intent used: ${reference}`, err));
            }

            console.log(`[Webhook] CalebNet wallet funding credited: ${reference} alreadyProcessed=${result.alreadyProcessed}`);
            return res.status(200).json({ received: true, walletFunding: true, credited: true, alreadyProcessed: result.alreadyProcessed });
        }

        // 3. Idempotent — check if order already exists
        const vertical = resolveOrderVertical(metadata);
        const isMartOrder = vertical === 'MART';
        const isFashionOrder = vertical === 'FASHION';
        const orderRef = db.collection('orders').doc(reference);
        const existingDoc = await orderRef.get();

        if (existingDoc.exists) {
            const existingData = existingDoc.data()!;

            // Handle failed charges
            if (event.event === 'charge.failed') {
                if (existingData.status === 'PENDING_PAYMENT') {
                    await orderRef.update({
                        status: 'FAILED',
                        paymentStatus: paymentData.status || 'failed',
                        paymentMessage: paymentData.gateway_response || 'Payment failed',
                        updatedAt: FieldValue.serverTimestamp()
                    });
                    console.log(`[Webhook] Marked pre-saved order as FAILED: ${reference}`);

                    // Free batch slot reservation if applicable
                    if (existingData.foodBatchDayId) {
                        try {
                            const batchDayRef = db.collection('food_batch_days').doc(existingData.foodBatchDayId);
                            await batchDayRef.update({
                                reservedSlots: FieldValue.increment(-1),
                            });
                            console.log(`[Webhook] Freed batch slot for failed payment: ${existingData.foodBatchDayId}`);
                        } catch (batchErr) {
                            console.warn('[Webhook] Failed to free batch slot (non-blocking):', batchErr);
                        }
                    }
                }
                return res.status(200).json({ received: true, failed: true });
            }

            // Pre-saved order (items already complete) — just flip status to PAID
            if (existingData.source === 'pre_saved' && ['PENDING_PAYMENT', 'FAILED'].includes(existingData.status)) {
                let discountFields: any = {};
                try {
                    const { netDeliveryFee } = await calculateServerOrderTotal(db, { ...existingData, ...metadata });
                    const firstOrderEval = await claimFirstOrderDiscount(db, {
                        userId: existingData.userId || existingData.iConId || metadataValue(metadata, 'userId') || metadataValue(metadata, 'iConId'),
                        orderId: existingData.orderId || reference,
                        netDeliveryFee,
                        isFood: vertical === 'FOOD',
                        studentName: existingData.fullName || existingData.studentName || '',
                        email: existingData.email || metadataValue(metadata, 'email') || '',
                        paymentReference: reference,
                    });
                    discountFields = firstOrderEval.applied
                        ? mergeDiscountOntoOrder({ breakdown: existingData.breakdown }, firstOrderEval)
                        : {};
                } catch (discountErr) {
                    console.warn('[Webhook] First-order discount claim failed (non-blocking):', discountErr);
                }

                await orderRef.update({
                    status: 'PAID',
                    source: 'webhook_confirmed',
                    // Stamp the vertical if pre-save wrote before the branches existed
                    ...(existingData.orderType ? {} : { type: vertical === 'FASHION' ? 'fashion' : vertical === 'MART' ? 'mart' : existingData.type || 'plate', orderType: vertical }),
                    paymentStatus: paymentData.status || 'success',
                    paymentMessage: paymentData.gateway_response || 'Payment confirmed',
                    paidAt: paymentData.paid_at || null,
                    ...discountFields,
                    updatedAt: FieldValue.serverTimestamp()
                });
                console.log(`[Webhook] Confirmed pre-saved order: ${reference}`);
                await recordEvent({
                    severity: 'info',
                    category: 'payment',
                    service: 'webhook',
                    eventType: 'webhook_received',
                    humanTitle: 'Paystack webhook confirmed a paid order',
                    humanSummary: 'A pre-saved order was marked paid after Paystack confirmed the charge.',
                    paymentReference: reference,
                    orderId: existingData.orderId,
                    persistDocument: false,
                });

                if (existingData.foodBatchDayId) {
                    try {
                        await confirmFoodBatchReservation({
                            db,
                            orderRef,
                            reference,
                            paidAmount,
                        });
                        console.log(`[Webhook] Confirmed batch slot for ${existingData.foodBatchDayId}`);
                    } catch (batchErr) {
                        console.warn('[Webhook] Failed to confirm batch slot (non-blocking):', batchErr);
                    }
                }

                // Send admin notification since this is the payment confirmation
                try {
                    const adminMsg = `${existingData.fullName} just ordered from ${existingData.hostelName || existingData.hostel}`;
                    const notifyIsMart = existingData.type === 'mart' || isMartOrder;
                    const notifyIsFashion = existingData.type === 'fashion' || isFashionOrder;
                    const notifyLink = notifyIsFashion ? '/admin/fashion/orders' : (notifyIsMart ? '/admin/mart/orders' : '/admin/orders');
                    await db.collection('notifications').add({
                        userId: 'admin',
                        title: notifyIsFashion ? 'New Fashion Order Received' : (notifyIsMart ? 'New Mart Order' : 'New Order Received'),
                        message: adminMsg,
                        type: 'order',
                        link: notifyLink,
                        isRead: false,
                        createdAt: FieldValue.serverTimestamp()
                    });

                    // Push notification to admin
                    const adminsSnap = await db.collection('users').where('role', '==', 'ADMIN').get();
                    let allAdminTokens: string[] = [];
                    adminsSnap.docs.forEach(doc => {
                        const data = doc.data();
                        if (data.fcmTokens && Array.isArray(data.fcmTokens)) {
                            allAdminTokens = [...allAdminTokens, ...data.fcmTokens];
                        }
                    });
                    if (allAdminTokens.length > 0 && process.env.INTERNAL_API_KEY) {
                        const protocol = req.headers['x-forwarded-proto'] || 'https';
                        const host = req.headers.host || 'calebdeck.com';
                        const apiUrl = `${protocol}://${host}/api/send-push`;
                        await fetch(apiUrl, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json', 'X-Api-Key': process.env.INTERNAL_API_KEY },
                            body: JSON.stringify({ title: notifyIsMart ? 'New Mart Order' : 'New Order', body: adminMsg, tokens: allAdminTokens, link: notifyLink })
                        }).catch(err => console.error('[Webhook] Push error:', err));
                    }
                } catch (err) {
                    console.error('[Webhook] Notification error on pre-saved confirm:', err);
                }

                return res.status(200).json({ received: true, confirmed: true });
            }

            // Already fully created by verify-payment — don't touch
            if (existingData.source !== 'webhook') {
                console.log(`[Webhook] Complete order already exists for ref: ${reference}`);
                return res.status(200).json({ received: true, duplicate: true });
            }

            // Our own webhook skeleton — already exists
            console.log(`[Webhook] Webhook skeleton already exists for ref: ${reference}`);
            await recordEvent({
                severity: 'info',
                category: 'payment',
                service: 'webhook',
                eventType: 'duplicate_payment_reference',
                humanTitle: 'Duplicate payment webhook received',
                humanSummary: 'Paystack sent a webhook for a reference that already exists. The existing order was left unchanged.',
                paymentReference: reference,
                endpoint: '/api/paystack-webhook',
                persistDocument: true,
            });
            return res.status(200).json({ received: true, duplicate: true });
        }

        // 4. Try to extract order data from Paystack metadata
        // 4b. GUARD: Only process CalebDeck transactions
        // If this transaction has no CalebDeck-specific metadata, it belongs to another product
        // sharing the same Paystack account (e.g. IES). Silently ignore it.
        const isCalebDeck = metadata.orderId?.startsWith('CD-') ||
            metadata.cafeteriaId ||
            metadata.hostel ||
            String(metadata.orderType || '').toUpperCase() === 'MART' ||
            String(metadata.orderType || '').toUpperCase() === 'FASHION' ||
            metadata.source === 'calebdeck';

        if (!isCalebDeck) {
            console.log(`[Webhook] Ignoring non-CalebDeck transaction: ${reference} (amount: ${paidAmount})`);
            return res.status(200).json({ received: true, ignored: true, reason: 'not_calebdeck' });
        }

        // 4c. GUARD: If the charge failed and it's a new order (not pre-saved), ignore it entirely.
        if (event.event === 'charge.failed') {
            console.log(`[Webhook] Ignoring failed new order: ${reference}`);
            return res.status(200).json({ received: true, ignored: true, reason: 'failed_transaction' });
        }

        const hostelValidation = await validateAndResolveOrderHostel(db, metadata, {
            enforceActiveAndAck: false,
        });

        const resolvedCafeLabel = (!isMartOrder && !isFashionOrder)
            ? formatCafeteriaSectionLabel(metadata.cafeteriaId, metadata.sectionId, metadata.cafeteriaDisplay || metadata.cafeteria)
            : '';

        const orderDoc: any = {
            orderId: metadata.orderId || `CD-WH-${Math.floor(10000 + Math.random() * 90000)}`,
            userId: metadataValue(metadata, 'userId') || null,
            fullName: metadata.fullName || metadata.studentName || 'Unknown (Webhook)',
            studentName: metadata.fullName || metadata.studentName || '',
            phone: metadata.phone || '',
            hostel: metadata.hostel || '',
            hostelName: metadata.hostelName || '',
            ...hostelValidation.hostelFields,
            instructions: metadata.instructions || '',
            total: paidAmount,
            cafeteria: resolvedCafeLabel !== 'Not recorded' ? resolvedCafeLabel : (metadata.cafeteria || ''),
            cafeteriaDisplay: resolvedCafeLabel !== 'Not recorded' ? resolvedCafeLabel : '',
            cafeteriaId: metadata.cafeteriaId || '',
            sectionId: metadata.sectionId || 'none',
            deliveryMode: metadata.deliveryMode || 'solo',
            groupSize: 1,
            deliveryType: metadata.deliveryType || 'INSTANT',
            trackingToken: createTrackingToken(),
            paymentReference: reference,
            assignedRiderId: null,
            batchId: null,
            status: 'PAID',
            source: 'webhook', // Mark as webhook-created for debugging
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp()
        };

        if (orderDoc.deliveryType === 'BATCH') {
            orderDoc.foodBatchId = metadata.selectedBatchId || metadata.foodBatchId || null;
            orderDoc.foodBatchName = metadata.foodBatchName || 'Scheduled Batch';
            orderDoc.orderWindowStart = metadata.orderWindowStart || null;
            orderDoc.orderWindowEnd = metadata.orderWindowEnd || null;
            orderDoc.deliveryWindowStart = metadata.deliveryWindowStart || null;
            orderDoc.deliveryWindowEnd = metadata.deliveryWindowEnd || null;
        }

        if (isMartOrder) {
            orderDoc.type = 'mart';
            orderDoc.orderType = 'MART';
            orderDoc.items = metadata.items || [];
            orderDoc.totalAmount = paidAmount;
            orderDoc.subtotal = metadata.subtotal || (paidAmount - (metadata.deliveryFee || 1500));
            orderDoc.deliveryFee = metadata.deliveryFee || 1500;
            delete orderDoc.total;
            delete orderDoc.cafeteria;
            delete orderDoc.cafeteriaId;
            delete orderDoc.sectionId;
            delete orderDoc.deliveryMode;
            delete orderDoc.groupSize;
        } else if (isFashionOrder) {
            orderDoc.type = 'fashion';
            orderDoc.orderType = 'FASHION';
            orderDoc.items = metadata.items || [];
            orderDoc.totalAmount = paidAmount;
            orderDoc.subtotal = metadata.subtotal || (paidAmount - (metadata.deliveryFee || 1500));
            orderDoc.deliveryFee = metadata.deliveryFee || 1500;
            orderDoc.fashionBatchName = metadata.fashionBatchName || null;
            orderDoc.expectedArrivalDate = metadata.expectedArrivalDate || null;
            orderDoc.fashionBatchStatus = metadata.fashionBatchStatus || null;
            delete orderDoc.total;
            delete orderDoc.cafeteria;
            delete orderDoc.cafeteriaId;
            delete orderDoc.sectionId;
            delete orderDoc.deliveryMode;
            delete orderDoc.groupSize;
        } else if (metadata.type === 'combo') {
            orderDoc.type = 'combo';
            orderDoc.orderType = 'FOOD';
            orderDoc.comboId = metadata.comboId;
            orderDoc.comboName = metadata.comboName;
            orderDoc.comboItems = metadata.comboItems || [];
            orderDoc.quantity = metadata.quantity || 1;
            orderDoc.plateCount = metadata.quantity || 1;
            orderDoc.basePrice = metadata.basePrice || 0;
            try {
                const foodGroup = resolveFoodGroupPricing(metadata);
                orderDoc.deliveryMode = foodGroup.deliveryMode;
                orderDoc.groupSize = foodGroup.groupSize;
                orderDoc.quantity = foodGroup.plateCount;
                orderDoc.plateCount = foodGroup.plateCount;
            } catch {
                orderDoc.deliveryMode = 'solo';
                orderDoc.groupSize = 1;
            }
        } else {
            orderDoc.type = 'plate';
            orderDoc.orderType = 'FOOD';
            orderDoc.plates = metadata.plates || [];
            orderDoc.drinksSnacks = metadata.drinksSnacks || [];
            orderDoc.plateCount = metadata.plateCount || 1;
            try {
                const foodGroup = resolveFoodGroupPricing(metadata);
                orderDoc.deliveryMode = foodGroup.deliveryMode;
                orderDoc.groupSize = foodGroup.groupSize;
                orderDoc.plateCount = foodGroup.plateCount;
            } catch {
                orderDoc.deliveryMode = 'solo';
                orderDoc.groupSize = 1;
            }
        }

        try {
            const { netDeliveryFee } = await calculateServerOrderTotal(db, { ...metadata, ...orderDoc });
            const firstOrderEval = await claimFirstOrderDiscount(db, {
                userId: orderDoc.userId || metadataValue(metadata, 'userId') || metadataValue(metadata, 'iConId'),
                orderId: orderDoc.orderId || reference,
                netDeliveryFee,
                isFood: !isMartOrder && !isFashionOrder,
                studentName: orderDoc.fullName || orderDoc.studentName || '',
                email: metadataValue(metadata, 'email') || paymentData.customer?.email || '',
                paymentReference: reference,
            });
            Object.assign(orderDoc, mergeDiscountOntoOrder(orderDoc, firstOrderEval));
        } catch (discountErr) {
            console.warn('[Webhook] First-order discount claim failed (non-blocking):', discountErr);
        }

        await orderRef.set(orderDoc);
        console.log(`[Webhook] Created order ${reference} from ref: ${reference}`);
        await recordEvent({
            severity: 'info',
            category: 'payment',
            service: 'webhook',
            eventType: 'webhook_received',
            humanTitle: 'Paystack webhook created an order',
            humanSummary: 'A webhook created an order after payment because no pre-saved document was found.',
            paymentReference: reference,
            orderId: orderDoc.orderId,
            persistDocument: false,
        });

        // 5. Admin notification
        try {
            const adminMsg = `${orderDoc.fullName} just ordered from ${orderDoc.hostelName || orderDoc.hostel}`;
            const notifyLink = isFashionOrder ? '/admin/fashion/orders' : (isMartOrder ? '/admin/mart/orders' : '/admin/orders');
            await db.collection('notifications').add({
                userId: 'admin',
                title: isFashionOrder ? 'New Fashion Order Received' : (isMartOrder ? 'New Mart Order' : 'New Order Received'),
                message: adminMsg,
                type: 'order',
                link: notifyLink,
                isRead: false,
                createdAt: FieldValue.serverTimestamp()
            });

            // 6. Trigger Admin Push Notification
            const adminsSnap = await db.collection('users').where('role', '==', 'ADMIN').get();
            let allAdminTokens: string[] = [];
            
            adminsSnap.docs.forEach(doc => {
                const data = doc.data();
                if (data.fcmTokens && Array.isArray(data.fcmTokens)) {
                    allAdminTokens = [...allAdminTokens, ...data.fcmTokens];
                }
            });
            
            if (allAdminTokens.length > 0 && process.env.INTERNAL_API_KEY) {
                const protocol = req.headers['x-forwarded-proto'] || 'https';
                const host = req.headers.host || 'calebdeck.com'; 
                const apiUrl = `${protocol}://${host}/api/send-push`;
                
                await fetch(apiUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Api-Key': process.env.INTERNAL_API_KEY
                    },
                    body: JSON.stringify({
                        title: isMartOrder ? 'New Mart Order' : 'New Order',
                        body: adminMsg,
                        tokens: allAdminTokens,
                        link: notifyLink
                    })
                }).catch(err => console.error('[Webhook] API Push error:', err));
            }
        } catch (err) {
            console.error('[Webhook] Notification error:', err);
        }

        return res.status(200).json({ received: true, created: true, orderId: reference });
    } catch (error: any) {
        console.error('[Webhook] Error:', error);
        const parsed = monitoringFromError(error);
        await recordEvent({
            severity: 'critical',
            category: 'payment',
            service: 'webhook',
            eventType: 'webhook_failed',
            humanTitle: 'Paystack webhook processing failed',
            humanSummary: 'Paystack notified CalebDeck about a payment, but the webhook could not be processed.',
            suggestedAction: 'Inspect the related payment reference in Paystack and System Health. Do not mark orders paid from the webhook failure alone.',
            errorMessage: parsed.message,
            errorCode: parsed.errorCode || 'WEBHOOK_FAILED',
            stack: parsed.stack,
            endpoint: '/api/paystack-webhook',
            component: 'api/paystack-webhook',
        });
        // Return 200 to prevent Paystack retries on our errors
        return res.status(200).json({ received: true, error: true });
    }
}

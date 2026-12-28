// Public copy only. No account data, live prices or remote lookups.
export const origin = 'https://calebdeck.com';
export const pages = {
  '/': [
    'CalebDeck | Streetwear fashion, student businesses and social gaming',
    'CalebDeck is a product of iGLOBALS Technology Inc. It began at Caleb University in Nigeria. Today you can shop for an outfit, find a student-owned business or check when you can join friends in Caleb Life.',
    'Streetwear fashion',
    'Browse CalebDeck Fashion for T-shirts, footwear, bags and accessories. Open an item to see the current options. At checkout, review the delivery location and the next batch schedule before paying.',
    'Student businesses',
    'CalebDeck Business showcases products from student entrepreneurs and independent brands. Follow a listing to contact the seller directly on WhatsApp about availability and delivery.',
    'Social gaming',
    'Caleb Life is a 3D campus game set at Caleb University. Visit its page to check access before signing in with your existing CalebDeck account.'
  ],
  '/fashion': [
    'CalebDeck Fashion | Streetwear fashion',
    'Explore curated apparel, statement tees, footwear, bags and accessories. Open the store with JavaScript enabled to browse current products and see the options available for each piece.',
    'Choosing an item',
    'Check the product page for details and current pricing. Select the size or other options offered for that item before adding it to your cart. Review quantities and the full cost at checkout.',
    'Delivery and receipts',
    'CalebDeck Fashion groups orders into batches. Check the schedule and available Lagos or campus delivery options at checkout. Sign in to My Orders to review your receipt and follow order updates. For help with an existing purchase, contact support with your order reference.'
  ],
  '/business': [
    'CalebDeck Business | Discover student brands',
    'Find products from student entrepreneurs and independent brands. The showcase helps shoppers discover sellers and gives founders a place to introduce their work to the CalebDeck community.',
    'For shoppers',
    'Open a listing to see the product and the business behind it. Use the WhatsApp link to ask the seller about sizes, stock, pricing and delivery. Confirm the terms with the seller before placing an order.',
    'For business owners',
    'Open the business showcase with JavaScript enabled and follow the brand registration instructions. Prepare your business name and contact number. If you already have access, use the vendor dashboard to manage your listings. Keep account and activation links private.'
  ],
  '/caleb-life': [
    'Caleb Life | Social gaming at Caleb University',
    'Caleb Life is a 3D campus simulation from CalebDeck. The game brings familiar university places and activities together, from the walk to New Cafeteria to meeting friends in a hostel.',
    'Inside the game',
    'The campus experience includes a virtual hostel, nearby chat and Ayo, a traditional board game played with seeds. Choose a nickname and a virtual bed for your character. Keep your real room number and other personal details out of chat.',
    'Checking access',
    'Open this page with JavaScript enabled to check the current release status. When play is available, sign in through CalebDeck with i-CON. If you see an in-development notice, public entry is closed. A private test may be available only to invited accounts.'
  ],
  '/about': [
    'About CalebDeck',
    'CalebDeck is a product of iGLOBALS Technology Inc. It started at Caleb University in Nigeria, where students used it to order meals, shop for essentials and access campus services.',
    'What we do today',
    'CalebDeck Fashion brings curated streetwear and accessories to shoppers. CalebDeck Business helps student entrepreneurs put their products in front of visitors and answer enquiries directly. Caleb Life explores social gaming through a virtual university campus.',
    'How to reach the team',
    'Visit Contact for questions about a purchase, business listing or partnership. Our Journey explains why the original campus services ended and how the team chose its current products.'
  ],
  '/learn-more': [
    'Our journey at CalebDeck',
    'More than a thousand students used CalebDeck during its first chapter at Caleb University. Food delivery, CalebDeck Mart and CalebNet helped students handle everyday tasks on campus.',
    'What changed',
    'These three services have closed to new orders. Students can still review past receipts through My Orders. Support can help with historical payments and i-CON Wallet questions.',
    'Where we are going',
    'The team now focuses on curated clothing through CalebDeck Fashion, discovery for independent sellers through CalebDeck Business, and campus social gaming through Caleb Life. Visit each product page to see what is available today and how to take part.'
  ],
  '/contact': [
    'Contact CalebDeck',
    'Reach CalebDeck customer support on WhatsApp at +234 807 255 0635. The team handles questions about fashion orders, historical receipts, i-CON Wallet transactions, business listings and partnerships.',
    'Order or payment enquiries',
    'Check My Orders for the receipt first. Share the order reference, the date and a short description of what happened. Remove unrelated personal details from screenshots. Never send a password, payment PIN, full card number or one-time code.',
    'Business and partnership enquiries',
    'Include the name of your business, a public link to the listing if you have one and the change or collaboration you want to discuss. For an item sold directly by an independent brand, use the seller contact on its listing.'
  ],
  '/support': [
    'CalebDeck support',
    'For help with a CalebDeck Fashion order, your i-CON Wallet or an earlier purchase, contact the team on WhatsApp at +234 807 255 0635. Include the relevant reference and explain what you need help with.',
    'Where is my order?',
    'Fashion items are delivered in scheduled batches. Check the delivery option you selected at checkout and open My Orders for progress and receipts. Contact support if an update is missing.',
    'Can I still use the campus services?',
    'Food delivery, CalebDeck Mart and CalebNet have closed to new orders. Historical receipts remain accessible. Visit the Caleb Life page for game access information or open Business to contact a featured seller.'
  ],
  '/privacy': [
    'CalebDeck privacy policy',
    'CalebDeck is a product of iGLOBALS Technology Inc. The service collects personal information including names, email addresses, phone numbers and delivery preferences. Secure payment gateways process payment method details.',
    'How we use information',
    'We use this information to maintain the service, process transactions, send related notices and respond to customer support requests. Usage analysis helps us improve the service and identify, prevent and address technical issues.',
    'Security and questions',
    'We use commercially acceptable means to protect personal information. No method of internet transmission or electronic storage can guarantee absolute security. For privacy questions, contact CalebDeck on WhatsApp at +234 807 255 0635.'
  ],
  '/terms': [
    'CalebDeck terms of service',
    'Using CalebDeck means accepting its terms of service. CalebDeck is a product of iGLOBALS Technology Inc. The use license permits a temporary download of one copy of the materials for personal, non-commercial viewing.',
    'Use of materials',
    'The license restricts copying, modifying, commercial use, public display, reverse engineering and mirroring of materials. Keep copyright and other proprietary notices intact.',
    'Before using the service',
    'Review the full terms for details on disclaimers, liability, accuracy, external links, changes to the terms and governing law. If you have questions about these terms, contact CalebDeck on WhatsApp at +234 807 255 0635.'
  ]
};

export function markdown(path) {
  const [title, intro, ...sections] = pages[path];
  const lines = ['# ' + title, intro];
  for (let i = 0; i < sections.length; i += 2) lines.push('## ' + sections[i], sections[i+1]);
  lines.push('## Explore CalebDeck', Object.keys(pages).filter(p => p !== path)
    .map(p => '- [' + pages[p][0].split(' | ')[0] + '](' + origin + p + ')').join('\n'));
  return lines.join('\n\n') + '\n';
}

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Logo } from '../../components/design-system/Logo';
import { Card } from '../../components/design-system/Card';
import { ShieldCheck, ArrowLeft, Loader2, ShieldAlert, Lock } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useTheme } from '../../../context/ThemeContext';
import {
  GoogleAuthProvider,
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import { auth } from '../../../services/firebase';
import { useAuth } from '../../../context/AuthContext';
import { verifyAdminGoogleSession } from '../../../services/adminAuth';
import { trackAdminLoginAttempt } from '../../../services/analytics';
import { BRAND_CONFIG } from '../../../config/brand';
import { isAdminLoginReady } from '../../../services/adminLoginState';

export default function AdminLogin() {
  const [loading, setLoading] = useState(false);
  const [checkingRedirect, setCheckingRedirect] = useState(true);
  const [error, setError] = useState('');
  const [verifiedUid, setVerifiedUid] = useState<string | null>(null);
  const attemptedUid = useRef<string | null>(null);
  const navigate = useNavigate();
  const { studentTheme } = useTheme();
  const { user } = useAuth();
  const isDark = studentTheme === 'dark';

  const verifyCurrentGoogleUser = useCallback(
    async (expectedUid: string) => {
      attemptedUid.current = expectedUid;
      setLoading(true);
      setVerifiedUid(null);
      setError('');
      try {
        const result = await verifyAdminGoogleSession();
        // The allowlist response must belong to the still-current Firebase account.
        if (!result.authorized || result.uid !== expectedUid || auth.currentUser?.uid !== expectedUid) {
          throw new Error('Google session changed. Please select your approved account again.');
        }
        setVerifiedUid(expectedUid);
        // The server's authenticated audit contains the account attribution.
        // Analytics must not interfere with completing sign-in.
        try { trackAdminLoginAttempt('google-admin', true); } catch { /* non-blocking */ }
      } catch (err: any) {
        try { trackAdminLoginAttempt('google-admin', false); } catch { /* non-blocking */ }
        setError(err?.message || 'Could not verify admin access. Please try again.');
        if (auth.currentUser?.uid === expectedUid) {
          try { await signOut(auth); } catch { /* ignore sign-out failure */ }
        }
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Firestore's role snapshot can lag the successful allowlist API response.
  // Never navigate until AuthContext and the current Firebase session both
  // agree on the same verified administrator.
  const roleReady = isAdminLoginReady(verifiedUid, user, auth.currentUser?.uid);
  useEffect(() => {
    if (roleReady) navigate('/admin', { replace: true });
  }, [roleReady, navigate]);

  useEffect(() => {
    if (!verifiedUid || roleReady) return;
    const timeout = window.setTimeout(() => {
      setVerifiedUid(null);
      setError('Google access was approved, but your admin profile has not synced yet. Check your connection and try again.');
    }, 20000);
    return () => window.clearTimeout(timeout);
  }, [verifiedUid, roleReady]);

  // A restored admin session is verified against the allowlist before
  // forwarding. Do not race the popup or the redirect-result handler.
  useEffect(() => {
    if (checkingRedirect || loading || verifiedUid || user?.role !== 'ADMIN') return;
    if (auth.currentUser?.uid !== user.uid || attemptedUid.current === user.uid) return;
    void verifyCurrentGoogleUser(user.uid);
  }, [checkingRedirect, loading, verifiedUid, user, verifyCurrentGoogleUser]);

  // Complete Google sign-in if returning from mobile/iOS PWA redirect flow
  useEffect(() => {
    let active = true;
    const handleRedirect = async () => {
      try {
        const result = await getRedirectResult(auth);
        if (active && result?.user) {
          await verifyCurrentGoogleUser(result.user.uid);
        }
      } catch (err: any) {
        if (active) {
          const code = String(err?.code || '');
          if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
            setError(err?.message || 'Google sign-in could not be completed. Please try again.');
          }
        }
      } finally {
        if (active) setCheckingRedirect(false);
      }
    };
    handleRedirect();
    return () => {
      active = false;
    };
  }, [verifyCurrentGoogleUser]);

  const handleGoogleSignIn = async () => {
    if (loading || checkingRedirect || verifiedUid) return;
    setLoading(true);
    setError('');

    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      const res = await signInWithPopup(auth, provider);
      await verifyCurrentGoogleUser(res.user.uid);
    } catch (err: any) {
      const code = String(err?.code || '');

      // On iOS standalone PWA or browsers that block popups, fall back to redirect
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirectErr: any) {
          setError(redirectErr?.message || 'Could not start Google sign-in.');
        }
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('Google sign-in was cancelled. Select an authorized account to continue.');
      } else {
        setError(err?.message || 'Google sign-in failed. Please try again.');
      }
      setLoading(false);
    }
  };

  return (
    <div
      className={`min-h-[100dvh] flex items-center justify-center p-6 transition-colors duration-500 ${
        isDark ? 'bg-[#0E0B16] text-[#FAF8F4]' : 'bg-[#F6F5F2] text-[#110C1D]'
      }`}
      style={{
        paddingTop: 'calc(env(safe-area-inset-top, 0px) + 1.5rem)',
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 1.5rem)',
      }}
    >
      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <Logo size="lg" className="mx-auto drop-shadow-2xl" />
          <div className="flex items-center justify-center gap-2.5 mt-5">
            <ShieldCheck className="w-4 h-4 text-[#7C3AED]" />
            <p className="text-[11px] font-black text-muted-foreground uppercase tracking-[0.32em]">
              Admin Console
            </p>
          </div>
        </div>

        <Card
          className={`p-8 sm:p-10 border shadow-2xl rounded-[2rem] relative overflow-hidden ${
            isDark
              ? 'bg-[#161124] border-white/10'
              : 'bg-white border-gray-200/90'
          }`}
        >
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <div
                className={`w-12 h-12 rounded-2xl mx-auto flex items-center justify-center ${
                  isDark ? 'bg-[#7C3AED]/20 text-[#C4B5FD]' : 'bg-[#7C3AED]/10 text-[#7C3AED]'
                }`}
              >
                <Lock className="w-5 h-5" />
              </div>
              <h1
                className="text-xl font-black tracking-tight"
                style={isDark ? { color: '#FFFFFF' } : undefined}
              >
                Authorized Admin Sign-In
              </h1>
              <p className={`text-xs leading-relaxed ${isDark ? 'text-white/60' : 'text-gray-500'}`}>
                Sign in with your approved Google account. All administrative sessions and configuration changes are individually attributed and audited.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className={`p-4 rounded-2xl border flex items-start gap-3 text-xs font-semibold leading-relaxed ${
                  isDark
                    ? 'bg-red-500/10 border-red-500/30 text-red-300'
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}
              >
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading || checkingRedirect || !!verifiedUid}
              className={`w-full py-3.5 px-5 rounded-2xl font-bold text-sm flex items-center justify-center gap-3 border transition-all cursor-pointer disabled:opacity-60 ${
                isDark
                  ? 'bg-white text-[#110C1D] border-white hover:bg-gray-100 shadow-lg'
                  : 'bg-[#110C1D] text-white border-[#110C1D] hover:bg-[#23193B] shadow-lg'
              }`}
            >
              {loading || checkingRedirect || verifiedUid ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{verifiedUid ? 'Syncing admin profile...' : checkingRedirect ? 'Checking session...' : 'Verifying access...'}</span>
                </>
              ) : (
                <>
                  <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                    />
                    <path
                      fill="#34A853"
                      d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </>
              )}
            </button>

            <div
              className={`rounded-xl px-4 py-3 text-[11px] leading-relaxed text-center ${
                isDark
                  ? 'bg-white/[0.04] text-white/55 border border-white/8'
                  : 'bg-gray-50 text-gray-500 border border-gray-100'
              }`}
            >
              Shared password sign-in has been retired. Access is restricted strictly to allowlisted Google accounts.
            </div>
          </div>
        </Card>

        <div className="mt-6 flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => window.location.assign('https://calebdeck.com/')}
            className={`inline-flex items-center gap-2 text-xs font-bold transition-colors cursor-pointer ${
              isDark ? 'text-white/55 hover:text-white' : 'text-gray-500 hover:text-gray-900'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to CalebDeck</span>
          </button>
          <p className={`text-[10px] font-medium ${isDark ? 'text-white/35' : 'text-gray-400'}`}>
            {BRAND_CONFIG.attribution}
          </p>
        </div>
      </div>
    </div>
  );
}

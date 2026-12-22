import React, { useState } from 'react';
import {
  X, Mail, Lock, LogIn, UserPlus, Key, Eye, EyeOff, ShieldCheck,
  Check, User as UserIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { auth, googleProvider } from '../firebase';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithPopup,
  updateProfile
} from 'firebase/auth';
import { Language, getDirection, getTranslation } from '../i18n';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onShowToast: (msg: string, type: 'success' | 'error' | 'info') => void;
  language?: Language;
}

interface PasswordEvaluation {
  score: number;
  label: string;
  color: string;
  hasMinLength: boolean;
  hasMixedCase: boolean;
  hasNumber: boolean;
  hasSpecialChar: boolean;
}

function evaluatePassword(pass: string, isHe: boolean): PasswordEvaluation {
  const hasMinLength = pass.length >= 8;
  const hasMixedCase = /[a-z]/.test(pass) && /[A-Z]/.test(pass);
  const hasNumber = /[0-9]/.test(pass);
  const hasSpecialChar = /[^A-Za-z0-9]/.test(pass);

  let score = 0;
  if (pass.length >= 6) score++;
  if (hasMinLength) score++;
  if (hasMixedCase || (hasNumber && hasSpecialChar)) score++;
  if (hasMinLength && hasMixedCase && hasNumber && hasSpecialChar) score++;

  let label = isHe ? 'חלשה' : 'Weak';
  let color = 'bg-rose-500';
  if (score === 2) {
    label = isHe ? 'בינונית' : 'Fair';
    color = 'bg-amber-500';
  } else if (score === 3) {
    label = isHe ? 'טובה' : 'Good';
    color = 'bg-blue-500';
  } else if (score >= 4) {
    label = isHe ? 'חזקה ומאובטחת' : 'Strong & Secure';
    color = 'bg-emerald-500';
  }

  return { score, label, color, hasMinLength, hasMixedCase, hasNumber, hasSpecialChar };
}

function getAuthErrorMessage(errorCode: string, isHe: boolean): string {
  switch (errorCode) {
    case 'auth/email-already-in-use':
      return isHe
        ? 'כתובת האימייל הזו כבר רשומה במערכת. אנא התחבר לחשבונך.'
        : 'This email is already registered. Please sign in instead.';
    case 'auth/invalid-email':
      return isHe ? 'כתובת האימייל שהוזנה אינה תקינה.' : 'Please enter a valid email address.';
    case 'auth/user-not-found':
      return isHe ? 'לא נמצא משתמש עם כתובת אימייל זו.' : 'No account found with this email.';
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return isHe
        ? 'כתובת האימייל או הסיסמה שגויים. אנא נסה שוב.'
        : 'Incorrect email or password. Please try again.';
    case 'auth/weak-password':
      return isHe
        ? 'הסיסמה חלשה מדי. עליה להכיל לפחות 6 תווים (מומלץ 8 ומעלה).'
        : 'Password is too weak. Use at least 8 characters.';
    case 'auth/too-many-requests':
      return isHe
        ? 'בוצעו ניסיונות התחברות כושלים רבים מדי. אנא המתן מספר דקות ונסה שוב.'
        : 'Too many failed attempts. Please wait a few minutes and try again.';
    case 'auth/network-request-failed':
      return isHe
        ? 'שגיאת רשת. אנא בדוק את החיבור לאינטרנט ונסה שוב.'
        : 'Network error. Check your internet connection and retry.';
    case 'auth/popup-closed-by-user':
      return isHe
        ? 'חלון ההתחברות של Google נסגר לפני סיום התהליך.'
        : 'Google sign-in popup was closed before completing.';
    default:
      return isHe
        ? 'אירעה שגיאה בתהליך האימות. אנא נסה שנית.'
        : 'An authentication error occurred. Please try again.';
  }
}

export const AuthModal: React.FC<Props> = ({ isOpen, onClose, onShowToast, language = 'he' }) => {
  const isHe = language !== 'en';
  const dir = getDirection(language);
  const t = (key: string) => getTranslation(language, key);

  const [isLogin, setIsLogin] = useState(true);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState(() => localStorage.getItem('promptvault_remembered_email') || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isResetMode, setIsResetMode] = useState(false);

  if (!isOpen) return null;

  const passwordEval = evaluatePassword(password, isHe);
  const passwordsMatch = !isLogin ? password === confirmPassword && confirmPassword.length > 0 : true;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isResetMode) {
      handleResetPassword();
      return;
    }

    if (!isLogin) {
      if (password.length < 8) {
        onShowToast(
          isHe ? 'מטעמי אבטחה, הסיסמה חייבת להכיל לפחות 8 תווים' : 'Password must be at least 8 characters',
          'error'
        );
        return;
      }
      if (password !== confirmPassword) {
        onShowToast(isHe ? 'הסיסמאות אינן תואמות' : 'Passwords do not match', 'error');
        return;
      }
      if (passwordEval.score < 2) {
        onShowToast(
          isHe ? 'הסיסמה חלשה מדי. אנא הוסף מספרים או אותיות גדולות' : 'Password is too weak. Add numbers or uppercase letters.',
          'error'
        );
        return;
      }
    }

    setIsLoading(true);
    try {
      if (isLogin) {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        if (rememberMe) {
          localStorage.setItem('promptvault_remembered_email', email.trim());
        } else {
          localStorage.removeItem('promptvault_remembered_email');
        }
        onShowToast(isHe ? 'התחברת בהצלחה ל-Prompt Vault!' : 'Signed in to Prompt Vault!', 'success');
      } else {
        const userCredential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (displayName.trim() && userCredential.user) {
          try {
            await updateProfile(userCredential.user, {
              displayName: displayName.trim()
            });
          } catch (profileErr) {
            console.warn('Could not update display name:', profileErr);
          }
        }
        if (rememberMe) {
          localStorage.setItem('promptvault_remembered_email', email.trim());
        }
        onShowToast(
          isHe
            ? `ברוך הבא ${displayName.trim() || ''}! החשבון נוצר בהצלחה`
            : `Welcome ${displayName.trim() || ''}! Account created successfully`,
          'success'
        );
      }
      onClose();
    } catch (err: any) {
      onShowToast(getAuthErrorMessage(err?.code, isHe), 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!email.trim()) {
      onShowToast(
        isHe ? 'אנא הזן כתובת אימייל לקבלת קישור איפוס' : 'Enter your email address to receive a reset link',
        'error'
      );
      return;
    }
    setIsLoading(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      onShowToast(
        isHe
          ? 'אימייל לאיפוס סיסמה נשלח בהצלחה! בדוק את תיבת הדואר שלך'
          : 'Password reset email sent! Check your inbox.',
        'success'
      );
      setIsResetMode(false);
    } catch (err: any) {
      onShowToast(getAuthErrorMessage(err?.code, isHe), 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      onShowToast(
        isHe ? 'התחברת בהצלחה עם חשבון Google!' : 'Signed in with Google!',
        'success'
      );
      onClose();
    } catch (error: any) {
      if (error?.code !== 'auth/popup-closed-by-user' && error?.code !== 'auth/cancelled-popup-request') {
        onShowToast(getAuthErrorMessage(error?.code, isHe), 'error');
      }
    }
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 dark:bg-black/65 backdrop-blur-sm"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.96, opacity: 0, y: 16 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.96, opacity: 0, y: 16 }}
          className="bg-white dark:bg-[#141416] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-white/10 w-full max-w-md overflow-hidden max-h-[92dvh] sm:max-h-[90dvh] flex flex-col text-start pb-[env(safe-area-inset-bottom)]"
          onClick={e => e.stopPropagation()}
          dir={dir}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-100 dark:border-white/10 shrink-0">
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              {isResetMode ? (
                <>
                  <Key className="w-5 h-5 text-amber-500" />
                  <span>{t('auth.resetTitle')}</span>
                </>
              ) : isLogin ? (
                <>
                  <LogIn className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  <span>{t('auth.loginTitle')}</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  <span>{t('auth.signupTitle')}</span>
                </>
              )}
            </h3>
            <button
              type="button"
              onClick={onClose}
              aria-label={isHe ? 'סגור' : 'Close'}
              className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Segmented Tab selector between Login and Signup */}
          {!isResetMode && (
            <div className="p-1 bg-slate-100 dark:bg-white/5 mx-5 mt-4 rounded-xl flex items-center shrink-0">
              <button
                type="button"
                onClick={() => { setIsLogin(true); setIsResetMode(false); }}
                className={`flex-1 min-h-[36px] py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  isLogin
                    ? 'bg-white dark:bg-[#202024] text-indigo-600 dark:text-indigo-400 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {t('auth.loginTab')}
              </button>
              <button
                type="button"
                onClick={() => { setIsLogin(false); setIsResetMode(false); }}
                className={`flex-1 min-h-[36px] py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  !isLogin
                    ? 'bg-white dark:bg-[#202024] text-indigo-600 dark:text-indigo-400 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {t('auth.signupTab')}
              </button>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
            {!isLogin && !isResetMode && (
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  {t('auth.fullName')}
                </label>
                <div className="relative">
                  <UserIcon className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    value={displayName}
                    onChange={e => setDisplayName(e.target.value)}
                    placeholder={t('auth.fullNamePlaceholder')}
                    className="w-full bg-slate-50 dark:bg-[#1c1c20] border border-slate-200 dark:border-white/10 rounded-xl ps-10 pe-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/40 transition-all"
                  />
                </div>
              </div>
            )}

            {/* Email Field */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                {t('auth.email')}
              </label>
              <div className="relative">
                <Mail className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  dir="ltr"
                  placeholder="name@example.com"
                  className="w-full bg-slate-50 dark:bg-[#1c1c20] border border-slate-200 dark:border-white/10 rounded-xl ps-10 pe-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/40 transition-all"
                />
              </div>
            </div>

            {/* Password Field */}
            {!isResetMode && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    {t('auth.password')}
                  </label>
                  {isLogin && (
                    <button
                      type="button"
                      onClick={() => setIsResetMode(true)}
                      className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                    >
                      {t('auth.forgotPassword')}
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                    dir="ltr"
                    placeholder="••••••••"
                    className="w-full bg-slate-50 dark:bg-[#1c1c20] border border-slate-200 dark:border-white/10 rounded-xl ps-10 pe-10 py-2.5 text-sm font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/40 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute end-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    title={showPassword ? (isHe ? 'הסתר סיסמה' : 'Hide password') : (isHe ? 'הצג סיסמה' : 'Show password')}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {!isLogin && password.length > 0 && (
                  <div className="mt-2.5 p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-600 dark:text-slate-400">{t('auth.passwordStrength')}</span>
                      <span className={`font-bold ${
                        passwordEval.score <= 1 ? 'text-rose-500' :
                        passwordEval.score === 2 ? 'text-amber-500' :
                        passwordEval.score === 3 ? 'text-blue-500' : 'text-emerald-500'
                      }`}>
                        {passwordEval.label}
                      </span>
                    </div>

                    <div className="w-full h-1.5 bg-slate-200 dark:bg-white/10 rounded-full overflow-hidden flex gap-0.5">
                      {[1, 2, 3, 4].map(step => (
                        <div
                          key={step}
                          className={`h-full flex-1 transition-all ${
                            step <= passwordEval.score ? passwordEval.color : 'bg-transparent'
                          }`}
                        />
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 text-[11px] pt-1">
                      <div className={`flex items-center gap-1 ${passwordEval.hasMinLength ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-400'}`}>
                        <Check className="w-3 h-3" />
                        <span>{isHe ? 'לפחות 8 תווים' : 'At least 8 chars'}</span>
                      </div>
                      <div className={`flex items-center gap-1 ${passwordEval.hasMixedCase ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-400'}`}>
                        <Check className="w-3 h-3" />
                        <span>{isHe ? 'אותיות A-z' : 'Upper & lower case'}</span>
                      </div>
                      <div className={`flex items-center gap-1 ${passwordEval.hasNumber ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-400'}`}>
                        <Check className="w-3 h-3" />
                        <span>{isHe ? 'לפחות מספר אחד' : 'At least 1 digit'}</span>
                      </div>
                      <div className={`flex items-center gap-1 ${passwordEval.hasSpecialChar ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-400'}`}>
                        <Check className="w-3 h-3" />
                        <span>{isHe ? 'תו מיוחד (!@#$)' : 'Special char (!@#$)'}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Confirm Password Field */}
            {!isLogin && !isResetMode && (
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  {t('auth.confirmPassword')}
                </label>
                <div className="relative">
                  <Lock className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    required
                    dir="ltr"
                    placeholder="••••••••"
                    className={`w-full bg-slate-50 dark:bg-[#1c1c20] border rounded-xl ps-10 pe-10 py-2.5 text-sm font-medium text-slate-900 dark:text-white outline-none focus:ring-2 transition-all ${
                      confirmPassword.length > 0 && !passwordsMatch
                        ? 'border-rose-400 focus:ring-rose-500/40'
                        : 'border-slate-200 dark:border-white/10 focus:ring-indigo-500/40'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute end-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    title={showConfirmPassword ? (isHe ? 'הסתר סיסמה' : 'Hide password') : (isHe ? 'הצג סיסמה' : 'Show password')}
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {confirmPassword.length > 0 && (
                  <p className={`text-xs font-semibold mt-1 ${passwordsMatch ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                    {passwordsMatch ? `✓ ${t('auth.passwordsMatch')}` : `✗ ${t('auth.passwordsMismatch')}`}
                  </p>
                )}
              </div>
            )}

            {/* Remember Me */}
            {isLogin && !isResetMode && (
              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 cursor-pointer select-none text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={e => setRememberMe(e.target.checked)}
                    className="rounded text-indigo-600 focus:ring-indigo-500/30"
                  />
                  <span>{t('auth.rememberMe')}</span>
                </label>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading || (!isLogin && !isResetMode && (!passwordsMatch || passwordEval.score < 2))}
              className="w-full min-h-[44px] bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl py-2.5 shadow-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50 text-sm"
            >
              {isLoading ? (
                <span>{t('auth.processing')}</span>
              ) : isResetMode ? (
                <span>{t('auth.submitReset')}</span>
              ) : isLogin ? (
                <span>{t('auth.submitLogin')}</span>
              ) : (
                <span>{t('auth.submitSignup')}</span>
              )}
            </button>

            {isResetMode && (
              <button
                type="button"
                onClick={() => setIsResetMode(false)}
                className="w-full text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white font-semibold transition-colors"
              >
                {t('auth.backToLogin')}
              </button>
            )}

            {/* Google Sign-In */}
            {!isResetMode && (
              <>
                <div className="relative flex items-center justify-center py-1">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-200 dark:border-white/10" />
                  </div>
                  <div className="relative bg-white dark:bg-[#141416] px-3 text-xs font-semibold text-slate-400">
                    {t('auth.orContinueWith')}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  className="w-full min-h-[44px] bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-white font-bold rounded-xl py-2.5 transition-colors flex items-center justify-center gap-2 text-xs sm:text-sm"
                >
                  <img
                    src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                    referrerPolicy="no-referrer"
                    className="w-4 h-4"
                    alt="Google"
                  />
                  <span>{t('auth.continueGoogle')}</span>
                </button>
              </>
            )}
          </form>

          {/* Footer */}
          <div className="px-5 py-3 border-t border-slate-100 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] text-center text-xs shrink-0 flex items-center justify-center gap-1.5 text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>{t('auth.securityFooter')}</span>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

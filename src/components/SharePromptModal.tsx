import React, { useState, useEffect } from 'react';
import { 
  X, Share2, Copy, Check, QrCode, Globe, Send, MessageCircle, 
  Mail, Code, Sparkles, Users, Link2, Lock, Plus, Loader2, GitFork, AlertCircle
} from 'lucide-react';
import { Prompt, SharedPromptLink } from '../types';
import { auth, loginWithGoogle } from '../firebase';
import { buildShareUrl, createOrUpdatePrivateShare } from '../utils/shareService';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  prompt: Prompt | null;
  onShowToast?: (msg: string, type: 'success' | 'info' | 'error') => void;
  onOpenQrModal?: () => void;
  onPublishToCommunity?: (prompt: Prompt) => Promise<void> | void;
}

type ShareTab = 'friends' | 'private_link' | 'public';

export const SharePromptModal: React.FC<Props> = ({
  isOpen,
  onClose,
  prompt,
  onShowToast,
  onOpenQrModal,
  onPublishToCommunity,
}) => {
  const [activeTab, setActiveTab] = useState<ShareTab>('friends');
  const [copiedType, setCopiedType] = useState<string | null>(null);
  const [embedFormat, setEmbedFormat] = useState<'markdown' | 'html'>('markdown');
  const [isPublishing, setIsPublishing] = useState(false);

  // Private Friends & Direct Message state
  const [emailInput, setEmailInput] = useState('');
  const [recipientEmails, setRecipientEmails] = useState<string[]>([]);
  const [dmMessage, setDmMessage] = useState('');
  const [allowRemix, setAllowRemix] = useState(true);
  const [isSavingShare, setIsSavingShare] = useState(false);
  const [generatedShare, setGeneratedShare] = useState<SharedPromptLink | null>(null);

  // Private Link mode state
  const [linkFormat, setLinkFormat] = useState<'cloud' | 'standalone'>('cloud');

  useEffect(() => {
    if (isOpen) {
      setCopiedType(null);
      setEmailInput('');
      setRecipientEmails([]);
      setDmMessage('');
      setAllowRemix(true);
      setGeneratedShare(null);
    }
  }, [isOpen, prompt?.id]);

  if (!isOpen || !prompt) return null;

  const baseUrl = typeof window !== 'undefined' 
    ? (window.location.origin + window.location.pathname).replace(/\/$/, '') 
    : '';
  const publicFallbackUrl = `${baseUrl}?shared=${prompt.id}`;

  let standaloneUrl = publicFallbackUrl;
  try {
    const encodedPayload = btoa(unescape(encodeURIComponent(JSON.stringify({
      id: prompt.id,
      title: prompt.title,
      description: prompt.description,
      content: prompt.content,
      platform: prompt.platform,
      categories: prompt.categories || [],
      tags: prompt.tags || [],
      variables: prompt.variables || []
    }))));
    standaloneUrl = `${baseUrl}?shared_prompt_b64=${encodedPayload}`;
  } catch {
    // ignore encoding edge case
  }

  const cloudShareUrl = generatedShare ? buildShareUrl(generatedShare.id) : publicFallbackUrl;
  const activeUrl =
    activeTab === 'private_link' && linkFormat === 'standalone'
      ? standaloneUrl
      : generatedShare
      ? cloudShareUrl
      : publicFallbackUrl;

  const copyToClipboard = (text: string, type: string, successMsg = 'הקישור הועתק ללוח בהצלחה!') => {
    navigator.clipboard.writeText(text);
    setCopiedType(type);
    onShowToast?.(successMsg, 'success');
    setTimeout(() => setCopiedType(null), 2500);
  };

  const handleAddRecipientEmail = () => {
    const cleaned = emailInput.trim().toLowerCase();
    if (!cleaned) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      onShowToast?.('נא להזין כתובת אימייל תקינה', 'error');
      return;
    }
    if (!recipientEmails.includes(cleaned)) {
      setRecipientEmails(prev => [...prev, cleaned]);
    }
    setEmailInput('');
  };

  const handleRemoveRecipientEmail = (email: string) => {
    setRecipientEmails(prev => prev.filter(e => e !== email));
  };

  const handleCreateFriendShare = async () => {
    let emailsToShare = [...recipientEmails];
    if (emailInput.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput.trim())) {
      emailsToShare = Array.from(new Set([...emailsToShare, emailInput.trim().toLowerCase()]));
      setRecipientEmails(emailsToShare);
      setEmailInput('');
    }

    if (emailsToShare.length === 0) {
      onShowToast?.('הוסף לפחות כתובת אימייל אחת של חבר לשיתוף פרטי', 'error');
      return;
    }

    setIsSavingShare(true);
    try {
      const shareDoc = await createOrUpdatePrivateShare({
        prompt,
        visibility: 'private_friends',
        recipientEmails: emailsToShare,
        message: dmMessage,
        allowRemix,
        existingShareId: generatedShare?.visibility === 'private_friends' ? generatedShare.id : undefined,
      });
      setGeneratedShare(shareDoc);
      onShowToast?.(
        auth.currentUser
          ? `שותף בהצלחה עם ${emailsToShare.length} חברים! יופיע אצלם בלשונית "שותפו איתי"`
          : 'נוצר שיתוף מקומי — התחבר עם Google כדי שהחברים יקבלו אותו ישירות באפליקציה',
        'success'
      );
    } catch (err) {
      console.error(err);
      onShowToast?.('שגיאה ביצירת שיתוף פרטי לחברים', 'error');
    } finally {
      setIsSavingShare(false);
    }
  };

  const handleCreateUnlistedLink = async () => {
    setIsSavingShare(true);
    try {
      const shareDoc = await createOrUpdatePrivateShare({
        prompt,
        visibility: 'unlisted',
        message: dmMessage,
        allowRemix,
        existingShareId: generatedShare?.visibility === 'unlisted' ? generatedShare.id : undefined,
      });
      setGeneratedShare(shareDoc);
      const url = buildShareUrl(shareDoc.id);
      navigator.clipboard.writeText(url);
      setCopiedType('cloud_link');
      setTimeout(() => setCopiedType(null), 2500);
      onShowToast?.('נוצר קישור פרטי סודי והועתק ללוח!', 'success');
    } catch (err) {
      console.error(err);
      onShowToast?.('שגיאה ביצירת קישור סודי', 'error');
    } finally {
      setIsSavingShare(false);
    }
  };

  const buildDirectMessageText = (urlToUse: string) => {
    const intro = dmMessage.trim() ? `${dmMessage.trim()}\n\n` : '';
    return `${intro}רציתי לשתף איתך את הפרומפט "${prompt.title}" (${prompt.platform}):\n${urlToUse}`;
  };

  // Social Share Handlers
  const handleShareTwitter = () => {
    const text = encodeURIComponent(`בדקו את הפרומפט "${prompt.title}" ל-${prompt.platform} ב-PandaPrompt:\n\n${activeUrl}`);
    const hashtags = (prompt.tags || []).slice(0, 3).map(t => t.replace(/\s+/g, '')).join(',');
    window.open(`https://twitter.com/intent/tweet?text=${text}&hashtags=${encodeURIComponent(hashtags || 'AI,Prompt')}`, '_blank', 'width=600,height=450');
  };

  const handleShareFacebook = () => {
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(activeUrl)}&quote=${encodeURIComponent(prompt.title)}`, '_blank', 'width=600,height=450');
  };

  const handleShareLinkedIn = () => {
    window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(activeUrl)}`, '_blank', 'width=600,height=550');
  };

  const handleShareWhatsApp = (urlOverride?: string) => {
    const urlToSend = urlOverride || activeUrl;
    const msg = dmMessage.trim()
      ? `*${prompt.title}* (${prompt.platform})\n"${dmMessage.trim()}"\n\nפתח כאן: ${urlToSend}`
      : `*${prompt.title}* (${prompt.platform})\n${prompt.description || ''}\n\nהשתמש בפרומפט כאן: ${urlToSend}`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleShareTelegram = (urlOverride?: string) => {
    const urlToSend = urlOverride || activeUrl;
    const text = encodeURIComponent(dmMessage.trim() ? `*${prompt.title}*\n${dmMessage.trim()}` : `*${prompt.title}*\n${prompt.description || ''}`);
    window.open(`https://t.me/share/url?url=${encodeURIComponent(urlToSend)}&text=${text}`, '_blank');
  };

  const handleShareReddit = () => {
    const title = encodeURIComponent(`[Prompt Template] ${prompt.title} (${prompt.platform})`);
    window.open(`https://reddit.com/submit?url=${encodeURIComponent(activeUrl)}&title=${title}`, '_blank');
  };

  const handleShareEmail = (urlOverride?: string) => {
    const urlToSend = urlOverride || activeUrl;
    const subject = encodeURIComponent(`פרומפט מומלץ: ${prompt.title}`);
    const personal = dmMessage.trim() ? `${dmMessage.trim()}\n\n` : '';
    const toList = recipientEmails.length > 0 ? recipientEmails.join(',') : '';
    const body = encodeURIComponent(`היי,\n\n${personal}שיתפתי איתך את הפרומפט הבא ל-${prompt.platform}:\n\n${prompt.title}\n\nקישור ישיר לצפייה ושמירה:\n${urlToSend}\n\nנשלח באמצעות PandaPrompt AI Vault`);
    window.open(`mailto:${encodeURIComponent(toList)}?subject=${subject}&body=${body}`, '_blank');
  };

  const handlePublishToggle = async () => {
    if (!onPublishToCommunity) return;
    setIsPublishing(true);
    try {
      await onPublishToCommunity(prompt);
    } catch {
      onShowToast?.('שגיאה בפרסום לקהילה', 'error');
    } finally {
      setIsPublishing(false);
    }
  };

  const getEmbedCode = () => {
    if (embedFormat === 'markdown') {
      return `> **${prompt.title}** (${prompt.platform})\n> \n> \`\`\`\n> ${prompt.content.slice(0, 150)}...\n> \`\`\`\n> [פתח ב-PandaPrompt](${activeUrl})`;
    }
    return `<a href="${activeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;padding:8px 14px;background:#4f46e5;color:#fff;border-radius:10px;text-decoration:none;font-family:sans-serif;font-weight:bold;font-size:13px;"><span>⚡ פתח פרומפט: ${prompt.title}</span></a>`;
  };

  return (
    <div 
      className="fixed inset-0 z-[125] flex items-end sm:items-center justify-center p-0 sm:p-5 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <div 
        onClick={e => e.stopPropagation()}
        className="bg-white dark:bg-[#141414] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-white/10 w-full max-w-xl overflow-hidden text-right animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[92dvh] pb-[env(safe-area-inset-bottom)]"
        dir="rtl"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-white/5 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-white/[0.02]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
              <Share2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate">
                שיתוף והפצת פרומפט
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {prompt.title}
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            aria-label="סגור"
            className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3-Mode Tab Bar */}
        <div className="px-4 sm:px-5 pt-3 pb-2 border-b border-slate-100 dark:border-white/5 bg-slate-50/40 dark:bg-[#111]/40">
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-white/5">
            <button
              type="button"
              onClick={() => setActiveTab('friends')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'friends'
                  ? 'bg-white dark:bg-[#202024] text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>חברים והודעה</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('private_link')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'private_link'
                  ? 'bg-white dark:bg-[#202024] text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>קישור סודי</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('public')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'public'
                  ? 'bg-white dark:bg-[#202024] text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>קהילה ורשתות</span>
            </button>
          </div>
        </div>

        {/* Tab Content */}
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
          {/* TAB 1: PRIVATE FRIENDS & DIRECT MESSAGE */}
          {activeTab === 'friends' && (
            <div className="space-y-4">
              {!auth.currentUser && (
                <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/40 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 text-amber-800 dark:text-amber-200">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>התחבר עם Google כדי לשלוח ישירות לחברים בתוך האפליקציה</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => loginWithGoogle()}
                    className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold shrink-0 transition-colors"
                  >
                    התחבר
                  </button>
                </div>
              )}

              {/* Recipient Emails Input */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-indigo-500" />
                  <span>שתף באופן פרטי עם חברים ספציפיים (לפי אימייל):</span>
                </label>

                <div className="flex gap-2">
                  <input
                    type="email"
                    value={emailInput}
                    onChange={e => setEmailInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ',') {
                        e.preventDefault();
                        handleAddRecipientEmail();
                      }
                    }}
                    placeholder="friend@example.com — הקש Enter להוספה"
                    className="flex-1 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/40"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={handleAddRecipientEmail}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-xs flex items-center gap-1 hover:opacity-90 transition-opacity"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>הוסף</span>
                  </button>
                </div>

                {recipientEmails.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {recipientEmails.map(email => (
                      <span
                        key={email}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/40 text-xs font-semibold"
                        dir="ltr"
                      >
                        <span>{email}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveRecipientEmail(email)}
                          className="text-indigo-400 hover:text-rose-500"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Direct Personal Message */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-500" />
                  <span>הודעה אישית מצורפת (Direct Message):</span>
                </label>
                <textarea
                  rows={2}
                  value={dmMessage}
                  onChange={e => setDmMessage(e.target.value)}
                  placeholder="לדוגמה: היי! זה הפרומפט המעולה שדיברנו עליו לסיכום פגישות..."
                  className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-2xl p-3 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500/40 resize-none"
                />
              </div>

              {/* Allow Remix Toggle */}
              <label className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/5 cursor-pointer">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
                  <GitFork className="w-4 h-4 text-purple-500" />
                  <span>אפשר לחברים לשמור ולהתאים (Remix) את הפרומפט</span>
                </div>
                <input
                  type="checkbox"
                  checked={allowRemix}
                  onChange={e => setAllowRemix(e.target.checked)}
                  className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                />
              </label>

              {/* Generate Friend Share Button */}
              <button
                type="button"
                disabled={isSavingShare}
                onClick={handleCreateFriendShare}
                className="w-full py-2.5 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs shadow-md shadow-indigo-500/20 flex items-center justify-center gap-2 transition-all disabled:opacity-60"
              >
                {isSavingShare ? <Loader2 className="w-4 h-4 animate-spin" /> : <Users className="w-4 h-4" />}
                <span>
                  {generatedShare?.visibility === 'private_friends'
                    ? 'עדכן שיתוף והרשאות חברים'
                    : 'הפעל שיתוף פרטי ושלח קישור לחברים'}
                </span>
              </button>

              {/* Active Friend Share Link + Direct Message Send Row */}
              {generatedShare?.visibility === 'private_friends' && (
                <div className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/40 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                      <Check className="w-4 h-4" />
                      שיתוף פרטי פעיל עבור {generatedShare.recipientEmails?.length || 0} חברים
                    </span>
                    <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold">
                      מופיע גם ב״שותפו איתי״
                    </span>
                  </div>

                  <div className="flex items-center gap-2 p-1.5 bg-white dark:bg-[#18181b] rounded-xl border border-emerald-200 dark:border-emerald-900/40">
                    <input
                      type="text"
                      readOnly
                      value={buildShareUrl(generatedShare.id)}
                      className="flex-1 bg-transparent text-[11px] font-mono text-slate-700 dark:text-slate-300 px-2 outline-none truncate"
                      dir="ltr"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        copyToClipboard(
                          buildDirectMessageText(buildShareUrl(generatedShare.id)),
                          'dm_copy',
                          'ההודעה האישית + הקישור הועתקו ללוח!'
                        )
                      }
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 shrink-0"
                    >
                      {copiedType === 'dm_copy' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedType === 'dm_copy' ? 'הועתק!' : 'העתק הודעה + קישור'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => handleShareWhatsApp(buildShareUrl(generatedShare.id))}
                      className="py-2 rounded-xl bg-white dark:bg-white/5 border border-emerald-200 dark:border-white/10 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-emerald-50"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShareTelegram(buildShareUrl(generatedShare.id))}
                      className="py-2 rounded-xl bg-white dark:bg-white/5 border border-sky-200 dark:border-white/10 text-sky-700 dark:text-sky-300 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-sky-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Telegram</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShareEmail(buildShareUrl(generatedShare.id))}
                      className="py-2 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-slate-50"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Email</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: SECRET UNLISTED LINK & EMBED */}
          {activeTab === 'private_link' && (
            <div className="space-y-5">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">סוג הקישור:</span>
                  <div className="flex bg-slate-100 dark:bg-white/5 p-0.5 rounded-lg text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setLinkFormat('cloud')}
                      className={`px-2.5 py-1 rounded-md ${linkFormat === 'cloud' ? 'bg-white dark:bg-[#222] shadow-2xs text-indigo-600' : 'text-slate-500'}`}
                    >
                      קישור פרטי סודי (Unlisted)
                    </button>
                    <button
                      type="button"
                      onClick={() => setLinkFormat('standalone')}
                      className={`px-2.5 py-1 rounded-md ${linkFormat === 'standalone' ? 'bg-white dark:bg-[#222] shadow-2xs text-indigo-600' : 'text-slate-500'}`}
                      title="קישור הכולל את תוכן הפרומפט המלא בקידוד, נפתח גם ללא שמירה בשרת"
                    >
                      חבילה עצמאית 📦
                    </button>
                  </div>
                </div>

                {linkFormat === 'cloud' ? (
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-3">
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      יוצר קישור פרטי סודי שלא מופיע בגלריית הקהילה הציבורית — רק מי שמחזיק בקישור יוכל לצפות בפרומפט.
                    </p>

                    <label className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                      <span>אפשר Remix והתאמה אישית מהקישור</span>
                      <input
                        type="checkbox"
                        checked={allowRemix}
                        onChange={e => setAllowRemix(e.target.checked)}
                        className="w-4 h-4 rounded text-indigo-600"
                      />
                    </label>

                    <button
                      type="button"
                      disabled={isSavingShare}
                      onClick={handleCreateUnlistedLink}
                      className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors shadow-xs"
                    >
                      {isSavingShare ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
                      <span>{generatedShare?.visibility === 'unlisted' ? 'צור / העתק קישור סודי מחדש' : 'צור והעתק קישור סודי'}</span>
                    </button>

                    {generatedShare?.visibility === 'unlisted' && (
                      <div className="flex items-center gap-2 p-2 bg-white dark:bg-[#1a1a1a] rounded-xl border border-slate-200 dark:border-white/10">
                        <input
                          type="text"
                          readOnly
                          value={buildShareUrl(generatedShare.id)}
                          className="flex-1 bg-transparent text-xs font-mono text-slate-700 dark:text-slate-300 outline-none px-2 truncate"
                          dir="ltr"
                        />
                        <button
                          type="button"
                          onClick={() => copyToClipboard(buildShareUrl(generatedShare.id), 'cloud_link')}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1 shrink-0"
                        >
                          {copiedType === 'cloud_link' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedType === 'cloud_link' ? 'הועתק!' : 'העתק'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 p-2 bg-slate-50 dark:bg-white/5 rounded-2xl border border-slate-200 dark:border-white/10">
                    <input
                      type="text"
                      readOnly
                      value={standaloneUrl}
                      className="flex-1 bg-transparent text-xs text-slate-700 dark:text-slate-300 outline-none px-2 font-mono truncate"
                      dir="ltr"
                    />
                    <button
                      type="button"
                      onClick={() => copyToClipboard(standaloneUrl, 'url')}
                      className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-xs shrink-0"
                    >
                      {copiedType === 'url' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedType === 'url' ? 'הועתק!' : 'העתק קישור'}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Embed Snippets */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Code className="w-3.5 h-3.5 text-indigo-500" />
                    <span>הטמעה במסמכים ואתרים (Embed):</span>
                  </span>
                  <div className="flex bg-slate-100 dark:bg-white/5 p-0.5 rounded-lg text-[10px] font-bold">
                    <button
                      type="button"
                      onClick={() => setEmbedFormat('markdown')}
                      className={`px-2 py-0.5 rounded ${embedFormat === 'markdown' ? 'bg-white dark:bg-[#222] shadow-2xs text-indigo-600' : 'text-slate-500'}`}
                    >
                      Markdown
                    </button>
                    <button
                      type="button"
                      onClick={() => setEmbedFormat('html')}
                      className={`px-2 py-0.5 rounded ${embedFormat === 'html' ? 'bg-white dark:bg-[#222] shadow-2xs text-indigo-600' : 'text-slate-500'}`}
                    >
                      HTML
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <textarea
                    readOnly
                    rows={3}
                    value={getEmbedCode()}
                    className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-2xl p-2.5 text-[11px] font-mono text-slate-600 dark:text-slate-400 resize-none outline-none"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={() => copyToClipboard(getEmbedCode(), 'embed', 'קוד ההטמעה הועתק ללוח!')}
                    className="absolute end-2.5 bottom-2.5 p-1.5 rounded-lg bg-white dark:bg-[#222] border border-slate-200 dark:border-white/10 hover:bg-slate-50 text-slate-600 dark:text-slate-300 text-xs shadow-xs"
                    title="העתק קוד הטמעה"
                  >
                    {copiedType === 'embed' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PUBLIC COMMUNITY & SOCIAL MEDIA */}
          {activeTab === 'public' && (
            <div className="space-y-5">
              {onPublishToCommunity && (
                <div className="p-4 rounded-2xl border border-indigo-100 dark:border-indigo-950/60 bg-indigo-50/40 dark:bg-indigo-950/20 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        פרסום לגלריית הקהילה הציבורית
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        אפשר לכל משתמשי האפליקציה לגלות, לסמן לייק, להגיב ולהתקין את הפרומפט
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isPublishing || prompt.isPublic}
                    onClick={handlePublishToggle}
                    className={`px-3.5 py-2 rounded-xl font-bold text-xs transition-colors shrink-0 ${
                      prompt.isPublic 
                        ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 cursor-default' 
                        : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs'
                    }`}
                  >
                    {prompt.isPublic ? 'פורסם בקהילה ✓' : isPublishing ? 'מפרסם...' : 'פרסם כעת'}
                  </button>
                </div>
              )}

              <div>
                <div className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-indigo-500" />
                  <span>שיתוף ישיר ברשתות החברתיות:</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <button
                    type="button"
                    onClick={handleShareTwitter}
                    className="flex items-center justify-center gap-2 p-2.5 rounded-2xl border border-slate-200/80 dark:border-white/10 hover:border-slate-900 dark:hover:border-white bg-slate-50 hover:bg-slate-100 dark:bg-white/[0.02] dark:hover:bg-white/[0.06] text-slate-900 dark:text-white text-xs font-bold transition-all shadow-2xs"
                  >
                    <span className="font-black text-sm">𝕏</span>
                    <span>Twitter / X</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleShareLinkedIn}
                    className="flex items-center justify-center gap-2 p-2.5 rounded-2xl border border-blue-200/80 dark:border-blue-900/50 hover:border-blue-600 bg-blue-50/50 hover:bg-blue-50 dark:bg-blue-950/20 dark:hover:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-bold transition-all shadow-2xs"
                  >
                    <span className="font-black text-xs px-1 rounded bg-blue-600 text-white">in</span>
                    <span>LinkedIn</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleShareFacebook}
                    className="flex items-center justify-center gap-2 p-2.5 rounded-2xl border border-indigo-200/80 dark:border-indigo-900/50 hover:border-indigo-600 bg-indigo-50/50 hover:bg-indigo-50 dark:bg-indigo-950/20 dark:hover:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs font-bold transition-all shadow-2xs"
                  >
                    <span className="font-black text-sm text-indigo-600 dark:text-indigo-400">f</span>
                    <span>Facebook</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleShareWhatsApp()}
                    className="flex items-center justify-center gap-2 p-2.5 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/50 hover:border-emerald-600 bg-emerald-50/50 hover:bg-emerald-50 dark:bg-emerald-950/20 dark:hover:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold transition-all shadow-2xs"
                  >
                    <MessageCircle className="w-4 h-4 text-emerald-500" />
                    <span>WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleShareTelegram()}
                    className="flex items-center justify-center gap-2 p-2.5 rounded-2xl border border-sky-200/80 dark:border-sky-900/50 hover:border-sky-600 bg-sky-50/50 hover:bg-sky-50 dark:bg-sky-950/20 dark:hover:bg-sky-950/40 text-sky-700 dark:text-sky-300 text-xs font-bold transition-all shadow-2xs"
                  >
                    <Send className="w-3.5 h-3.5 text-sky-500" />
                    <span>Telegram</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleShareReddit}
                    className="flex items-center justify-center gap-2 p-2.5 rounded-2xl border border-orange-200/80 dark:border-orange-900/50 hover:border-orange-600 bg-orange-50/50 hover:bg-orange-50 dark:bg-orange-950/20 dark:hover:bg-orange-950/40 text-orange-700 dark:text-orange-300 text-xs font-bold transition-all shadow-2xs"
                  >
                    <span className="font-black text-xs text-orange-600">r/</span>
                    <span>Reddit</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleShareEmail()}
                    className="flex items-center justify-center gap-2 p-2.5 rounded-2xl border border-slate-200/80 dark:border-white/10 hover:border-slate-400 bg-slate-50 hover:bg-slate-100 dark:bg-white/[0.02] dark:hover:bg-white/[0.06] text-slate-700 dark:text-slate-300 text-xs font-bold transition-all shadow-2xs"
                  >
                    <Mail className="w-3.5 h-3.5 text-slate-500" />
                    <span>Email</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { onClose(); onOpenQrModal?.(); }}
                    className="flex items-center justify-center gap-2 p-2.5 rounded-2xl border border-purple-200/80 dark:border-purple-900/50 hover:border-purple-600 bg-purple-50/50 hover:bg-purple-50 dark:bg-purple-950/20 dark:hover:bg-purple-950/40 text-purple-700 dark:text-purple-300 text-xs font-bold transition-all shadow-2xs"
                  >
                    <QrCode className="w-3.5 h-3.5 text-purple-500" />
                    <span>קוד QR</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-white/5 bg-slate-50/70 dark:bg-[#111] flex justify-between items-center text-xs text-slate-500">
          <span>טיפ: שיתוף עם חברים מופיע גם אוטומטית בלשונית &quot;שותפו איתי&quot; בקהילה</span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-200 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/15 text-slate-800 dark:text-white font-bold transition-colors"
          >
            סגור
          </button>
        </div>
      </div>
    </div>
  );
};

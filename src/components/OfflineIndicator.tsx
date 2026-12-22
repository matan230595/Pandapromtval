import React from 'react';
import { WifiOff, Wifi, RefreshCw, CloudUpload } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface OfflineIndicatorProps {
  pendingQueueCount?: number;
  isSyncing?: boolean;
  onSyncNow?: () => void;
  language?: 'he' | 'en';
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({
  pendingQueueCount = 0,
  isSyncing = false,
  onSyncNow,
  language = 'he',
}) => {
  const { isOnline, wasOffline, clearWasOffline } = useOnlineStatus();
  const isHe = language !== 'en';

  const showOfflineBanner = !isOnline;
  const showReconnectedBanner = isOnline && wasOffline;
  const showPendingOnlineBanner = isOnline && !wasOffline && pendingQueueCount > 0;

  return (
    <AnimatePresence>
      {showOfflineBanner && (
        <motion.div
          key="offline-banner"
          initial={{ y: -44, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -44, opacity: 0 }}
          transition={{ duration: 0.18 }}
          role="status"
          aria-live="polite"
          className="fixed top-3 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] flex items-center gap-2.5 px-4 py-2 bg-amber-600 dark:bg-amber-700 text-white text-xs font-semibold rounded-xl shadow-lg border border-amber-400/40"
        >
          <WifiOff className="w-4 h-4 shrink-0" />
          <span className="truncate">
            {isHe
              ? pendingQueueCount > 0
                ? `מצב לא מקוון · ${pendingQueueCount} שינויים בתור לסנכרון אוטומטי`
                : 'מצב לא מקוון · השינויים נשמרים בתור מקומי ויסונכרנו עם החזרה לרשת'
              : pendingQueueCount > 0
                ? `Offline · ${pendingQueueCount} local changes queued for sync`
                : 'Offline · Local changes are queued and will auto-sync when online'}
          </span>
        </motion.div>
      )}

      {showReconnectedBanner && (
        <motion.div
          key="reconnected-banner"
          initial={{ y: -44, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -44, opacity: 0 }}
          transition={{ duration: 0.18 }}
          role="status"
          aria-live="polite"
          className="fixed top-3 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] flex items-center gap-2.5 px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-xl shadow-lg border border-emerald-400/40"
        >
          {isSyncing ? (
            <RefreshCw className="w-4 h-4 shrink-0 animate-spin" />
          ) : (
            <Wifi className="w-4 h-4 shrink-0" />
          )}
          <span className="truncate tabular-nums">
            {isSyncing
              ? isHe
                ? `החיבור חודש · מסנכרן ${pendingQueueCount || ''} שינויים ל-Firebase...`
                : `Back online · Syncing ${pendingQueueCount || ''} queued changes...`
              : pendingQueueCount > 0
                ? isHe
                  ? `החיבור חודש · נותרו ${pendingQueueCount} שינויים בתור`
                  : `Back online · ${pendingQueueCount} queued changes remaining`
                : isHe
                  ? 'החיבור לאינטרנט חודש · כל השינויים סונכרנו לענן'
                  : 'Back online · All queued changes synced to cloud'}
          </span>
          {pendingQueueCount > 0 && onSyncNow && !isSyncing && (
            <button
              type="button"
              onClick={onSyncNow}
              className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-[11px] font-bold whitespace-nowrap transition-colors"
            >
              {isHe ? 'סנכרן עכשיו' : 'Sync now'}
            </button>
          )}
          <button
            type="button"
            onClick={clearWasOffline}
            className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] whitespace-nowrap transition-colors"
          >
            {isHe ? 'סגור' : 'Dismiss'}
          </button>
        </motion.div>
      )}

      {showPendingOnlineBanner && (
        <motion.div
          key="pending-queue-banner"
          initial={{ y: -44, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -44, opacity: 0 }}
          transition={{ duration: 0.18 }}
          role="status"
          aria-live="polite"
          className="fixed top-3 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] flex items-center gap-2.5 px-4 py-2 bg-indigo-600 text-white text-xs font-semibold rounded-xl shadow-lg border border-indigo-400/40"
        >
          {isSyncing ? (
            <RefreshCw className="w-4 h-4 shrink-0 animate-spin" />
          ) : (
            <CloudUpload className="w-4 h-4 shrink-0" />
          )}
          <span className="truncate tabular-nums">
            {isSyncing
              ? isHe
                ? `מסנכרן ${pendingQueueCount} שינויים ממתינים ל-Firebase...`
                : `Syncing ${pendingQueueCount} queued changes...`
              : isHe
                ? `${pendingQueueCount} שינויים מקומיים ממתינים לסנכרון`
                : `${pendingQueueCount} local changes pending sync`}
          </span>
          {onSyncNow && !isSyncing && (
            <button
              type="button"
              onClick={onSyncNow}
              className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-[11px] font-bold whitespace-nowrap transition-colors"
            >
              {isHe ? 'סנכרן עכשיו' : 'Sync now'}
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

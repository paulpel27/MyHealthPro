import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, CheckCircle2, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useI18n } from '../i18n/I18nContext';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { t } = useI18n();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    if (compact) return null;
    return (
      <div className="inline-flex items-center gap-2 text-sm text-[#0D7377] dark:text-teal-400 font-medium">
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span>{t('pwa.installed')}</span>
      </div>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="neu-btn inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-[#0D7377] dark:text-teal-300 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D7377]"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{t('pwa.installBtn')}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="neu-btn inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-[#0D7377] dark:text-teal-300 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D7377]"
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>{t('pwa.installIos')}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
            <div className="neu-raised w-full max-w-sm rounded-3xl p-6 text-[var(--neu-ink)]">
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-lg font-bold">{t('pwa.iosTitle')}</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={t('common.close')}
                  className="neu-btn min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-3 text-sm text-[var(--neu-ink-muted)] list-decimal ps-5">
                <li>{t('pwa.iosStep1')}</li>
                <li>{t('pwa.iosStep2')}</li>
                <li>{t('pwa.iosStep3')}</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="neu-cta mt-6 w-full min-h-[44px] rounded-xl text-sm font-semibold cursor-pointer"
              >
                {t('common.done')}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  if (compact) return null;

  return (
    <p className="text-sm text-[var(--neu-ink-muted)]">
      {t('pwa.manualHint')}
    </p>
  );
};

export const OfflineIndicator: React.FC = () => {
  const { t } = useI18n();
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-5 start-4 z-40 neu-raised-sm flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-amber-800 dark:text-amber-300"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>{t('pwa.offlineBanner')}</span>
    </div>
  );
};

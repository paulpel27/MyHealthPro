import React, { useState } from 'react';
import { Lock, Eye, EyeOff, ShieldCheck, AlertCircle, Globe } from 'lucide-react';
import { verifyVaultPassphrase } from '../lib/cryptoDb';
import { useI18n } from '../i18n/I18nContext';
import { LANGUAGE_OPTIONS } from '../i18n';
import type { LanguageCode } from '../types/health';

interface VaultLockScreenProps {
  onUnlocked: () => void;
}

export const VaultLockScreen: React.FC<VaultLockScreenProps> = ({ onUnlocked }) => {
  const { language, setLanguage, t } = useI18n();
  const [passphrase, setPassphrase] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passphrase) return;
    setChecking(true);
    setError(null);
    try {
      const ok = await verifyVaultPassphrase(passphrase);
      if (ok) {
        setPassphrase('');
        onUnlocked();
      } else {
        setError(t('lock.errWrong'));
      }
    } catch {
      setError(t('lock.errVerify'));
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--neu-bg)] text-[var(--neu-ink)] flex items-center justify-center p-4">
      <div className="neu-raised w-full max-w-md rounded-3xl p-7 sm:p-8 space-y-6">
        <div className="flex justify-end">
          <label className="relative inline-flex items-center">
            <span className="sr-only">{t('app.selectLanguage')}</span>
            <Globe className="w-3.5 h-3.5 text-[var(--neu-ink-muted)] absolute start-2.5 pointer-events-none" />
            <select
              aria-label={t('app.selectLanguage')}
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              className="neu-btn min-h-[36px] ps-7 pe-2.5 rounded-xl text-xs font-semibold text-[var(--neu-ink)] cursor-pointer"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.nativeName}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="text-center space-y-3">
          <div className="neu-inset w-16 h-16 rounded-2xl mx-auto flex items-center justify-center text-[#0D7377] dark:text-teal-400">
            <Lock className="w-7 h-7" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight">MyHealthPro</h1>
            <p className="mt-1 text-sm text-[var(--neu-ink-muted)]">{t('lock.subtitle')}</p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label htmlFor="vault-unlock-input" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
              {t('lock.label')}
            </label>
            <div className="relative flex items-center">
              <input
                id="vault-unlock-input"
                type={showPass ? 'text' : 'password'}
                autoFocus
                autoComplete="current-password"
                value={passphrase}
                onChange={(e) => {
                  setPassphrase(e.target.value);
                  setError(null);
                }}
                placeholder={t('lock.placeholder')}
                className="neu-inset w-full min-h-[48px] ps-4 pe-12 rounded-2xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
              />
              <button
                type="button"
                onClick={() => setShowPass((s) => !s)}
                aria-label={t('lock.label')}
                className="absolute end-2 min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)] cursor-pointer"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div role="alert" className="neu-inset rounded-xl p-3 flex items-center gap-2 text-xs font-semibold text-[#BE123C] dark:text-rose-400">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={checking || passphrase.length < 4}
            className="neu-cta w-full min-h-[48px] rounded-2xl text-sm font-bold cursor-pointer disabled:opacity-55"
          >
            {checking ? t('lock.verifying') : t('lock.unlockBtn')}
          </button>
        </form>

        <div className="pt-3 border-t border-[var(--neu-divider)] flex items-center justify-center gap-2 text-xs text-[var(--neu-ink-muted)]">
          <ShieldCheck className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
          <span>{t('lock.footer')}</span>
        </div>
      </div>
    </div>
  );
};

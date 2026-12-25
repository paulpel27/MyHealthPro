import React, { useState } from 'react';
import {
  Activity,
  ShieldCheck,
  Sparkles,
  AlertTriangle,
  ChevronRight,
  ChevronLeft,
  Database,
  Globe,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { LANGUAGE_OPTIONS } from '../i18n';
import type { LanguageCode } from '../types/health';

interface WalkthroughModalProps {
  onComplete: (loadDemoData: boolean) => void;
  onSkip: () => void;
}

const STEP_ICONS = [Activity, ShieldCheck, Sparkles, AlertTriangle];

export const WalkthroughModal: React.FC<WalkthroughModalProps> = ({ onComplete, onSkip }) => {
  const { language, setLanguage, pack, t, dir } = useI18n();
  const [stepIndex, setStepIndex] = useState(0);
  const steps = pack.walkthrough;
  const current = steps[stepIndex];
  const Icon = STEP_ICONS[stepIndex] ?? Activity;
  const isLast = stepIndex === steps.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="walkthrough-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div className="neu-raised w-full max-w-xl rounded-3xl p-6 sm:p-8 my-auto text-[var(--neu-ink)]">
        {/* Top row: progress text + quick language selector + always-visible Skip button */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-medium text-[var(--neu-ink-muted)] font-mono-num">
            <span>{t('walkthrough.stepOf', { current: stepIndex + 1, total: steps.length })}</span>
            <span aria-hidden="true">·</span>
            <span>{t('walkthrough.headerLabel')}</span>
          </div>
          <div className="flex items-center gap-2">
            <label className="relative inline-flex items-center">
              <span className="sr-only">{t('app.selectLanguage')}</span>
              <Globe className="w-3.5 h-3.5 text-[var(--neu-ink-muted)] absolute start-2.5 pointer-events-none" />
              <select
                aria-label={t('app.selectLanguage')}
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                className="neu-btn min-h-[40px] ps-7 pe-2.5 rounded-xl text-xs font-semibold text-[var(--neu-ink)] cursor-pointer"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.nativeName}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={onSkip}
              className="neu-btn min-h-[40px] px-3.5 rounded-xl text-xs font-semibold text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D7377]"
            >
              {t('walkthrough.skip')}
            </button>
          </div>
        </div>

        {/* Step progress track */}
        <div className="mt-5 grid grid-cols-4 gap-2.5" aria-hidden="true">
          {steps.map((_, idx) => (
            <div
              key={idx}
              className={`h-2 rounded-full transition-colors ${
                idx <= stepIndex
                  ? 'bg-[#0D7377] dark:bg-teal-400'
                  : 'neu-inset-sm'
              }`}
            />
          ))}
        </div>

        {/* Step content */}
        <div className="mt-7 flex items-start gap-4">
          <div className="neu-inset w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 text-[#0D7377] dark:text-teal-400">
            <Icon className="w-7 h-7" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#0D7377] dark:text-teal-400">
              {current.subtitle}
            </p>
            <h2 id="walkthrough-title" className="mt-1 text-xl sm:text-2xl font-bold tracking-tight">
              {current.title}
            </h2>
          </div>
        </div>

        <p className="mt-5 text-sm sm:text-[15px] leading-relaxed text-[var(--neu-ink-muted)]">
          {current.body}
        </p>

        <ul className="mt-5 space-y-2.5 border-t border-[var(--neu-divider)] pt-5">
          {current.highlights.map((item) => (
            <li key={item} className="flex items-start gap-3 text-sm text-[var(--neu-ink)]">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#0D7377] dark:bg-teal-400 shrink-0" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        {/* Footer actions */}
        <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div>
            {stepIndex > 0 ? (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="neu-btn w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl text-sm font-semibold text-[var(--neu-ink)] cursor-pointer"
              >
                {dir === 'rtl' ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                <span>{t('common.back')}</span>
              </button>
            ) : (
              <span className="hidden sm:inline text-xs text-[var(--neu-ink-muted)]">
                {t('walkthrough.replayHint')}
              </span>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {isLast ? (
              <>
                <button
                  type="button"
                  onClick={() => onComplete(true)}
                  className="neu-btn inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl text-sm font-semibold text-[#0D7377] dark:text-teal-300 cursor-pointer whitespace-nowrap"
                >
                  <Database className="w-4 h-4 shrink-0" />
                  <span>{t('walkthrough.tryDemo')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onComplete(false)}
                  className="neu-cta inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap"
                >
                  <span>{t('walkthrough.startFresh')}</span>
                  {dir === 'rtl' ? <ChevronLeft className="w-4 h-4 shrink-0" /> : <ChevronRight className="w-4 h-4 shrink-0" />}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.min(steps.length - 1, i + 1))}
                className="neu-cta inline-flex items-center justify-center gap-1.5 min-h-[44px] px-6 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap"
              >
                <span>{t('common.next')}</span>
                {dir === 'rtl' ? <ChevronLeft className="w-4 h-4 shrink-0" /> : <ChevronRight className="w-4 h-4 shrink-0" />}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

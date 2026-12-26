import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  AlertTriangle,
  Mail,
  Globe,
  RotateCcw,
  Sun,
  Moon,
  Check,
  Copy,
  ShieldCheck,
  Activity,
  TrendingUp,
  Sparkles,
  FileDown,
  Lock,
  Pill,
  ShieldAlert,
  HeartPulse,
  Users,
  Stethoscope,
  ClipboardList,
  Languages,
  KeyRound,
  ExternalLink,
  Syringe,
  BriefcaseMedical,
  Dumbbell,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { useI18n } from '../i18n/I18nContext';
import { LANGUAGE_OPTIONS } from '../i18n';
import { PROVIDER_PRESETS } from '../lib/advisorClient';

interface HelpDisclaimerViewProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onReplayWalkthrough: () => void;
}

const GUIDE_ICONS = [
  Users,
  Stethoscope,
  ClipboardList,
  Activity,
  HeartPulse,
  Pill,
  TrendingUp,
  Sparkles,
  ShieldAlert,
  Lock,
  ShieldCheck,
  FileDown,
  Languages,
];

export const HelpDisclaimerView: React.FC<HelpDisclaimerViewProps> = ({
  darkMode,
  onToggleDarkMode,
  onReplayWalkthrough,
}) => {
  const { language, setLanguage, pack, t, providerMeta } = useI18n();
  const [copiedUrl, setCopiedUrl] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopySite = async () => {
    try {
      await navigator.clipboard.writeText('info.pelsoft.org');
      setCopiedUrl(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedUrl(false);
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="neu-raised rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {t('help.title')}
          </h1>
          <p className="mt-1 text-sm text-[var(--neu-ink-muted)]">
            {t('help.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="neu-btn min-h-[44px] px-4 rounded-xl text-xs font-semibold text-[var(--neu-ink)] inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{darkMode ? t('help.lightTheme') : t('help.darkTheme')}</span>
          </button>

          <button
            type="button"
            onClick={onReplayWalkthrough}
            className="neu-btn min-h-[44px] px-4 rounded-xl text-xs font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{t('help.replayWalkthrough')}</span>
          </button>
        </div>
      </section>

      {/* Prominent Language Selector Card (All 18 Languages) */}
      <section className="neu-raised rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="neu-inset w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 text-[#0D7377] dark:text-teal-400">
            <Languages className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold">{t('help.languageCardTitle')}</h2>
            <p className="text-sm text-[var(--neu-ink-muted)] mt-0.5">
              {t('help.languageCardDesc')}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
          {LANGUAGE_OPTIONS.map((opt) => {
            const selected = opt.code === language;
            return (
              <button
                key={opt.code}
                type="button"
                onClick={() => setLanguage(opt.code)}
                aria-pressed={selected}
                className={`min-h-[46px] px-3 py-2 rounded-xl text-start transition-all cursor-pointer flex items-center justify-between gap-1.5 ${
                  selected
                    ? 'neu-btn-selected text-[#0D7377] dark:text-teal-300 font-bold'
                    : 'neu-btn text-[var(--neu-ink)] font-medium'
                }`}
              >
                <span className="min-w-0 truncate">
                  <span className="block text-xs font-bold truncate">{opt.nativeName}</span>
                  <span className="block text-[10px] text-[var(--neu-ink-muted)] truncate">
                    {opt.englishName}
                  </span>
                </span>
                {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      </section>

      {/* Prominent Mandatory Legal & Medical Disclaimer */}
      <section className="neu-raised rounded-3xl p-6 sm:p-7 space-y-4">
        <div className="flex items-start gap-3.5">
          <div className="neu-inset w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 text-[#BE123C] dark:text-rose-400">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-[#BE123C] dark:text-rose-400">
              {t('help.disclaimerTitle')}
            </h2>
            <p className="text-xs font-medium text-[var(--neu-ink-muted)] mt-0.5">
              {t('help.disclaimerSub')}
            </p>
          </div>
        </div>

        <div className="neu-inset rounded-2xl p-5 space-y-3 text-sm leading-relaxed text-[var(--neu-ink)]">
          <p>
            <strong>{t('help.disclaimerP1Lead')}</strong> {t('help.disclaimerP1Body')}
          </p>
          <p className="text-[var(--neu-ink-muted)]">
            <strong className="text-[var(--neu-ink)]">{t('help.disclaimerP2Lead')}</strong>{' '}
            {t('help.disclaimerP2Body')}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 Cols: Complete Function Explanations + Detailed API Key Guides */}
        <div className="lg:col-span-8 space-y-6">
          <section className="neu-raised rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-2.5">
              <BookOpen className="w-5 h-5 text-[#0D7377] dark:text-teal-400" />
              <h2 className="text-lg font-bold">{t('help.guideHeading')}</h2>
            </div>

            <div className="space-y-4">
              {pack.helpGuides.map((guide, index) => {
                const Icon = GUIDE_ICONS[index] ?? BookOpen;
                return (
                  <div key={guide.title} className="neu-inset rounded-2xl p-4 sm:p-5 flex items-start gap-4">
                    <div className="neu-raised-sm w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-[#0D7377] dark:text-teal-400">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-sm sm:text-base font-bold text-[var(--neu-ink)]">
                        {guide.title}
                      </h3>
                      <p className="text-sm text-[var(--neu-ink-muted)] leading-relaxed">
                        {guide.description}
                      </p>
                    </div>
                  </div>
                );
              })}

              {/* Vaccinations & Managed Vaccine Catalog Guide */}
              <div className="neu-inset rounded-2xl p-4 sm:p-5 flex items-start gap-4">
                <div className="neu-raised-sm w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-[#0D7377] dark:text-teal-400">
                  <Syringe className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm sm:text-base font-bold text-[var(--neu-ink)]">
                    {t('vac.helpTitle')}
                  </h3>
                  <p className="text-sm text-[var(--neu-ink-muted)] leading-relaxed">
                    {t('vac.helpDesc')}
                  </p>
                </div>
              </div>

              {/* Dental Care & Physiotherapy Guide */}
              <div className="neu-inset rounded-2xl p-4 sm:p-5 flex items-start gap-4">
                <div className="neu-raised-sm w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-[#0D7377] dark:text-teal-400">
                  <BriefcaseMedical className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm sm:text-base font-bold text-[var(--neu-ink)]">
                    {t('care.helpTitle')}
                  </h3>
                  <p className="text-sm text-[var(--neu-ink-muted)] leading-relaxed">
                    {t('care.helpDesc')}
                  </p>
                </div>
              </div>

              {/* Daily Exercise, Managed Exercise Types & Chart Guide */}
              <div className="neu-inset rounded-2xl p-4 sm:p-5 flex items-start gap-4">
                <div className="neu-raised-sm w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-[#0D7377] dark:text-teal-400">
                  <Dumbbell className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm sm:text-base font-bold text-[var(--neu-ink)]">
                    {t('ex.helpTitle')}
                  </h3>
                  <p className="text-sm text-[var(--neu-ink-muted)] leading-relaxed">
                    {t('ex.helpDesc')}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Detailed Step-by-Step Guide: How to Get an AI Provider API Key */}
          <section className="neu-raised rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex items-start gap-3">
              <div className="neu-inset w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 text-[#0D7377] dark:text-teal-400">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold">{t('apikey.helpSectionTitle')}</h2>
                <p className="text-sm text-[var(--neu-ink-muted)] mt-0.5 leading-relaxed">
                  {t('apikey.helpSectionSub')}
                </p>
              </div>
            </div>

            <div className="neu-inset rounded-2xl p-4 text-xs sm:text-sm text-[var(--neu-ink-muted)] leading-relaxed">
              {t('apikey.securityNote')}
            </div>

            <div className="space-y-4">
              {PROVIDER_PRESETS.map((preset) => {
                const meta = providerMeta(preset.id);
                return (
                  <article key={preset.id} className="neu-inset rounded-2xl p-4 sm:p-5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm sm:text-base font-bold text-[var(--neu-ink)]">
                          {meta.name}
                        </h3>
                        <p className="text-xs text-[var(--neu-ink-muted)] mt-0.5">
                          {meta.description}
                        </p>
                      </div>
                      <a
                        href={preset.apiKeyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="neu-btn min-h-[36px] px-3 rounded-xl text-xs font-bold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <span>{t('apikey.openPortal')}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    </div>

                    <ol className="list-decimal ps-5 space-y-1.5 text-xs sm:text-sm text-[var(--neu-ink)] leading-relaxed">
                      <li>{t(`apikey.${preset.id}.s1`)}</li>
                      <li>{t(`apikey.${preset.id}.s2`)}</li>
                      <li>{t(`apikey.${preset.id}.s3`)}</li>
                      <li>{t(`apikey.${preset.id}.s4`)}</li>
                    </ol>

                    <p className="text-xs text-[var(--neu-ink-muted)] pt-1.5 border-t border-[var(--neu-divider)] leading-relaxed">
                      <strong className="text-[var(--neu-ink)]">{t('apikey.tipLabel')}:</strong>{' '}
                      {t(`apikey.${preset.id}.tip`)}
                    </p>
                  </article>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right 4 Cols: Contact, More Apps & PWA Install */}
        <aside className="lg:col-span-4 space-y-6">
          <section className="neu-raised rounded-3xl p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-bold">{t('help.installTitle')}</h2>
            <p className="text-sm text-[var(--neu-ink-muted)] leading-relaxed">
              {t('help.installDesc')}
            </p>
            <div>
              <PWAInstallButton />
            </div>
          </section>

          <section className="neu-raised rounded-3xl p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-bold">{t('help.questionsTitle')}</h2>
            <p className="text-sm text-[var(--neu-ink-muted)] leading-relaxed">
              {t('help.questionsDesc')}
            </p>

            <div className="space-y-3">
              <a
                href="mailto:peltagsoftware@gmail.com?subject=MyHealthPro%20Question"
                className="neu-btn w-full min-h-[48px] px-4 rounded-2xl flex items-center gap-3 text-sm font-semibold text-[#0D7377] dark:text-teal-300"
              >
                <Mail className="w-4 h-4 shrink-0" />
                <span className="truncate">peltagsoftware@gmail.com</span>
              </a>

              <div className="neu-inset rounded-2xl p-3.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Globe className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[11px] text-[var(--neu-ink-muted)]">{t('help.moreApps')}</p>
                    <a
                      href="https://info.pelsoft.org"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-bold text-[#0D7377] dark:text-teal-300 font-mono-num truncate block hover:underline underline-offset-4"
                    >
                      info.pelsoft.org
                    </a>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopySite()}
                  aria-label={`${t('common.copy')} info.pelsoft.org`}
                  className="neu-btn min-h-[38px] px-3 rounded-xl text-xs font-semibold text-[var(--neu-ink)] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  {copiedUrl ? <Check className="w-3.5 h-3.5 text-[#0D7377]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedUrl ? t('common.copied') : t('common.copy')}</span>
                </button>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
};

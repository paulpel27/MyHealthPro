import type { LanguageCode } from '../types/health';

export interface LanguageOption {
  code: LanguageCode;
  nativeName: string;
  englishName: string;
  locale: string;
  dir: 'ltr' | 'rtl';
  pdfUnicodeCanvas?: boolean;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'en', nativeName: 'English', englishName: 'English', locale: 'en-US', dir: 'ltr' },
  { code: 'nl', nativeName: 'Nederlands', englishName: 'Dutch', locale: 'nl-NL', dir: 'ltr' },
  { code: 'de', nativeName: 'Deutsch', englishName: 'German', locale: 'de-DE', dir: 'ltr' },
  { code: 'fr', nativeName: 'Français', englishName: 'French', locale: 'fr-FR', dir: 'ltr' },
  { code: 'es', nativeName: 'Español', englishName: 'Spanish', locale: 'es-ES', dir: 'ltr' },
  { code: 'pt', nativeName: 'Português', englishName: 'Portuguese', locale: 'pt-PT', dir: 'ltr' },
  { code: 'it', nativeName: 'Italiano', englishName: 'Italian', locale: 'it-IT', dir: 'ltr' },
  { code: 'no', nativeName: 'Norsk', englishName: 'Norwegian', locale: 'nb-NO', dir: 'ltr' },
  { code: 'sv', nativeName: 'Svenska', englishName: 'Swedish', locale: 'sv-SE', dir: 'ltr' },
  { code: 'fi', nativeName: 'Suomi', englishName: 'Finnish', locale: 'fi-FI', dir: 'ltr' },
  { code: 'da', nativeName: 'Dansk', englishName: 'Danish', locale: 'da-DK', dir: 'ltr' },
  { code: 'pl', nativeName: 'Polski', englishName: 'Polish', locale: 'pl-PL', dir: 'ltr', pdfUnicodeCanvas: true },
  { code: 'cs', nativeName: 'Čeština', englishName: 'Czech', locale: 'cs-CZ', dir: 'ltr', pdfUnicodeCanvas: true },
  { code: 'hu', nativeName: 'Magyar', englishName: 'Hungarian', locale: 'hu-HU', dir: 'ltr', pdfUnicodeCanvas: true },
  { code: 'ja', nativeName: '日本語', englishName: 'Japanese', locale: 'ja-JP', dir: 'ltr', pdfUnicodeCanvas: true },
  { code: 'zh', nativeName: '中文', englishName: 'Chinese', locale: 'zh-CN', dir: 'ltr', pdfUnicodeCanvas: true },
  { code: 'ko', nativeName: '한국어', englishName: 'Korean', locale: 'ko-KR', dir: 'ltr', pdfUnicodeCanvas: true },
  { code: 'ar', nativeName: 'العربية', englishName: 'Arabic', locale: 'ar', dir: 'rtl', pdfUnicodeCanvas: true },
];

export const VALID_LANGUAGE_CODES = new Set<LanguageCode>(LANGUAGE_OPTIONS.map((l) => l.code));

export function getLanguageOption(code: LanguageCode | string | undefined): LanguageOption {
  return LANGUAGE_OPTIONS.find((l) => l.code === code) ?? LANGUAGE_OPTIONS[0];
}

export interface WalkthroughStepText {
  title: string;
  subtitle: string;
  body: string;
  highlights: [string, string, string];
}

export interface HelpGuideText {
  title: string;
  description: string;
}

export interface RedFlagGroupText {
  category: string;
  items: string[];
}

export interface TranslationPack {
  ui: Record<string, string>;
  symptoms: Record<string, string>;
  triggers: Record<string, string>;
  reliefs: Record<string, string>;
  categories: Record<string, string>;
  severity: Record<'1' | '2' | '3' | '4' | '5', string>;
  reliefOutcomes: Record<'helped' | 'partial' | 'no_effect', string>;
  parameters: Record<
    string,
    {
      label: string;
      normalRangeText: string;
      primaryLabel?: string;
      secondaryLabel?: string;
    }
  >;
  genders: Record<string, string>;
  diagnosisStatuses: Record<string, string>;
  specialties: Record<string, string>;
  weekdays: {
    full: [string, string, string, string, string, string, string]; // Mon..Sun
    short: [string, string, string, string, string, string, string]; // Mon..Sun
  };
  providers: Record<string, { name: string; description: string; keyPlaceholder?: string }>;
  quickFollowUps: [string, string, string];
  redFlags: RedFlagGroupText[];
  walkthrough: [WalkthroughStepText, WalkthroughStepText, WalkthroughStepText, WalkthroughStepText];
  helpGuides: HelpGuideText[];
}

import type {
  AdvisorProviderId,
  CatalogItemOverride,
  DiagnosisStatus,
  LanguageCode,
  MeasurementParameter,
  PersonGender,
  ReliefOutcome,
} from '../types/health';
import {
  LANGUAGE_OPTIONS,
  VALID_LANGUAGE_CODES,
  getLanguageOption,
  type LanguageOption,
  type TranslationPack,
} from './types';
import { EN_PACK } from './locales/en';
import { NL_PACK } from './locales/nl';
import { DE_PACK } from './locales/de';
import { FR_PACK } from './locales/fr';
import { ES_PACK } from './locales/es';
import { PT_PACK } from './locales/pt';
import { IT_PACK } from './locales/it';
import { NO_PACK } from './locales/no';
import { SV_PACK } from './locales/sv';
import { FI_PACK } from './locales/fi';
import { DA_PACK } from './locales/da';
import { PL_PACK } from './locales/pl';
import { CS_PACK } from './locales/cs';
import { HU_PACK } from './locales/hu';
import { JA_PACK } from './locales/ja';
import { ZH_PACK } from './locales/zh';
import { KO_PACK } from './locales/ko';
import { AR_PACK } from './locales/ar';

export { LANGUAGE_OPTIONS, VALID_LANGUAGE_CODES, getLanguageOption };
export type { LanguageOption, TranslationPack };

export const LANGUAGE_STORAGE_KEY = 'mhp_lang';

export const TRANSLATION_PACKS: Record<LanguageCode, TranslationPack> = {
  en: EN_PACK,
  nl: NL_PACK,
  de: DE_PACK,
  fr: FR_PACK,
  es: ES_PACK,
  pt: PT_PACK,
  it: IT_PACK,
  no: NO_PACK,
  sv: SV_PACK,
  fi: FI_PACK,
  da: DA_PACK,
  pl: PL_PACK,
  cs: CS_PACK,
  hu: HU_PACK,
  ja: JA_PACK,
  zh: ZH_PACK,
  ko: KO_PACK,
  ar: AR_PACK,
};

export function getPack(lang: LanguageCode | string | undefined): TranslationPack {
  if (lang && VALID_LANGUAGE_CODES.has(lang as LanguageCode)) {
    return TRANSLATION_PACKS[lang as LanguageCode];
  }
  return EN_PACK;
}

export function getInitialStoredLanguage(): LanguageCode {
  try {
    const raw = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (raw && VALID_LANGUAGE_CODES.has(raw as LanguageCode)) {
      return raw as LanguageCode;
    }
  } catch {
    // localStorage may be unavailable
  }
  return 'en';
}

export function saveStoredLanguage(lang: LanguageCode): void {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

export function applyDocumentLanguage(lang: LanguageCode): void {
  const meta = getLanguageOption(lang);
  if (typeof document !== 'undefined') {
    document.documentElement.lang = meta.locale;
    document.documentElement.dir = meta.dir;
  }
}

export function translate(
  lang: LanguageCode,
  key: string,
  vars?: Record<string, string | number>
): string {
  const pack = getPack(lang);
  let text = pack.ui[key] ?? EN_PACK.ui[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
    }
  }
  return text;
}

export function formatDateLocalized(isoDate: string, lang: LanguageCode): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return isoDate;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const meta = getLanguageOption(lang);
  try {
    return d.toLocaleDateString(meta.locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return isoDate;
  }
}

export function formatDateTimeLocalized(timestamp: number, lang: LanguageCode): string {
  const d = new Date(timestamp);
  const meta = getLanguageOption(lang);
  try {
    return d.toLocaleString(meta.locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return d.toLocaleString();
  }
}

export function formatShortDateLocalized(isoDate: string, lang: LanguageCode): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return isoDate;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const meta = getLanguageOption(lang);
  try {
    return d.toLocaleDateString(meta.locale, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return isoDate;
  }
}

export function formatTimeLocalized(timestamp: number, lang: LanguageCode): string {
  const d = new Date(timestamp);
  const meta = getLanguageOption(lang);
  try {
    return d.toLocaleTimeString(meta.locale, {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }
}

export function getSymptomLabel(
  lang: LanguageCode,
  id: string,
  fallback?: string,
  overrides?: Record<string, CatalogItemOverride>
): string {
  const override = overrides?.[id]?.label?.trim();
  if (override) return override;
  const pack = getPack(lang);
  return pack.symptoms[id] ?? fallback ?? EN_PACK.symptoms[id] ?? id;
}

export function getTriggerLabel(
  lang: LanguageCode,
  id: string,
  fallback?: string,
  overrides?: Record<string, CatalogItemOverride>
): string {
  const override = overrides?.[id]?.label?.trim();
  if (override) return override;
  const pack = getPack(lang);
  return pack.triggers[id] ?? fallback ?? EN_PACK.triggers[id] ?? id;
}

export function getReliefLabel(
  lang: LanguageCode,
  id: string,
  fallback?: string,
  overrides?: Record<string, CatalogItemOverride>
): string {
  const override = overrides?.[id]?.label?.trim();
  if (override) return override;
  const pack = getPack(lang);
  return pack.reliefs[id] ?? fallback ?? EN_PACK.reliefs[id] ?? id;
}

export function getCategoryLabel(lang: LanguageCode, category: string): string {
  const pack = getPack(lang);
  return pack.categories[category] ?? EN_PACK.categories[category] ?? category;
}

export function getSeverityLabel(lang: LanguageCode, severity: 1 | 2 | 3 | 4 | 5): string {
  const pack = getPack(lang);
  const key = String(severity) as '1' | '2' | '3' | '4' | '5';
  return pack.severity[key] ?? EN_PACK.severity[key] ?? String(severity);
}

export function getReliefOutcomeLabel(lang: LanguageCode, outcome: ReliefOutcome): string {
  const pack = getPack(lang);
  return pack.reliefOutcomes[outcome] ?? EN_PACK.reliefOutcomes[outcome] ?? outcome;
}

export function getParameterInfo(
  lang: LanguageCode,
  paramId: string,
  fallback?: Partial<MeasurementParameter>
): {
  label: string;
  normalRangeText: string;
  primaryLabel?: string;
  secondaryLabel?: string;
} {
  const pack = getPack(lang);
  const localized = pack.parameters[paramId];
  const enLocalized = EN_PACK.parameters[paramId];
  if (localized) {
    return {
      label: localized.label,
      normalRangeText: localized.normalRangeText || fallback?.normalRangeText || enLocalized?.normalRangeText || '',
      primaryLabel: localized.primaryLabel ?? fallback?.primaryLabel ?? enLocalized?.primaryLabel,
      secondaryLabel: localized.secondaryLabel ?? fallback?.secondaryLabel ?? enLocalized?.secondaryLabel,
    };
  }
  return {
    label: fallback?.label ?? enLocalized?.label ?? paramId,
    normalRangeText: fallback?.normalRangeText ?? enLocalized?.normalRangeText ?? '',
    primaryLabel: fallback?.primaryLabel ?? enLocalized?.primaryLabel,
    secondaryLabel: fallback?.secondaryLabel ?? enLocalized?.secondaryLabel,
  };
}

export function getGenderLabel(lang: LanguageCode, gender: PersonGender | string): string {
  const pack = getPack(lang);
  return pack.genders[gender] ?? EN_PACK.genders[gender] ?? gender;
}

export function getDiagnosisStatusLabel(lang: LanguageCode, status: DiagnosisStatus | string): string {
  const pack = getPack(lang);
  return pack.diagnosisStatuses[status] ?? EN_PACK.diagnosisStatuses[status] ?? status;
}

export function getSpecialtyLabel(lang: LanguageCode, specialty: string): string {
  const pack = getPack(lang);
  return pack.specialties[specialty] ?? EN_PACK.specialties[specialty] ?? specialty;
}

export function getProviderMeta(
  lang: LanguageCode,
  providerId: AdvisorProviderId | string
): { name: string; description: string; keyPlaceholder?: string } {
  const pack = getPack(lang);
  return (
    pack.providers[providerId] ??
    EN_PACK.providers[providerId] ?? { name: providerId, description: '' }
  );
}

/**
 * Returns localized display name for default "Primary Profile" while preserving custom user names.
 */
export function getLocalizedPersonName(lang: LanguageCode, name: string, personId?: string): string {
  if ((personId === 'person_default' || personId === 'person-default') && name === 'Primary Profile') {
    return translate(lang, 'app.primaryProfile');
  }
  return name;
}

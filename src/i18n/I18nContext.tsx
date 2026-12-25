import React, { createContext, useContext, useEffect, useMemo } from 'react';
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
  applyDocumentLanguage,
  formatDateLocalized,
  formatDateTimeLocalized,
  formatShortDateLocalized,
  formatTimeLocalized,
  getCategoryLabel,
  getDiagnosisStatusLabel,
  getGenderLabel,
  getLanguageOption,
  getLocalizedPersonName,
  getPack,
  getParameterInfo,
  getProviderMeta,
  getReliefLabel,
  getReliefOutcomeLabel,
  getSeverityLabel,
  getSpecialtyLabel,
  getSymptomLabel,
  getTriggerLabel,
  saveStoredLanguage,
  translate,
  type LanguageOption,
  type TranslationPack,
} from './index';

export interface I18nContextValue {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  langMeta: LanguageOption;
  pack: TranslationPack;
  dir: 'ltr' | 'rtl';
  locale: string;
  t: (key: string, vars?: Record<string, string | number>) => string;
  formatDate: (isoDate: string) => string;
  formatShortDate: (isoDate: string) => string;
  formatDateTime: (timestamp: number) => string;
  formatTime: (timestamp: number) => string;
  symptomLabel: (id: string, fallback?: string, overrides?: Record<string, CatalogItemOverride>) => string;
  triggerLabel: (id: string, fallback?: string, overrides?: Record<string, CatalogItemOverride>) => string;
  reliefLabel: (id: string, fallback?: string, overrides?: Record<string, CatalogItemOverride>) => string;
  categoryLabel: (category: string) => string;
  severityLabel: (severity: 1 | 2 | 3 | 4 | 5) => string;
  outcomeLabel: (outcome: ReliefOutcome) => string;
  parameterInfo: (paramId: string, fallback?: Partial<MeasurementParameter>) => {
    label: string;
    normalRangeText: string;
    primaryLabel?: string;
    secondaryLabel?: string;
  };
  genderLabel: (gender: PersonGender | string) => string;
  statusLabel: (status: DiagnosisStatus | string) => string;
  specialtyLabel: (specialty: string) => string;
  providerMeta: (providerId: AdvisorProviderId | string) => {
    name: string;
    description: string;
    keyPlaceholder?: string;
  };
  personName: (name: string, personId?: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

interface I18nProviderProps {
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  children: React.ReactNode;
}

export const I18nProvider: React.FC<I18nProviderProps> = ({
  language,
  onChangeLanguage,
  children,
}) => {
  useEffect(() => {
    applyDocumentLanguage(language);
    saveStoredLanguage(language);
  }, [language]);

  const value = useMemo<I18nContextValue>(() => {
    const langMeta = getLanguageOption(language);
    const pack = getPack(language);
    return {
      language,
      setLanguage: onChangeLanguage,
      langMeta,
      pack,
      dir: langMeta.dir,
      locale: langMeta.locale,
      t: (key, vars) => translate(language, key, vars),
      formatDate: (isoDate) => formatDateLocalized(isoDate, language),
      formatShortDate: (isoDate) => formatShortDateLocalized(isoDate, language),
      formatDateTime: (ts) => formatDateTimeLocalized(ts, language),
      formatTime: (ts) => formatTimeLocalized(ts, language),
      symptomLabel: (id, fallback, overrides) => getSymptomLabel(language, id, fallback, overrides),
      triggerLabel: (id, fallback, overrides) => getTriggerLabel(language, id, fallback, overrides),
      reliefLabel: (id, fallback, overrides) => getReliefLabel(language, id, fallback, overrides),
      categoryLabel: (category) => getCategoryLabel(language, category),
      severityLabel: (sev) => getSeverityLabel(language, sev),
      outcomeLabel: (outcome) => getReliefOutcomeLabel(language, outcome),
      parameterInfo: (paramId, fallback) => getParameterInfo(language, paramId, fallback),
      genderLabel: (gender) => getGenderLabel(language, gender),
      statusLabel: (status) => getDiagnosisStatusLabel(language, status),
      specialtyLabel: (specialty) => getSpecialtyLabel(language, specialty),
      providerMeta: (providerId) => getProviderMeta(language, providerId),
      personName: (name, personId) => getLocalizedPersonName(language, name, personId),
    };
  }, [language, onChangeLanguage]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return ctx;
}

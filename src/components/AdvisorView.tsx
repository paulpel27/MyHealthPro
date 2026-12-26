import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Wifi,
  WifiOff,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  AlertTriangle,
  Stethoscope,
  Trash2,
  Loader2,
  FileDown,
  Save,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  BookmarkPlus,
  ShieldCheck,
  MessageSquarePlus,
  Send,
  ShieldAlert,
  HelpCircle,
  ExternalLink,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type {
  AdvisorConnectionProfile,
  AdvisorFollowUp,
  AdvisorProviderId,
  AdvisorReport,
  AdvisorSettings,
  CareVisitRecord,
  CatalogItem,
  CatalogItemOverride,
  CheckInEntry,
  DiagnosisRecord,
  ExerciseRecord,
  ExerciseTypeItem,
  MeasurementParameter,
  MeasurementRecord,
  MedicationRecord,
  PersonProfile,
  VaccinationRecord,
  VaccineCatalogItem,
} from '../types/health';
import { getDateKey } from '../data/catalog';
import { formatDurationParts } from '../data/careAndExercise';
import {
  computeLocalCorrelations,
  computeReliefEffectiveness,
  computeSymptomSummaries,
} from '../lib/correlationEngine';
import {
  PROVIDER_PRESETS,
  analyzeSymptomsWithProvider,
  askAdvisorFollowUp,
  fetchAvailableModels,
  getProviderPreset,
  testAdvisorConnection,
} from '../lib/advisorClient';
import { formatMeasurementValue } from '../data/parameters';
import { computePersonAgeYears } from './PersonProfileModal';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useI18n } from '../i18n/I18nContext';

interface AdvisorViewProps {
  activePerson: PersonProfile;
  entries: CheckInEntry[];
  measurements: MeasurementRecord[];
  parameters?: MeasurementParameter[];
  diagnoses: DiagnosisRecord[];
  medications: MedicationRecord[];
  vaccinations?: VaccinationRecord[];
  vaccines?: VaccineCatalogItem[];
  careVisits?: CareVisitRecord[];
  exercises?: ExerciseRecord[];
  exerciseTypes?: ExerciseTypeItem[];
  triggerCatalog: CatalogItem[];
  overrides?: Record<string, CatalogItemOverride>;
  advisorSettings: AdvisorSettings;
  reports: AdvisorReport[];
  onUpdateAdvisorSettings: (next: AdvisorSettings) => Promise<void>;
  onSaveReport: (report: AdvisorReport) => Promise<void>;
  onUpdateReport: (report: AdvisorReport) => Promise<void>;
  onDeleteReport: (id: string) => Promise<void>;
  onExportPDF: () => void;
}

type ScopeMode = '14d' | '30d' | 'all' | 'custom_only';

export const AdvisorView: React.FC<AdvisorViewProps> = ({
  activePerson,
  entries,
  measurements,
  parameters = [],
  diagnoses,
  medications,
  vaccinations = [],
  vaccines = [],
  careVisits = [],
  exercises = [],
  exerciseTypes = [],
  triggerCatalog,
  overrides,
  advisorSettings,
  reports,
  onUpdateAdvisorSettings,
  onSaveReport,
  onUpdateReport,
  onDeleteReport,
  onExportPDF,
}) => {
  const isOnline = useOnlineStatus();
  const {
    language,
    pack,
    t,
    formatDateTime,
    formatTime,
    symptomLabel,
    triggerLabel,
    reliefLabel,
    outcomeLabel,
    parameterInfo,
    genderLabel,
    statusLabel,
    specialtyLabel,
    providerMeta,
    personName,
  } = useI18n();

  const [provider, setProvider] = useState<AdvisorProviderId>(advisorSettings.provider);
  const [apiKey, setApiKey] = useState<string>(advisorSettings.apiKey);
  const [model, setModel] = useState<string>(advisorSettings.model);
  const [baseUrl, setBaseUrl] = useState<string>(advisorSettings.baseUrl);
  const [profileName, setProfileName] = useState<string>('');
  const [showKey, setShowKey] = useState(false);
  const [showKeyGuide, setShowKeyGuide] = useState(() => !advisorSettings.apiKey?.trim());

  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [modelListNotice, setModelListNotice] = useState<string | null>(null);

  const [testing, setTesting] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    latencyMs: number | null;
    message: string;
    testedAt: number;
  } | null>(
    advisorSettings.lastTestedAt
      ? {
          ok: Boolean(advisorSettings.lastTestSuccess),
          latencyMs: advisorSettings.lastTestLatencyMs,
          message: advisorSettings.lastTestMessage ?? '',
          testedAt: advisorSettings.lastTestedAt,
        }
      : null
  );

  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [scopeMode, setScopeMode] = useState<ScopeMode>('30d');
  const [customDescription, setCustomDescription] = useState('');
  const [activeReportId, setActiveReportId] = useState<string | null>(reports[0]?.id ?? null);

  // Follow-up Q&A state
  const [followUpInput, setFollowUpInput] = useState('');
  const [askingFollowUp, setAskingFollowUp] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);

  // Offline red-flag triage checklist visibility
  const [showOfflineTriage, setShowOfflineTriage] = useState(false);

  const noticeTimerRef = useRef<number | null>(null);
  const showSaveNotice = (msg: string, ms = 3500) => {
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    setSaveNotice(msg);
    noticeTimerRef.current = window.setTimeout(() => {
      setSaveNotice(null);
      noticeTimerRef.current = null;
    }, ms);
  };

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setProvider(advisorSettings.provider);
    setApiKey(advisorSettings.apiKey);
    setModel(advisorSettings.model);
    setBaseUrl(advisorSettings.baseUrl);
  }, [advisorSettings.provider, advisorSettings.apiKey, advisorSettings.model, advisorSettings.baseUrl]);

  useEffect(() => {
    setCustomDescription('');
    setFollowUpInput('');
    setFollowUpError(null);
    setErrorMsg(null);
  }, [activePerson.id]);

  useEffect(() => {
    if (!activeReportId || !reports.some((r) => r.id === activeReportId)) {
      setActiveReportId(reports[0]?.id ?? null);
    }
  }, [reports, activeReportId, activePerson.id]);

  const activePersonDisplayName = personName(activePerson.name, activePerson.id);

  const personContext = useMemo(
    () => ({
      id: activePerson.id,
      name: activePersonDisplayName,
      birthdate: activePerson.birthdate || undefined,
      ageYears: computePersonAgeYears(activePerson.birthdate),
      gender: activePerson.gender ? genderLabel(activePerson.gender) : undefined,
      notes: activePerson.notes || undefined,
    }),
    [activePerson, activePersonDisplayName, genderLabel]
  );

  const latestMeasurementsSummary = useMemo(() => {
    const paramMap = new Map(parameters.map((p) => [p.id, p]));
    const seen = new Set<string>();
    const lines: string[] = [];
    for (const m of [...measurements].sort((a, b) => b.timestamp - a.timestamp)) {
      const key = `${m.parameterId}__${m.unit}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const timeStr = formatTime(m.timestamp);
      const paramDef = paramMap.get(m.parameterId);
      const info = parameterInfo(m.parameterId, paramDef ?? { label: m.parameterLabel });
      const extraMeta = [
        paramDef?.description ? `${t('vitals.descHeading')}: ${paramDef.description}` : null,
        info.normalRangeText ? `${t('vitals.normalRefInline')} ${info.normalRangeText}` : null,
        m.notes ? `${t('common.notes')}: ${m.notes}` : null,
      ]
        .filter(Boolean)
        .join('; ');
      lines.push(
        `- ${info.label}: ${formatMeasurementValue(m)} (${m.dateKey} ${timeStr}${extraMeta ? ` · ${extraMeta}` : ''})`
      );
      if (lines.length >= 12) break;
    }
    return lines;
  }, [measurements, parameters, formatTime, parameterInfo, t]);

  const officialDiagnosesSummary = useMemo(() => {
    return diagnoses.slice(0, 20).map((d) => {
      const by =
        d.clinicianType === 'Specialist'
          ? `${t('diag.specialistShort')} (${specialtyLabel(d.specialty || 'Specialist')})`
          : t('diag.gpShort');
      const extra = [
        d.clinicianName || null,
        d.icdCode ? t('diag.codePrefix', { code: d.icdCode }) : null,
        d.notes ? `${t('common.notes')}: ${d.notes}` : null,
      ]
        .filter(Boolean)
        .join('; ');
      return `- ${d.condition} [${statusLabel(d.status)}] — ${d.diagnosedDate} · ${by}${extra ? ` (${extra})` : ''}`;
    });
  }, [diagnoses, t, specialtyLabel, statusLabel]);

  const medicationUsageSummary = useMemo(() => {
    return medications.slice(0, 20).map((m) => {
      const period = `${m.startDate} ${t('pdf.to')} ${m.endDate || t('common.ongoing')}`;
      const doseStr = [m.dosage?.trim(), m.dailyDoses?.trim()].filter(Boolean).join(' · ');
      return `- ${m.medicine}${doseStr ? ` (${doseStr})` : ''} · ${period}${m.notes ? ` — ${t('common.notes')}: ${m.notes}` : ''}`;
    });
  }, [medications, t]);

  const vaccinationSummary = useMemo(() => {
    const vacMap = new Map(vaccines.map((v) => [v.id, v.name]));
    return vaccinations.slice(0, 25).map((v) => {
      const name = vacMap.get(v.vaccineId) ?? v.vaccineName;
      const meta = [
        v.doseNumber || null,
        v.batchNumber ? `${t('vac.batchShort')}: ${v.batchNumber}` : null,
        v.location || null,
        v.nextDueDate ? t('vac.nextDuePrefix', { date: v.nextDueDate }) : null,
      ]
        .filter(Boolean)
        .join('; ');
      return `- ${name} (${v.dateKey} ${v.time})${meta ? ` · ${meta}` : ''}${v.notes ? ` — ${t('common.notes')}: ${v.notes}` : ''}`;
    });
  }, [vaccinations, vaccines, t]);

  const careVisitsSummary = useMemo(() => {
    return careVisits.slice(0, 20).map((c) => {
      const disc = c.discipline === 'dental' ? t('care.dental') : t('care.physio');
      const meta = [
        c.providerName || null,
        c.nextVisitDate ? t('care.nextVisitShort', { date: c.nextVisitDate }) : null,
      ]
        .filter(Boolean)
        .join('; ');
      return `- [${disc}] ${c.treatmentType} (${c.dateKey} ${c.time})${meta ? ` · ${meta}` : ''}: ${c.description}${c.notes ? ` — ${t('common.notes')}: ${c.notes}` : ''}`;
    });
  }, [careVisits, t]);

  const exerciseSummary = useMemo(() => {
    const typeMap = new Map(exerciseTypes.map((et) => [et.id, et.name]));
    const hShort = t('ex.hourShort');
    const mShort = t('ex.minShort');
    return exercises.slice(0, 25).map((ex) => {
      const name = typeMap.get(ex.exerciseTypeId) ?? ex.exerciseTypeName;
      const dur = formatDurationParts(ex.totalMinutes, hShort, mShort);
      return `- ${name} (${ex.dateKey} ${ex.time}) · ${dur} (${ex.totalMinutes} min)${ex.notes ? ` — ${ex.notes}` : ''}`;
    });
  }, [exercises, exerciseTypes, t]);

  const preset = useMemo(() => getProviderPreset(provider), [provider]);
  const localizedPreset = useMemo(() => providerMeta(provider), [providerMeta, provider]);

  const modelSuggestions = useMemo(() => {
    const merged = new Set<string>([...preset.suggestedModels, ...availableModels]);
    if (model.trim()) merged.add(model.trim());
    return Array.from(merged);
  }, [preset.suggestedModels, availableModels, model]);

  const scopedEntries = useMemo(() => {
    if (scopeMode === 'custom_only') return [];
    if (scopeMode === 'all') return entries;
    const days = scopeMode === '14d' ? 14 : 30;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    const cutoffKey = getDateKey(cutoff);
    return entries.filter((e) => e.dateKey >= cutoffKey);
  }, [entries, scopeMode]);

  const isLocalEndpoint = (url: string) =>
    url.includes('localhost') || url.includes('127.0.0.1') || url.includes('[::1]');

  const hasUnsavedChanges =
    provider !== advisorSettings.provider ||
    apiKey !== advisorSettings.apiKey ||
    model !== advisorSettings.model ||
    baseUrl !== advisorSettings.baseUrl;

  const isConnectionReady = !preset.requiresApiKey || apiKey.trim().length > 0;

  const matchStrengthLabel = (strength: 'High' | 'Moderate' | 'Low'): string => {
    if (strength === 'High') return t('advisor.matchHigh');
    if (strength === 'Moderate') return t('advisor.matchModerate');
    return t('advisor.matchLow');
  };

  const handleProviderSelect = (nextProvider: AdvisorProviderId) => {
    const nextPreset = getProviderPreset(nextProvider);
    setProvider(nextProvider);
    setBaseUrl(nextPreset.defaultBaseUrl);
    setModel(nextPreset.defaultModel);
    setAvailableModels([]);
    setModelListNotice(null);
    setSaveNotice(null);
    setErrorMsg(null);
  };

  const handleSaveConnection = async (alsoSaveProfile = false) => {
    setErrorMsg(null);
    const cleanedModel = model.trim() || preset.defaultModel;
    const cleanedUrl = baseUrl.trim() || preset.defaultBaseUrl;
    const cleanedKey = apiKey.trim();

    let nextProfiles = advisorSettings.savedProfiles;
    let nextActiveProfileId = advisorSettings.activeProfileId;

    if (alsoSaveProfile) {
      const label = profileName.trim() || `${preset.shortName} · ${cleanedModel.split('/').pop() ?? cleanedModel}`;
      const newProfile: AdvisorConnectionProfile = {
        id: `prof_${Date.now()}`,
        label,
        provider,
        apiKey: cleanedKey,
        model: cleanedModel,
        baseUrl: cleanedUrl,
        lastTestedAt: testResult?.testedAt ?? null,
        lastTestSuccess: testResult?.ok ?? null,
        lastTestLatencyMs: testResult?.latencyMs ?? null,
        lastTestMessage: testResult?.message ?? null,
      };
      nextProfiles = [newProfile, ...nextProfiles.filter((p) => p.label !== label)];
      nextActiveProfileId = newProfile.id;
      setProfileName('');
    }

    await onUpdateAdvisorSettings({
      ...advisorSettings,
      activeProfileId: nextActiveProfileId,
      provider,
      apiKey: cleanedKey,
      model: cleanedModel,
      baseUrl: cleanedUrl,
      lastTestedAt: testResult?.testedAt ?? advisorSettings.lastTestedAt,
      lastTestSuccess: testResult?.ok ?? advisorSettings.lastTestSuccess,
      lastTestLatencyMs: testResult?.latencyMs ?? advisorSettings.lastTestLatencyMs,
      lastTestMessage: testResult?.message ?? advisorSettings.lastTestMessage,
      savedProfiles: nextProfiles,
    });

    showSaveNotice(alsoSaveProfile ? t('advisor.fbProfileSaved') : t('advisor.fbConnSaved'), 3500);
  };

  const handleLoadProfile = async (prof: AdvisorConnectionProfile) => {
    setProvider(prof.provider);
    setApiKey(prof.apiKey);
    setModel(prof.model);
    setBaseUrl(prof.baseUrl);
    setAvailableModels([]);
    setTestResult(
      prof.lastTestedAt
        ? {
            ok: Boolean(prof.lastTestSuccess),
            latencyMs: prof.lastTestLatencyMs,
            message: prof.lastTestMessage ?? '',
            testedAt: prof.lastTestedAt,
          }
        : null
    );
    await onUpdateAdvisorSettings({
      ...advisorSettings,
      activeProfileId: prof.id,
      provider: prof.provider,
      apiKey: prof.apiKey,
      model: prof.model,
      baseUrl: prof.baseUrl,
      lastTestedAt: prof.lastTestedAt,
      lastTestSuccess: prof.lastTestSuccess,
      lastTestLatencyMs: prof.lastTestLatencyMs,
      lastTestMessage: prof.lastTestMessage,
    });
    showSaveNotice(t('advisor.fbSwitched', { label: prof.label }), 3000);
  };

  const handleDeleteProfile = async (id: string) => {
    const nextProfiles = advisorSettings.savedProfiles.filter((p) => p.id !== id);
    await onUpdateAdvisorSettings({
      ...advisorSettings,
      activeProfileId: advisorSettings.activeProfileId === id ? '' : advisorSettings.activeProfileId,
      savedProfiles: nextProfiles,
    });
  };

  const handleFetchModels = async () => {
    setModelListNotice(null);
    setLoadingModels(true);
    try {
      const list = await fetchAvailableModels({
        provider,
        apiKey: apiKey.trim(),
        model: model.trim(),
        baseUrl: baseUrl.trim() || preset.defaultBaseUrl,
      });
      setAvailableModels(list);
      setModelListNotice(t('advisor.fbLoadedModels', { count: list.length, provider: preset.shortName }));
    } catch (err) {
      setModelListNotice(err instanceof Error ? err.message : t('advisor.connFailed'));
    } finally {
      setLoadingModels(false);
    }
  };

  const handleTestConnection = async () => {
    setErrorMsg(null);
    setSaveNotice(null);
    if (!isOnline && !isLocalEndpoint(baseUrl)) {
      setTestResult({
        ok: false,
        latencyMs: null,
        message: t('advisor.errOffline'),
        testedAt: Date.now(),
      });
      return;
    }

    setTesting(true);
    try {
      const result = await testAdvisorConnection({
        provider,
        apiKey: apiKey.trim(),
        model: model.trim() || preset.defaultModel,
        baseUrl: baseUrl.trim() || preset.defaultBaseUrl,
      });
      const testedAt = Date.now();
      setTestResult({
        ok: result.ok,
        latencyMs: result.latencyMs,
        message: result.message,
        testedAt,
      });

      if (result.ok) {
        await onUpdateAdvisorSettings({
          ...advisorSettings,
          provider,
          apiKey: apiKey.trim(),
          model: model.trim() || preset.defaultModel,
          baseUrl: baseUrl.trim() || preset.defaultBaseUrl,
          lastTestedAt: testedAt,
          lastTestSuccess: true,
          lastTestLatencyMs: result.latencyMs,
          lastTestMessage: result.message,
        });
      }
    } finally {
      setTesting(false);
    }
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!isOnline && !isLocalEndpoint(baseUrl)) {
      setErrorMsg(t('advisor.errOffline'));
      return;
    }

    if (!isConnectionReady) {
      setErrorMsg(t('advisor.errNoKey', { provider: preset.shortName }));
      return;
    }

    if (scopedEntries.length === 0 && !customDescription.trim()) {
      setErrorMsg(t('advisor.errNoData'));
      return;
    }

    setAnalyzing(true);
    try {
      const triggerMap = new Map(triggerCatalog.map((tr) => [tr.id, tr.label]));
      const summaries = computeSymptomSummaries(scopedEntries, language, overrides);
      const correlations = computeLocalCorrelations(scopedEntries, triggerCatalog, language, overrides);
      const reliefEffectiveness = computeReliefEffectiveness(scopedEntries, language, overrides);

      const timeframeLabel =
        scopeMode === 'custom_only'
          ? t('advisor.tfCustomOnly')
          : scopeMode === '14d'
            ? t('advisor.tf14d', { count: scopedEntries.length })
            : scopeMode === '30d'
              ? t('advisor.tf30d', { count: scopedEntries.length })
              : t('advisor.tfAll', { count: scopedEntries.length });

      const recentSnapshots = scopedEntries.slice(0, 20).map((entry) => ({
        date: entry.dateKey,
        symptoms: entry.symptoms.map((s) => `${symptomLabel(s.id, s.label, overrides)} (${s.severity}/5)`),
        triggers: entry.triggers.map((id) => triggerLabel(id, triggerMap.get(id) ?? id, overrides)),
        reliefs: (entry.reliefs ?? []).map(
          (r) => `${reliefLabel(r.id, r.label, overrides)} (${outcomeLabel(r.outcome)})`
        ),
        sleepHours: entry.sleepHours,
        stressLevel: entry.stressLevel,
        notes: entry.notes || undefined,
      }));

      const newReport = await analyzeSymptomsWithProvider({
        connection: {
          provider,
          apiKey: apiKey.trim(),
          model: model.trim() || preset.defaultModel,
          baseUrl: baseUrl.trim() || preset.defaultBaseUrl,
        },
        language,
        person: personContext,
        timeframeLabel,
        customDescription: customDescription.trim(),
        symptomSummaries: summaries,
        correlations,
        reliefEffectiveness: reliefEffectiveness.map((r) => ({
          label: r.label,
          uses: r.uses,
          helpedRate: r.helpedRate,
          summaryText: r.summaryText,
        })),
        latestMeasurements: latestMeasurementsSummary,
        officialDiagnoses: officialDiagnosesSummary,
        medicationUsage: medicationUsageSummary,
        vaccinations: vaccinationSummary,
        careVisits: careVisitsSummary,
        exercises: exerciseSummary,
        recentEntries: recentSnapshots,
      });

      await onSaveReport({ ...newReport, personId: activePerson.id });
      setActiveReportId(newReport.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('advisor.connFailed'));
    } finally {
      setAnalyzing(false);
    }
  };

  const activeReport = useMemo(
    () => reports.find((r) => r.id === activeReportId) ?? reports[0] ?? null,
    [reports, activeReportId]
  );

  const handleSendFollowUp = async (questionText: string) => {
    const cleaned = questionText.trim();
    if (!cleaned || !activeReport) return;
    setFollowUpError(null);

    if (!isOnline && !isLocalEndpoint(baseUrl)) {
      setFollowUpError(t('advisor.errOffline'));
      return;
    }
    if (!isConnectionReady) {
      setFollowUpError(t('advisor.errNoKey', { provider: preset.shortName }));
      return;
    }

    setAskingFollowUp(true);
    try {
      const result = await askAdvisorFollowUp({
        connection: {
          provider,
          apiKey: apiKey.trim(),
          model: model.trim() || preset.defaultModel,
          baseUrl: baseUrl.trim() || preset.defaultBaseUrl,
        },
        language,
        person: personContext,
        officialDiagnoses: officialDiagnosesSummary,
        medicationUsage: medicationUsageSummary,
        report: activeReport,
        question: cleaned,
      });

      const nextTurn: AdvisorFollowUp = {
        id: `fu_${Date.now()}`,
        createdAt: Date.now(),
        question: cleaned,
        answer: result.answer,
        provider: result.provider,
        model: result.model,
      };

      const updated: AdvisorReport = {
        ...activeReport,
        followUps: [...(activeReport.followUps ?? []), nextTurn],
      };

      await onUpdateReport(updated);
      setFollowUpInput('');
    } catch (err) {
      setFollowUpError(err instanceof Error ? err.message : t('advisor.connFailed'));
    } finally {
      setAskingFollowUp(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Offline Red-Flag Triage Toggle */}
      <section className="neu-raised rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {t('advisor.title')}
          </h1>
          <p className="mt-1 text-sm text-[var(--neu-ink-muted)]">
            {t('advisor.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowOfflineTriage((s) => !s)}
            className={`min-h-[44px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              showOfflineTriage
                ? 'neu-btn-selected text-[#BE123C] dark:text-rose-400'
                : 'neu-btn text-[#BE123C] dark:text-rose-400'
            }`}
          >
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{showOfflineTriage ? t('advisor.hideTriage') : t('advisor.showTriage')}</span>
          </button>

          <div className="flex items-center gap-2 text-xs font-medium text-[var(--neu-ink-muted)] whitespace-nowrap shrink-0">
            {isOnline ? (
              <>
                <Wifi className="w-4 h-4 text-[#0D7377] dark:text-teal-400" />
                <span>{t('advisor.onlineReady')}</span>
              </>
            ) : (
              <>
                <WifiOff className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                <span>{t('advisor.offlineReady')}</span>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Built-in Offline Red-Flag Triage Checklist (Always works with zero internet or API key) */}
      {showOfflineTriage && (
        <section className="neu-raised rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--neu-divider)]">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-[#BE123C] dark:text-rose-400 shrink-0" />
              <div>
                <h2 className="text-lg font-bold text-[#BE123C] dark:text-rose-400">
                  {t('advisor.triageTitle')}
                </h2>
                <p className="text-xs text-[var(--neu-ink-muted)]">
                  {t('advisor.triageSub')}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pack.redFlags.map((group) => (
              <div key={group.category} className="neu-inset rounded-2xl p-4 space-y-2">
                <h3 className="text-sm font-bold text-[var(--neu-ink)]">{group.category}</h3>
                <ul className="space-y-1.5 text-xs sm:text-sm text-[var(--neu-ink-muted)] list-disc ps-5 leading-relaxed">
                  {group.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <p className="text-xs text-[var(--neu-ink-muted)]">
            {t('advisor.triageDisclaimer')}
          </p>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 5 Columns: Provider, API Key, Model, Endpoint, Test & Save */}
        <aside className="lg:col-span-5 space-y-6">
          <section className="neu-raised rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold">{t('advisor.setupTitle')}</h2>
                <p className="text-xs text-[var(--neu-ink-muted)] mt-0.5">
                  {t('advisor.setupSub')}
                </p>
              </div>
              <ShieldCheck className="w-5 h-5 text-[#0D7377] dark:text-teal-400 shrink-0" />
            </div>

            <div>
              <label htmlFor="advisor-provider" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
                {t('advisor.providerLabel')}
              </label>
              <select
                id="advisor-provider"
                value={provider}
                onChange={(e) => handleProviderSelect(e.target.value as AdvisorProviderId)}
                className="neu-inset w-full min-h-[44px] px-3.5 rounded-xl text-sm font-medium text-[var(--neu-ink)] bg-transparent focus:outline-2 focus:outline-[#0D7377]"
              >
                {PROVIDER_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {providerMeta(p.id).name || p.name}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-xs text-[var(--neu-ink-muted)] leading-relaxed">
                {localizedPreset.description || preset.description}
              </p>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label htmlFor="advisor-apikey" className="text-xs font-semibold text-[var(--neu-ink-muted)]">
                  {t('advisor.apiKeyLabel')} {preset.requiresApiKey ? t('advisor.requiredTag') : t('advisor.optionalLocalTag')}
                </label>
                <button
                  type="button"
                  onClick={() => setShowKeyGuide((v) => !v)}
                  aria-expanded={showKeyGuide}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D7377] dark:text-[#2dd4bf] hover:underline cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>{t('apikey.howToGetToggle')}</span>
                  {showKeyGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>
              <div className="relative flex items-center">
                <KeyRound className="w-4 h-4 text-[var(--neu-ink-muted)] absolute start-3.5 pointer-events-none" />
                <input
                  id="advisor-apikey"
                  type={showKey ? 'text' : 'password'}
                  autoComplete="off"
                  spellCheck={false}
                  value={apiKey}
                  onChange={(e) => {
                    setApiKey(e.target.value);
                    setSaveNotice(null);
                  }}
                  placeholder={localizedPreset.keyPlaceholder || preset.keyPlaceholder}
                  className="neu-inset w-full min-h-[44px] ps-10 pe-12 rounded-xl text-sm font-mono-num bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  aria-label={t('advisor.apiKeyLabel')}
                  className="absolute end-1.5 min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)] cursor-pointer"
                >
                  {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {showKeyGuide && (
                <div className="mt-2.5 neu-inset rounded-xl p-3.5 space-y-2.5 text-xs text-[var(--neu-ink)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[var(--neu-ink)]">
                      {t('apikey.guideFor', { provider: localizedPreset.name || preset.name })}
                    </span>
                    <a
                      href={preset.apiKeyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#0D7377] dark:text-[#2dd4bf] hover:underline"
                    >
                      <span>{t('apikey.openPortal')}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                  <ol className="list-decimal ps-5 space-y-1.5 text-[var(--neu-ink-muted)] leading-relaxed">
                    <li>{t(`apikey.${provider}.s1`)}</li>
                    <li>{t(`apikey.${provider}.s2`)}</li>
                    <li>{t(`apikey.${provider}.s3`)}</li>
                    <li>{t(`apikey.${provider}.s4`)}</li>
                  </ol>
                  <p className="text-[11px] text-[#0D7377] dark:text-[#2dd4bf] leading-relaxed">
                    <strong className="font-semibold">{t('apikey.tipLabel')}:</strong> {t(`apikey.${provider}.tip`)}
                  </p>
                  <p className="text-[11px] text-[var(--neu-ink-muted)] leading-relaxed border-t border-black/5 dark:border-white/5 pt-2">
                    {t('apikey.securityNote')}
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="advisor-model-input" className="text-xs font-semibold text-[var(--neu-ink-muted)]">
                  {t('advisor.modelLabel')}
                </label>
                {(preset.modelsEndpoint || provider === 'custom') && (
                  <button
                    type="button"
                    disabled={loadingModels}
                    onClick={() => void handleFetchModels()}
                    className="text-xs font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-1 hover:underline cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingModels ? 'animate-spin' : ''}`} />
                    <span>{loadingModels ? t('common.loading') : t('advisor.fetchModels')}</span>
                  </button>
                )}
              </div>

              <input
                id="advisor-model-input"
                type="text"
                list="advisor-model-suggestions"
                value={model}
                onChange={(e) => {
                  setModel(e.target.value);
                  setSaveNotice(null);
                }}
                placeholder={preset.defaultModel}
                className="neu-inset w-full min-h-[44px] px-3.5 rounded-xl text-sm font-mono-num bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
              />
              <datalist id="advisor-model-suggestions">
                {modelSuggestions.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>

              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {preset.suggestedModels.slice(0, 4).map((suggested) => {
                  const active = model.trim() === suggested;
                  return (
                    <button
                      key={suggested}
                      type="button"
                      onClick={() => setModel(suggested)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-mono-num cursor-pointer transition-all ${
                        active
                          ? 'neu-btn-selected text-[#0D7377] dark:text-teal-300 font-semibold'
                          : 'neu-btn text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)]'
                      }`}
                    >
                      {suggested.split('/').pop() ?? suggested}
                    </button>
                  );
                })}
              </div>

              {modelListNotice && (
                <p className="text-[11px] text-[var(--neu-ink-muted)]">{modelListNotice}</p>
              )}
            </div>

            <div>
              <label htmlFor="advisor-baseurl" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
                {t('advisor.endpointLabel')}
              </label>
              <input
                id="advisor-baseurl"
                type="url"
                value={baseUrl}
                onChange={(e) => {
                  setBaseUrl(e.target.value);
                  setSaveNotice(null);
                }}
                placeholder={preset.defaultBaseUrl}
                className="neu-inset w-full min-h-[42px] px-3.5 rounded-xl text-xs font-mono-num bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => void handleSaveConnection(false)}
                className="neu-btn min-h-[46px] px-3.5 rounded-2xl text-xs font-bold text-[var(--neu-ink)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Save className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
                <span>{hasUnsavedChanges ? t('advisor.saveSettings') : t('common.saved')}</span>
              </button>

              <button
                type="button"
                disabled={testing}
                onClick={() => void handleTestConnection()}
                className="neu-cta min-h-[46px] px-3.5 rounded-2xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {testing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>{t('advisor.testing')}</span>
                  </>
                ) : (
                  <>
                    <Wifi className="w-4 h-4 shrink-0" />
                    <span>{t('advisor.testConnection')}</span>
                  </>
                )}
              </button>
            </div>

            <div className="pt-2 border-t border-[var(--neu-divider)] flex gap-2">
              <input
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                placeholder={t('advisor.profileLabelPh')}
                maxLength={40}
                className="neu-inset flex-1 min-h-[40px] px-3 rounded-xl text-xs bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
              />
              <button
                type="button"
                onClick={() => void handleSaveConnection(true)}
                className="neu-btn min-h-[40px] px-3 rounded-xl text-xs font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>{t('advisor.saveProfile')}</span>
              </button>
            </div>

            {saveNotice && (
              <p role="status" className="text-xs font-medium text-[#0D7377] dark:text-teal-300">
                {saveNotice}
              </p>
            )}

            {testResult && (
              <div className="neu-inset rounded-2xl p-3.5 text-xs space-y-1">
                <div className="flex items-center gap-2 font-semibold">
                  {testResult.ok ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
                      <span className="text-[#0D7377] dark:text-teal-300">{t('advisor.connVerified')}</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-4 h-4 text-[#BE123C] dark:text-rose-400 shrink-0" />
                      <span className="text-[#BE123C] dark:text-rose-400">{t('advisor.connFailed')}</span>
                    </>
                  )}
                </div>
                <p className="text-[var(--neu-ink-muted)] break-words">{testResult.message}</p>
                <p className="font-mono-num text-[11px] text-[var(--neu-ink-muted)]">
                  {testResult.latencyMs !== null ? `${testResult.latencyMs} ms · ` : ''}
                  {formatTime(testResult.testedAt)}
                </p>
              </div>
            )}
          </section>

          {advisorSettings.savedProfiles.length > 0 && (
            <section className="neu-raised rounded-3xl p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">{t('advisor.savedProfiles')}</h2>
                <span className="text-xs font-mono-num text-[var(--neu-ink-muted)]">
                  {t('advisor.encryptedCount', { count: advisorSettings.savedProfiles.length })}
                </span>
              </div>
              <div className="space-y-2.5">
                {advisorSettings.savedProfiles.map((prof) => {
                  const isActive = advisorSettings.activeProfileId === prof.id;
                  return (
                    <div
                      key={prof.id}
                      className={`rounded-2xl p-3 flex items-center justify-between gap-2 ${
                        isActive ? 'neu-btn-selected' : 'neu-btn'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void handleLoadProfile(prof)}
                        className="flex-1 text-start min-w-0 cursor-pointer"
                      >
                        <p className="text-xs font-bold text-[var(--neu-ink)] truncate">
                          {prof.label}
                        </p>
                        <p className="text-[11px] font-mono-num text-[var(--neu-ink-muted)] truncate mt-0.5">
                          {getProviderPreset(prof.provider).shortName} · {prof.model}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteProfile(prof.id)}
                        aria-label={`${t('common.delete')} ${prof.label}`}
                        className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[var(--neu-ink-muted)] hover:text-[#BE123C] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {reports.length > 0 && (
            <section className="neu-raised rounded-3xl p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">{t('advisor.savedAnalyses')}</h2>
                <span className="text-xs font-mono-num text-[var(--neu-ink-muted)]">
                  {t('advisor.encryptedCount', { count: reports.length })}
                </span>
              </div>
              <div className="space-y-2.5 max-h-64 overflow-y-auto pe-1">
                {reports.map((rep) => {
                  const selected = activeReport?.id === rep.id;
                  return (
                    <div
                      key={rep.id}
                      className={`rounded-2xl p-3 flex items-center justify-between gap-2 transition-all ${
                        selected ? 'neu-btn-selected' : 'neu-btn'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveReportId(rep.id)}
                        className="flex-1 text-start min-w-0 cursor-pointer"
                      >
                        <p className="text-xs font-semibold text-[var(--neu-ink)] truncate">
                          {rep.timeframeLabel}
                        </p>
                        <p className="text-[11px] font-mono-num text-[var(--neu-ink-muted)] mt-0.5 truncate">
                          {formatDateTime(rep.createdAt)} · {rep.provider} · {rep.model}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteReport(rep.id)}
                        aria-label={t('common.delete')}
                        className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[var(--neu-ink-muted)] hover:text-[#BE123C] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </aside>

        {/* Right 7 Columns: Query Form & Structured Medical Cause Output + Follow-Up Thread */}
        <div className="lg:col-span-7 space-y-6">
          <form onSubmit={(e) => void handleAnalyze(e)} className="neu-raised rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">{t('advisor.analyzeTitle')}</h2>
                <p className="text-xs text-[var(--neu-ink-muted)] mt-0.5">
                  {t('advisor.analyzeSub', {
                    provider: preset.shortName,
                    model: model.trim() || preset.defaultModel,
                  })}
                </p>
              </div>
              <div className="neu-inset rounded-xl p-1 flex items-center gap-1 overflow-x-auto">
                {([
                  { key: '14d', label: t('advisor.scope14d') },
                  { key: '30d', label: t('advisor.scope30d') },
                  { key: 'all', label: t('advisor.scopeAll') },
                  { key: 'custom_only', label: t('advisor.scopeTextOnly') },
                ] as const).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setScopeMode(opt.key)}
                    className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                      scopeMode === opt.key
                        ? 'neu-cta text-white'
                        : 'text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="text-xs text-[var(--neu-ink-muted)] font-mono-num">
              {scopeMode === 'custom_only'
                ? t('advisor.linkedTextOnly', {
                    name: activePersonDisplayName,
                    diagnoses: officialDiagnosesSummary.length,
                    meds: medicationUsageSummary.length,
                  })
                : t('advisor.linkedFull', {
                    name: activePersonDisplayName,
                    entries: scopedEntries.length,
                    vitals: latestMeasurementsSummary.length,
                    diagnoses: officialDiagnosesSummary.length,
                    meds: medicationUsageSummary.length,
                  })}
            </div>

            <div>
              <label htmlFor="symptom-description" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-2">
                {t('advisor.descLabel')}
              </label>
              <textarea
                id="symptom-description"
                rows={4}
                value={customDescription}
                onChange={(e) => setCustomDescription(e.target.value)}
                placeholder={t('advisor.descPh')}
                maxLength={2000}
                className="neu-inset w-full rounded-2xl p-4 text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] resize-y focus:outline-2 focus:outline-[#0D7377]"
              />
            </div>

            {!isConnectionReady && (
              <div className="neu-inset rounded-2xl p-3.5 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2.5">
                <KeyRound className="w-4 h-4 shrink-0" />
                <span>{t('advisor.needKeyBanner', { provider: preset.shortName })}</span>
              </div>
            )}

            {errorMsg && (
              <div role="alert" className="neu-inset rounded-2xl p-4 flex items-start gap-3 text-sm text-[#BE123C] dark:text-rose-400">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-[var(--neu-ink-muted)]">
                {t('advisor.nonDiagNote')}
              </p>
              <button
                type="submit"
                disabled={analyzing || !isConnectionReady}
                className="neu-cta min-h-[48px] px-6 rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-55"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{t('advisor.analyzingBtn')}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>{t('advisor.analyzeBtn')}</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {activeReport ? (
            <article className="neu-raised rounded-3xl p-5 sm:p-7 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[var(--neu-divider)]">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--neu-ink-muted)] font-mono-num">
                    <span>{formatDateTime(activeReport.createdAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeReport.provider}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeReport.model}</span>
                  </div>
                  <h3 className="mt-1.5 text-xl font-bold">{t('advisor.reportTitle')}</h3>
                </div>
                <button
                  type="button"
                  onClick={onExportPDF}
                  className="neu-btn min-h-[42px] px-3.5 rounded-xl text-xs font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileDown className="w-4 h-4" />
                  <span>{t('advisor.includeInPdf')}</span>
                </button>
              </div>

              <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--neu-ink)]">
                {activeReport.summary}
              </p>

              <div className="space-y-4">
                <h4 className="text-base font-bold flex items-center gap-2">
                  <Stethoscope className="w-4 h-4 text-[#0D7377] dark:text-teal-400" />
                  <span>{t('advisor.possibleCausesTitle')}</span>
                </h4>
                <div className="space-y-3.5">
                  {activeReport.possibleCauses.map((cause, idx) => (
                    <div key={`${cause.name}-${idx}`} className="neu-inset rounded-2xl p-4 sm:p-5 space-y-2.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h5 className="text-base font-bold text-[var(--neu-ink)]">{cause.name}</h5>
                        <div className="flex items-center gap-2 text-xs font-medium">
                          <span className="text-[var(--neu-ink-muted)]">{cause.category}</span>
                          <span aria-hidden="true" className="text-[var(--neu-ink-muted)]">·</span>
                          <span
                            className={`font-semibold ${
                              cause.matchStrength === 'High'
                                ? 'text-[#0D7377] dark:text-teal-300'
                                : cause.matchStrength === 'Moderate'
                                  ? 'text-[#B45309] dark:text-amber-300'
                                  : 'text-[var(--neu-ink-muted)]'
                            }`}
                          >
                            {t('advisor.relevanceSuffix', { strength: matchStrengthLabel(cause.matchStrength) })}
                          </span>
                        </div>
                      </div>
                      <p className="text-sm text-[var(--neu-ink-muted)] leading-relaxed">
                        {cause.explanation}
                      </p>
                      {(cause.matchingSymptoms.length > 0 || cause.matchingTriggers.length > 0) && (
                        <div className="pt-2 border-t border-[var(--neu-divider)] text-xs text-[var(--neu-ink-muted)] space-y-1">
                          {cause.matchingSymptoms.length > 0 && (
                            <p>
                              <strong className="text-[var(--neu-ink)]">{t('advisor.matchedSymptoms')}</strong>{' '}
                              {cause.matchingSymptoms.join(' · ')}
                            </p>
                          )}
                          {cause.matchingTriggers.length > 0 && (
                            <p>
                              <strong className="text-[var(--neu-ink)]">{t('advisor.matchedTriggers')}</strong>{' '}
                              {cause.matchingTriggers.join(' · ')}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {activeReport.redFlags.length > 0 && (
                <div className="neu-inset rounded-2xl p-4 sm:p-5 space-y-2.5">
                  <h4 className="text-sm font-bold text-[#BE123C] dark:text-rose-400 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{t('advisor.redFlagsHeading')}</span>
                  </h4>
                  <ul className="space-y-1.5 text-sm text-[var(--neu-ink)] list-disc ps-5">
                    {activeReport.redFlags.map((flag, idx) => (
                      <li key={idx}>{flag}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeReport.gpQuestions.length > 0 && (
                  <div className="neu-inset rounded-2xl p-4 sm:p-5 space-y-2.5">
                    <h4 className="text-sm font-bold text-[var(--neu-ink)]">
                      {t('advisor.gpQuestionsHeading')}
                    </h4>
                    <ul className="space-y-2 text-sm text-[var(--neu-ink-muted)] list-disc ps-5">
                      {activeReport.gpQuestions.map((q, idx) => (
                        <li key={idx}>{q}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {activeReport.lifestyleNotes.length > 0 && (
                  <div className="neu-inset rounded-2xl p-4 sm:p-5 space-y-2.5">
                    <h4 className="text-sm font-bold text-[var(--neu-ink)]">
                      {t('advisor.lifestyleHeading')}
                    </h4>
                    <ul className="space-y-2 text-sm text-[var(--neu-ink-muted)] list-disc ps-5">
                      {activeReport.lifestyleNotes.map((n, idx) => (
                        <li key={idx}>{n}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Follow-Up Q&A Thread */}
              <div className="pt-5 border-t border-[var(--neu-divider)] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-base font-bold flex items-center gap-2">
                    <MessageSquarePlus className="w-4 h-4 text-[#0D7377] dark:text-teal-400" />
                    <span>{t('advisor.followUpHeading')}</span>
                  </h4>
                  <span className="text-xs font-mono-num text-[var(--neu-ink-muted)]">
                    {t('advisor.followUpSaved')}
                  </span>
                </div>

                {activeReport.followUps && activeReport.followUps.length > 0 && (
                  <div className="space-y-3">
                    {activeReport.followUps.map((turn) => (
                      <div key={turn.id} className="neu-inset rounded-2xl p-4 space-y-2">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="text-sm font-bold text-[var(--neu-ink)]">Q: {turn.question}</p>
                          <span className="text-[11px] font-mono-num text-[var(--neu-ink-muted)] shrink-0">
                            {turn.provider} · {formatTime(turn.createdAt)}
                          </span>
                        </div>
                        <p className="text-sm text-[var(--neu-ink-muted)] whitespace-pre-line leading-relaxed">
                          {turn.answer}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Quick 1-Tap Follow-Up Prompts */}
                <div className="flex flex-wrap gap-2">
                  {pack.quickFollowUps.map((promptText) => (
                    <button
                      key={promptText}
                      type="button"
                      disabled={askingFollowUp || !isConnectionReady}
                      onClick={() => void handleSendFollowUp(promptText)}
                      className="neu-btn min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium text-[var(--neu-ink)] hover:text-[#0D7377] dark:hover:text-teal-300 cursor-pointer disabled:opacity-50"
                    >
                      {promptText}
                    </button>
                  ))}
                </div>

                {followUpError && (
                  <p role="alert" className="text-xs font-semibold text-[#BE123C] dark:text-rose-400">
                    {followUpError}
                  </p>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSendFollowUp(followUpInput);
                  }}
                  className="flex gap-2.5"
                >
                  <input
                    type="text"
                    value={followUpInput}
                    onChange={(e) => setFollowUpInput(e.target.value)}
                    placeholder={t('advisor.followUpPh')}
                    maxLength={500}
                    className="neu-inset flex-1 min-h-[46px] px-4 rounded-2xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
                  />
                  <button
                    type="submit"
                    disabled={askingFollowUp || !followUpInput.trim() || !isConnectionReady}
                    className="neu-cta min-h-[46px] px-5 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {askingFollowUp ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>{askingFollowUp ? t('advisor.asking') : t('advisor.askBtn')}</span>
                  </button>
                </form>
              </div>

              <p className="pt-3 border-t border-[var(--neu-divider)] text-xs text-[var(--neu-ink-muted)] leading-relaxed">
                <strong>{t('advisor.reportDisclaimerPrefix')}</strong> {activeReport.disclaimer} {t('advisor.reportDisclaimerTail')}
              </p>
            </article>
          ) : (
            <section className="neu-raised rounded-3xl p-8 text-center">
              <div className="neu-inset w-14 h-14 rounded-2xl mx-auto flex items-center justify-center text-[#0D7377] dark:text-teal-400">
                <Stethoscope className="w-7 h-7" />
              </div>
              <h3 className="mt-4 text-lg font-bold">{t('advisor.emptyTitle')}</h3>
              <p className="mt-2 text-sm text-[var(--neu-ink-muted)] max-w-lg mx-auto leading-relaxed">
                {t('advisor.emptyBody')}
              </p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};

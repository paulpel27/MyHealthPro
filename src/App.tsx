/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  HeartPulse,
  TrendingUp,
  Sparkles,
  Database,
  HelpCircle,
  FileDown,
  Globe,
  Pill,
  Syringe,
  BriefcaseMedical,
  Dumbbell,
} from 'lucide-react';
import type {
  AdvisorReport,
  AdvisorSettings,
  AppPreferences,
  CareVisitRecord,
  CheckInEntry,
  ContextCategory,
  DiagnosisRecord,
  ExerciseRecord,
  ExerciseTypeItem,
  LanguageCode,
  MeasurementParameter,
  MeasurementRecord,
  MedicationRecord,
  NavTab,
  PersonProfile,
  SymptomCategory,
  VaccinationRecord,
  VaccineCatalogItem,
} from './types/health';
import { I18nProvider } from './i18n/I18nContext';
import {
  LANGUAGE_OPTIONS,
  getParameterInfo,
  getReliefLabel,
  getSymptomLabel,
  getTriggerLabel,
  saveStoredLanguage,
  translate,
} from './i18n';
import {
  DEFAULT_RELIEFS,
  DEFAULT_SYMPTOMS,
  DEFAULT_TRIGGERS,
  generateSampleEntries,
  getTodayKey,
} from './data/catalog';
import { DEFAULT_PARAMETERS, generateSampleMeasurements } from './data/parameters';
import { DEFAULT_VACCINE_IDS, DEFAULT_VACCINES } from './data/vaccines';
import { DEFAULT_EXERCISE_TYPE_IDS, DEFAULT_EXERCISE_TYPES } from './data/careAndExercise';
import {
  DEFAULT_PREFERENCES,
  MAX_PERSONS,
  clearAllVaultData,
  createDefaultPerson,
  deleteAdvisorReport,
  deleteCareVisitRecord,
  deleteCheckInEntry,
  deleteDiagnosisRecord,
  deleteExerciseRecord,
  deleteMeasurementRecord,
  deleteMedicationRecord,
  deleteVaccinationRecord,
  deleteRecordsBatchByIds,
  isVaultLockEnabled,
  loadAllAdvisorReports,
  loadAllCareVisits,
  loadAllDiagnoses,
  loadAllEntries,
  loadAllExercises,
  loadAllMeasurements,
  loadAllMedications,
  loadAllVaccinations,
  loadPreferences,
  saveAdvisorReport,
  saveAdvisorReportsBatch,
  saveCareVisitRecord,
  saveCareVisitRecordsBatch,
  saveCheckInEntriesBatch,
  saveCheckInEntry,
  saveDiagnosisRecord,
  saveDiagnosisRecordsBatch,
  saveExerciseRecord,
  saveExerciseRecordsBatch,
  saveMeasurementRecord,
  saveMeasurementRecordsBatch,
  saveMedicationRecord,
  saveMedicationRecordsBatch,
  saveVaccinationRecord,
  saveVaccinationRecordsBatch,
  savePreferences,
} from './lib/cryptoDb';
import {
  computeDayOfWeekPatterns,
  computeLocalCorrelations,
  computeReliefEffectiveness,
  computeSymptomSummaries,
} from './lib/correlationEngine';
import { exportGPVisitPDF } from './lib/pdfExport';
import { WalkthroughModal } from './components/WalkthroughModal';
import { VaultLockScreen } from './components/VaultLockScreen';
import { ActivePersonBar, PersonProfileModal } from './components/PersonProfileModal';
import { CheckInView } from './components/CheckInView';
import { MeasurementsView } from './components/MeasurementsView';
import { DiagnosesView } from './components/DiagnosesView';
import { MedicationsView } from './components/MedicationsView';
import { VaccinationsView } from './components/VaccinationsView';
import { CareVisitsView } from './components/CareVisitsView';
import { ExerciseView } from './components/ExerciseView';
import { PatternsView } from './components/PatternsView';
import { AdvisorView } from './components/AdvisorView';
import { HistoryVaultView } from './components/HistoryVaultView';
import { HelpDisclaimerView } from './components/HelpDisclaimerView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';

const NAV_ITEMS: Array<{ id: NavTab; labelKey: string; icon: typeof Activity }> = [
  { id: 'checkin', labelKey: 'nav.checkin', icon: Activity },
  { id: 'vitals', labelKey: 'nav.vitals', icon: HeartPulse },
  { id: 'medications', labelKey: 'person.medsShort', icon: Pill },
  { id: 'vaccinations', labelKey: 'person.vacsShort', icon: Syringe },
  { id: 'care', labelKey: 'person.careShort', icon: BriefcaseMedical },
  { id: 'exercise', labelKey: 'person.exerciseShort', icon: Dumbbell },
  { id: 'patterns', labelKey: 'nav.patterns', icon: TrendingUp },
  { id: 'advisor', labelKey: 'nav.advisor', icon: Sparkles },
  { id: 'history', labelKey: 'nav.history', icon: Database },
  { id: 'help', labelKey: 'nav.help', icon: HelpCircle },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('checkin');
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => getTodayKey());
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [entries, setEntries] = useState<CheckInEntry[]>([]);
  const [measurements, setMeasurements] = useState<MeasurementRecord[]>([]);
  const [diagnoses, setDiagnoses] = useState<DiagnosisRecord[]>([]);
  const [medications, setMedications] = useState<MedicationRecord[]>([]);
  const [vaccinations, setVaccinations] = useState<VaccinationRecord[]>([]);
  const [careVisits, setCareVisits] = useState<CareVisitRecord[]>([]);
  const [exercises, setExercises] = useState<ExerciseRecord[]>([]);
  const [reports, setReports] = useState<AdvisorReport[]>([]);
  const [prefs, setPrefs] = useState<AppPreferences>(DEFAULT_PREFERENCES);
  const prefsRef = useRef<AppPreferences>(DEFAULT_PREFERENCES);
  const prefsWriteQueueRef = useRef<Promise<void>>(Promise.resolve());
  const userChangedLangRef = useRef(false);
  const [vaultReady, setVaultReady] = useState(false);
  const [showWalkthrough, setShowWalkthrough] = useState(false);
  const [showPersonManager, setShowPersonManager] = useState(false);
  const [prefillMedicationName, setPrefillMedicationName] = useState<string | null>(null);
  const [vaultLockEnabled, setVaultLockEnabled] = useState(false);
  const [isVaultLocked, setIsVaultLocked] = useState(false);

  const handleOpenMedications = (medicineName?: string) => {
    if (medicineName && medicineName.trim()) {
      setPrefillMedicationName(medicineName.trim());
    }
    setActiveTab('medications');
  };

  // Boot encrypted local IndexedDB vault and check optional PIN/passphrase lock
  useEffect(() => {
    let active = true;
    async function hydrate() {
      try {
        const [
          lockEnabled,
          loadedPrefs,
          loadedEntries,
          loadedMeasurements,
          loadedDiagnoses,
          loadedMedications,
          loadedVaccinations,
          loadedCareVisits,
          loadedExercises,
          loadedReports,
        ] = await Promise.all([
          isVaultLockEnabled(),
          loadPreferences(),
          loadAllEntries(),
          loadAllMeasurements(),
          loadAllDiagnoses(),
          loadAllMedications(),
          loadAllVaccinations(),
          loadAllCareVisits(),
          loadAllExercises(),
          loadAllAdvisorReports(),
        ]);
        if (!active) return;
        const mergedPrefs: AppPreferences = userChangedLangRef.current
          ? { ...loadedPrefs, language: prefsRef.current.language }
          : loadedPrefs;
        prefsRef.current = mergedPrefs;
        setVaultLockEnabled(lockEnabled);
        setIsVaultLocked(lockEnabled);
        setPrefs(mergedPrefs);
        setEntries(loadedEntries);
        setMeasurements(loadedMeasurements);
        setDiagnoses(loadedDiagnoses);
        setMedications(loadedMedications);
        setVaccinations(loadedVaccinations);
        setCareVisits(loadedCareVisits);
        setExercises(loadedExercises);
        setReports(loadedReports);
        setShowWalkthrough(!mergedPrefs.hasCompletedWalkthrough);
        if (userChangedLangRef.current && mergedPrefs.language !== loadedPrefs.language) {
          prefsWriteQueueRef.current = prefsWriteQueueRef.current
            .catch(() => undefined)
            .then(() => savePreferences(mergedPrefs));
        }
      } catch {
        if (!active) return;
        setShowWalkthrough(true);
      } finally {
        if (active) setVaultReady(true);
      }
    }
    void hydrate();
    return () => {
      active = false;
    };
  }, []);

  // Sync dark theme class & theme-color meta
  useEffect(() => {
    const root = document.documentElement;
    if (prefs.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', prefs.darkMode ? '#1B222C' : '#E6ECF3');
    }
  }, [prefs.darkMode]);

  const language: LanguageCode = prefs.language || 'en';
  const t = (key: string, vars?: Record<string, string | number>) => translate(language, key, vars);

  const hiddenSet = useMemo(() => new Set(prefs.hiddenCatalogIds ?? []), [prefs.hiddenCatalogIds]);
  const overrides = prefs.editedCatalogItems ?? {};

  const applyOverrides = (
    kind: 'symptom' | 'trigger' | 'relief',
    defaults: typeof DEFAULT_SYMPTOMS,
    customs: typeof DEFAULT_SYMPTOMS
  ) => {
    const localizedDefaults = defaults.map((item) => ({
      ...item,
      label:
        kind === 'symptom'
          ? getSymptomLabel(language, item.id, item.label)
          : kind === 'trigger'
            ? getTriggerLabel(language, item.id, item.label)
            : getReliefLabel(language, item.id, item.label),
    }));
    const combined = [...localizedDefaults, ...customs].filter((item) => !hiddenSet.has(item.id));
    return combined.map((item) => {
      const ov = overrides[item.id];
      if (!ov) return item;
      return {
        ...item,
        label: ov.label || item.label,
        category: ov.category ?? item.category,
      };
    });
  };

  const symptomCatalog = useMemo(
    () => applyOverrides('symptom', DEFAULT_SYMPTOMS, prefs.customSymptoms),
    [language, prefs.customSymptoms, prefs.hiddenCatalogIds, prefs.editedCatalogItems]
  );

  const triggerCatalog = useMemo(
    () => applyOverrides('trigger', DEFAULT_TRIGGERS, prefs.customTriggers),
    [language, prefs.customTriggers, prefs.hiddenCatalogIds, prefs.editedCatalogItems]
  );

  const reliefCatalog = useMemo(
    () => applyOverrides('relief', DEFAULT_RELIEFS, prefs.customReliefs ?? []),
    [language, prefs.customReliefs, prefs.hiddenCatalogIds, prefs.editedCatalogItems]
  );

  const persons = useMemo(
    () => (prefs.persons && prefs.persons.length > 0 ? prefs.persons : [createDefaultPerson()]),
    [prefs.persons]
  );

  const activePerson = useMemo(
    () => persons.find((p) => p.id === prefs.activePersonId) ?? persons[0],
    [persons, prefs.activePersonId]
  );

  const fallbackPersonId = persons[0].id;

  const parametersCatalog = useMemo(() => {
    const hiddenParams = new Set(prefs.hiddenParameterIds ?? []);
    const localizedDefaults = DEFAULT_PARAMETERS.map((p) => {
      const info = getParameterInfo(language, p.id, p);
      return {
        ...p,
        label: info.label,
        normalRangeText: info.normalRangeText,
        primaryLabel: info.primaryLabel ?? p.primaryLabel,
        secondaryLabel: info.secondaryLabel ?? p.secondaryLabel,
      };
    });
    const personCustomParams = (prefs.customParameters ?? []).filter(
      (p) => !p.personId || p.personId === activePerson.id
    );
    return [...localizedDefaults, ...personCustomParams].filter(
      (p) => !hiddenParams.has(p.id)
    );
  }, [language, prefs.customParameters, prefs.hiddenParameterIds, activePerson.id]);

  const hiddenCatalogCount = (prefs.hiddenCatalogIds ?? []).length;

  const vaccineCatalog = useMemo<VaccineCatalogItem[]>(() => {
    const hiddenVacs = new Set(prefs.hiddenVaccineIds ?? []);
    const vacOverrides = prefs.vaccineOverrides ?? {};
    const localizedDefaults = DEFAULT_VACCINES.map((v) => {
      const ov = vacOverrides[v.id];
      const defNameKey = `vac.def.${v.id}`;
      const defDescKey = `vac.defDesc.${v.id}`;
      const localizedName = translate(language, defNameKey);
      const localizedDesc = translate(language, defDescKey);
      return {
        ...v,
        name: ov?.name?.trim() || (localizedName !== defNameKey ? localizedName : v.name),
        description:
          ov?.description !== undefined
            ? ov.description
            : localizedDesc !== defDescKey
              ? localizedDesc
              : v.description,
      };
    });
    const customs = (prefs.customVaccines ?? []).map((v) => {
      const ov = vacOverrides[v.id];
      return ov
        ? { ...v, name: ov.name?.trim() || v.name, description: ov.description ?? v.description }
        : v;
    });
    return [...localizedDefaults, ...customs].filter((v) => !hiddenVacs.has(v.id));
  }, [language, prefs.customVaccines, prefs.vaccineOverrides, prefs.hiddenVaccineIds]);

  const hiddenVaccinesCount = (prefs.hiddenVaccineIds ?? []).length;

  const allVaccinationsCountByVaccine = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const v of vaccinations) {
      counts[v.vaccineId] = (counts[v.vaccineId] ?? 0) + 1;
    }
    return counts;
  }, [vaccinations]);

  const exerciseTypesCatalog = useMemo<ExerciseTypeItem[]>(() => {
    const hiddenTypes = new Set(prefs.hiddenExerciseTypeIds ?? []);
    const typeOverrides = prefs.exerciseTypeOverrides ?? {};
    const localizedDefaults = DEFAULT_EXERCISE_TYPES.map((et) => {
      const ov = typeOverrides[et.id];
      const defNameKey = `ex.def.${et.id}`;
      const defDescKey = `ex.defDesc.${et.id}`;
      const localizedName = translate(language, defNameKey);
      const localizedDesc = translate(language, defDescKey);
      return {
        ...et,
        name: ov?.name?.trim() || (localizedName !== defNameKey ? localizedName : et.name),
        description:
          ov?.description !== undefined
            ? ov.description
            : localizedDesc !== defDescKey
              ? localizedDesc
              : et.description,
      };
    });
    const customs = (prefs.customExerciseTypes ?? []).map((et) => {
      const ov = typeOverrides[et.id];
      return ov
        ? { ...et, name: ov.name?.trim() || et.name, description: ov.description ?? et.description }
        : et;
    });
    return [...localizedDefaults, ...customs].filter((et) => !hiddenTypes.has(et.id));
  }, [language, prefs.customExerciseTypes, prefs.exerciseTypeOverrides, prefs.hiddenExerciseTypeIds]);

  const hiddenExerciseTypesCount = (prefs.hiddenExerciseTypeIds ?? []).length;

  const allExercisesCountByType = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const ex of exercises) {
      counts[ex.exerciseTypeId] = (counts[ex.exerciseTypeId] ?? 0) + 1;
    }
    return counts;
  }, [exercises]);

  const updatePrefs = (updater: (prev: AppPreferences) => AppPreferences): Promise<void> => {
    const next = updater(prefsRef.current);
    prefsRef.current = next;
    setPrefs(next);
    const queued = prefsWriteQueueRef.current
      .catch(() => undefined)
      .then(() => savePreferences(next));
    prefsWriteQueueRef.current = queued;
    return queued;
  };

  const handleChangeLanguage = (nextLang: LanguageCode) => {
    userChangedLangRef.current = true;
    saveStoredLanguage(nextLang);
    if (vaultReady) {
      void updatePrefs((prev) => ({ ...prev, language: nextLang }));
    } else {
      const next = { ...prefsRef.current, language: nextLang };
      prefsRef.current = next;
      setPrefs(next);
    }
  };

  const handleCompleteWalkthrough = async (loadDemoData: boolean) => {
    setShowWalkthrough(false);
    await updatePrefs((prev) => ({ ...prev, hasCompletedWalkthrough: true }));
    if (loadDemoData) {
      await handleLoadSampleData();
      setActiveTab('patterns');
    }
  };

  const handleSkipWalkthrough = async () => {
    setShowWalkthrough(false);
    await updatePrefs((prev) => ({ ...prev, hasCompletedWalkthrough: true }));
  };

  const personEntries = useMemo(
    () => entries.filter((e) => (e.personId ?? fallbackPersonId) === activePerson.id),
    [entries, activePerson.id, fallbackPersonId]
  );

  const personMeasurements = useMemo(
    () => measurements.filter((m) => (m.personId ?? fallbackPersonId) === activePerson.id),
    [measurements, activePerson.id, fallbackPersonId]
  );

  const personDiagnoses = useMemo(
    () => diagnoses.filter((d) => (d.personId ?? fallbackPersonId) === activePerson.id),
    [diagnoses, activePerson.id, fallbackPersonId]
  );

  const personMedications = useMemo(
    () => medications.filter((m) => (m.personId ?? fallbackPersonId) === activePerson.id),
    [medications, activePerson.id, fallbackPersonId]
  );

  const personVaccinations = useMemo(
    () => vaccinations.filter((v) => (v.personId ?? fallbackPersonId) === activePerson.id),
    [vaccinations, activePerson.id, fallbackPersonId]
  );

  const personCareVisits = useMemo(
    () => careVisits.filter((c) => (c.personId ?? fallbackPersonId) === activePerson.id),
    [careVisits, activePerson.id, fallbackPersonId]
  );

  const personExercises = useMemo(
    () => exercises.filter((ex) => (ex.personId ?? fallbackPersonId) === activePerson.id),
    [exercises, activePerson.id, fallbackPersonId]
  );

  const personReports = useMemo(
    () => reports.filter((r) => (r.personId ?? fallbackPersonId) === activePerson.id),
    [reports, activePerson.id, fallbackPersonId]
  );

  const getPersonRecordCounts = (personId: string) => ({
    entries: entries.filter((e) => (e.personId ?? fallbackPersonId) === personId).length,
    measurements: measurements.filter((m) => (m.personId ?? fallbackPersonId) === personId).length,
    diagnoses: diagnoses.filter((d) => (d.personId ?? fallbackPersonId) === personId).length,
    medications: medications.filter((m) => (m.personId ?? fallbackPersonId) === personId).length,
    vaccinations: vaccinations.filter((v) => (v.personId ?? fallbackPersonId) === personId).length,
    careVisits: careVisits.filter((c) => (c.personId ?? fallbackPersonId) === personId).length,
    exercises: exercises.filter((ex) => (ex.personId ?? fallbackPersonId) === personId).length,
    reports: reports.filter((r) => (r.personId ?? fallbackPersonId) === personId).length,
  });

  const handleSelectPerson = (personId: string) => {
    if (!persons.some((p) => p.id === personId)) return;
    setEditingEntryId(null);
    void updatePrefs((prev) => ({ ...prev, activePersonId: personId }));
  };

  const handleSavePerson = async (person: PersonProfile) => {
    const currentPersons =
      prefsRef.current.persons && prefsRef.current.persons.length > 0
        ? prefsRef.current.persons
        : [createDefaultPerson()];
    const exists = currentPersons.some((p) => p.id === person.id);
    if (!exists && currentPersons.length >= MAX_PERSONS) {
      throw new Error(t('person.errMaxLimit', { max: MAX_PERSONS }));
    }
    setEditingEntryId(null);
    await updatePrefs((prev) => {
      const list = prev.persons && prev.persons.length > 0 ? prev.persons : [createDefaultPerson()];
      const nextPersons = list.some((p) => p.id === person.id)
        ? list.map((p) => (p.id === person.id ? person : p))
        : [...list, person].slice(0, MAX_PERSONS);
      return {
        ...prev,
        persons: nextPersons,
        activePersonId: person.id,
      };
    });
  };

  const handleDeletePerson = async (personId: string) => {
    if (persons.length <= 1) {
      throw new Error(t('person.errMinOne'));
    }
    const entryIds = entries
      .filter((e) => (e.personId ?? fallbackPersonId) === personId)
      .map((e) => e.id);
    const measurementIds = measurements
      .filter((m) => (m.personId ?? fallbackPersonId) === personId)
      .map((m) => m.id);
    const diagnosisIds = diagnoses
      .filter((d) => (d.personId ?? fallbackPersonId) === personId)
      .map((d) => d.id);
    const medicationIds = medications
      .filter((m) => (m.personId ?? fallbackPersonId) === personId)
      .map((m) => m.id);
    const vaccinationIds = vaccinations
      .filter((v) => (v.personId ?? fallbackPersonId) === personId)
      .map((v) => v.id);
    const careVisitIds = careVisits
      .filter((c) => (c.personId ?? fallbackPersonId) === personId)
      .map((c) => c.id);
    const exerciseIds = exercises
      .filter((ex) => (ex.personId ?? fallbackPersonId) === personId)
      .map((ex) => ex.id);
    const reportIds = reports
      .filter((r) => (r.personId ?? fallbackPersonId) === personId)
      .map((r) => r.id);

    await deleteRecordsBatchByIds({
      entryIds,
      measurementIds,
      diagnosisIds,
      medicationIds,
      vaccinationIds,
      careVisitIds,
      exerciseIds,
      reportIds,
    });

    const entryIdSet = new Set(entryIds);
    const measIdSet = new Set(measurementIds);
    const diagIdSet = new Set(diagnosisIds);
    const medIdSet = new Set(medicationIds);
    const vacIdSet = new Set(vaccinationIds);
    const careIdSet = new Set(careVisitIds);
    const exIdSet = new Set(exerciseIds);
    const repIdSet = new Set(reportIds);

    setEntries((prev) => prev.filter((e) => !entryIdSet.has(e.id)));
    setMeasurements((prev) => prev.filter((m) => !measIdSet.has(m.id)));
    setDiagnoses((prev) => prev.filter((d) => !diagIdSet.has(d.id)));
    setMedications((prev) => prev.filter((m) => !medIdSet.has(m.id)));
    setVaccinations((prev) => prev.filter((v) => !vacIdSet.has(v.id)));
    setCareVisits((prev) => prev.filter((c) => !careIdSet.has(c.id)));
    setExercises((prev) => prev.filter((ex) => !exIdSet.has(ex.id)));
    setReports((prev) => prev.filter((r) => !repIdSet.has(r.id)));

    setEditingEntryId(null);
    await updatePrefs((prev) => {
      const list = prev.persons && prev.persons.length > 0 ? prev.persons : [createDefaultPerson()];
      const nextPersons = list.filter((p) => p.id !== personId);
      const safePersons = nextPersons.length > 0 ? nextPersons : [createDefaultPerson()];
      const nextActiveId =
        prev.activePersonId === personId ? safePersons[0].id : prev.activePersonId;
      return {
        ...prev,
        persons: safePersons,
        activePersonId: nextActiveId,
        customParameters: (prev.customParameters ?? []).filter((p) => p.personId !== personId),
      };
    });
  };

  const handleImportPersons = async (imported: PersonProfile[]) => {
    await updatePrefs((prev) => {
      const existing = prev.persons && prev.persons.length > 0 ? prev.persons : [createDefaultPerson()];
      const mergedMap = new Map<string, PersonProfile>();
      for (const p of existing) mergedMap.set(p.id, p);
      for (const p of imported) {
        if (mergedMap.size < MAX_PERSONS || mergedMap.has(p.id)) {
          mergedMap.set(p.id, p);
        }
      }
      return {
        ...prev,
        persons: Array.from(mergedMap.values()).slice(0, MAX_PERSONS),
      };
    });
  };

  const handleSaveEntry = async (entry: CheckInEntry) => {
    const linked: CheckInEntry = {
      ...entry,
      personId: entry.personId ?? activePerson.id,
    };
    await saveCheckInEntry(linked);
    setEntries((prev) => {
      const next = prev.filter((e) => e.id !== linked.id);
      return [linked, ...next].sort((a, b) => {
        const dateDiff = b.dateKey.localeCompare(a.dateKey);
        if (dateDiff !== 0) return dateDiff;
        return (b.timestamp ?? 0) - (a.timestamp ?? 0);
      });
    });
  };

  const handleDeleteEntry = async (id: string) => {
    await deleteCheckInEntry(id);
    setEntries((prev) => prev.filter((e) => e.id !== id));
    setEditingEntryId((cur) => (cur === id ? null : cur));
  };

  const handleLoadSampleData = async () => {
    const sample = generateSampleEntries().map((e) => ({
      ...e,
      id: `${activePerson.id}_${e.id}`,
      personId: activePerson.id,
    }));
    await saveCheckInEntriesBatch(sample);
    const reloaded = await loadAllEntries();
    setEntries(reloaded);
  };

  const handleImportEntries = async (imported: CheckInEntry[]) => {
    await saveCheckInEntriesBatch(imported);
    const reloaded = await loadAllEntries();
    setEntries(reloaded);
  };

  const handleSaveMeasurement = async (record: MeasurementRecord) => {
    const linked: MeasurementRecord = {
      ...record,
      personId: record.personId ?? activePerson.id,
    };
    await saveMeasurementRecord(linked);
    setMeasurements((prev) =>
      [linked, ...prev.filter((m) => m.id !== linked.id)].sort((a, b) => b.timestamp - a.timestamp)
    );
  };

  const handleDeleteMeasurement = async (id: string) => {
    await deleteMeasurementRecord(id);
    setMeasurements((prev) => prev.filter((m) => m.id !== id));
  };

  const handleImportMeasurements = async (imported: MeasurementRecord[]) => {
    await saveMeasurementRecordsBatch(imported);
    const reloaded = await loadAllMeasurements();
    setMeasurements(reloaded);
  };

  const handleLoadSampleMeasurements = async () => {
    const sample = generateSampleMeasurements().map((m) => ({
      ...m,
      id: `${activePerson.id}_${m.id}`,
      personId: activePerson.id,
    }));
    await saveMeasurementRecordsBatch(sample);
    const reloaded = await loadAllMeasurements();
    setMeasurements(reloaded);
  };

  const handleAddCustomParameter = async (param: MeasurementParameter) => {
    const linked: MeasurementParameter = {
      ...param,
      personId: param.personId ?? activePerson.id,
      isCustom: true,
    };
    await updatePrefs((prev) => {
      const existing = prev.customParameters ?? [];
      const exists = existing.some((p) => p.id === linked.id);
      return {
        ...prev,
        customParameters: exists
          ? existing.map((p) => (p.id === linked.id ? linked : p))
          : [...existing, linked],
      };
    });
  };

  const handleUpdateCustomParameter = async (param: MeasurementParameter) => {
    const linked: MeasurementParameter = {
      ...param,
      personId: param.personId ?? activePerson.id,
      isCustom: true,
    };
    await updatePrefs((prev) => ({
      ...prev,
      customParameters: (prev.customParameters ?? []).map((p) =>
        p.id === linked.id ? linked : p
      ),
    }));
    const affected = measurements.filter(
      (m) => m.parameterId === linked.id && m.parameterLabel !== linked.label
    );
    if (affected.length > 0) {
      const updated = affected.map((m) => ({ ...m, parameterLabel: linked.label }));
      await saveMeasurementRecordsBatch(updated);
      const updatedMap = new Map(updated.map((m) => [m.id, m]));
      setMeasurements((prev) => prev.map((m) => updatedMap.get(m.id) ?? m));
    }
  };

  const handleDeleteCustomParameter = async (id: string) => {
    await updatePrefs((prev) => ({
      ...prev,
      customParameters: (prev.customParameters ?? []).filter((p) => p.id !== id),
    }));
  };

  const handleImportCustomParameters = async (imported: MeasurementParameter[]) => {
    await updatePrefs((prev) => {
      const mergedMap = new Map<string, MeasurementParameter>();
      for (const p of prev.customParameters ?? []) mergedMap.set(p.id, p);
      for (const p of imported) mergedMap.set(p.id, { ...p, isCustom: true });
      return {
        ...prev,
        customParameters: Array.from(mergedMap.values()),
      };
    });
  };

  const handleSaveDiagnosis = async (diagnosis: DiagnosisRecord) => {
    const linked: DiagnosisRecord = {
      ...diagnosis,
      personId: diagnosis.personId ?? activePerson.id,
    };
    await saveDiagnosisRecord(linked);
    setDiagnoses((prev) =>
      [linked, ...prev.filter((d) => d.id !== linked.id)].sort((a, b) => {
        const dateDiff = (b.diagnosedDate || '').localeCompare(a.diagnosedDate || '');
        if (dateDiff !== 0) return dateDiff;
        return (b.updatedAt ?? 0) - (a.updatedAt ?? 0);
      })
    );
  };

  const handleDeleteDiagnosis = async (id: string) => {
    await deleteDiagnosisRecord(id);
    setDiagnoses((prev) => prev.filter((d) => d.id !== id));
  };

  const handleImportDiagnoses = async (imported: DiagnosisRecord[]) => {
    await saveDiagnosisRecordsBatch(imported);
    const reloaded = await loadAllDiagnoses();
    setDiagnoses(reloaded);
  };

  const handleSaveMedication = async (med: MedicationRecord) => {
    const linked: MedicationRecord = {
      ...med,
      personId: med.personId ?? activePerson.id,
    };
    await saveMedicationRecord(linked);
    setMedications((prev) =>
      [linked, ...prev.filter((m) => m.id !== linked.id)].sort((a, b) => {
        const dateDiff = (b.startDate || '').localeCompare(a.startDate || '');
        if (dateDiff !== 0) return dateDiff;
        return (b.updatedAt ?? 0) - (a.updatedAt ?? 0);
      })
    );
  };

  const handleDeleteMedication = async (id: string) => {
    await deleteMedicationRecord(id);
    setMedications((prev) => prev.filter((m) => m.id !== id));
  };

  const handleImportMedications = async (imported: MedicationRecord[]) => {
    await saveMedicationRecordsBatch(imported);
    const reloaded = await loadAllMedications();
    setMedications(reloaded);
  };

  const handleSaveVaccination = async (rec: VaccinationRecord) => {
    const linked: VaccinationRecord = {
      ...rec,
      personId: rec.personId ?? activePerson.id,
    };
    await saveVaccinationRecord(linked);
    setVaccinations((prev) =>
      [linked, ...prev.filter((v) => v.id !== linked.id)].sort((a, b) => {
        const tsDiff = (b.timestamp ?? 0) - (a.timestamp ?? 0);
        if (tsDiff !== 0) return tsDiff;
        return (b.dateKey || '').localeCompare(a.dateKey || '');
      })
    );
  };

  const handleDeleteVaccination = async (id: string) => {
    await deleteVaccinationRecord(id);
    setVaccinations((prev) => prev.filter((v) => v.id !== id));
  };

  const handleImportVaccinations = async (imported: VaccinationRecord[]) => {
    await saveVaccinationRecordsBatch(imported);
    const reloaded = await loadAllVaccinations();
    setVaccinations(reloaded);
  };

  const handleAddVaccine = async (name: string, description?: string): Promise<VaccineCatalogItem | null> => {
    const cleaned = name.trim();
    if (!cleaned) return null;
    const slug = cleaned.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'vaccine';
    const created: VaccineCatalogItem = {
      id: `vac_custom_${slug}_${Date.now().toString(36)}`,
      name: cleaned.slice(0, 80),
      description: description?.trim() ? description.trim().slice(0, 160) : undefined,
      isCustom: true,
    };
    await updatePrefs((prev) => ({
      ...prev,
      customVaccines: [...(prev.customVaccines ?? []), created],
    }));
    return created;
  };

  const handleUpdateVaccine = async (id: string, name: string, description?: string) => {
    const cleanedName = name.trim().slice(0, 80);
    const cleanedDesc = description?.trim() ? description.trim().slice(0, 160) : '';
    if (!cleanedName) return;
    await updatePrefs((prev) => {
      const nextCustoms = (prev.customVaccines ?? []).map((v) =>
        v.id === id ? { ...v, name: cleanedName, description: cleanedDesc || undefined } : v
      );
      const nextOverrides = {
        ...(prev.vaccineOverrides ?? {}),
        [id]: { name: cleanedName, description: cleanedDesc },
      };
      return {
        ...prev,
        customVaccines: nextCustoms,
        vaccineOverrides: nextOverrides,
      };
    });
    const affected = vaccinations.filter((v) => v.vaccineId === id && v.vaccineName !== cleanedName);
    if (affected.length > 0) {
      const updated = affected.map((v) => ({ ...v, vaccineName: cleanedName }));
      await saveVaccinationRecordsBatch(updated);
      const updatedMap = new Map(updated.map((v) => [v.id, v]));
      setVaccinations((prev) => prev.map((v) => updatedMap.get(v.id) ?? v));
    }
  };

  const handleDeleteVaccine = async (id: string) => {
    await updatePrefs((prev) => {
      const isDefault = DEFAULT_VACCINE_IDS.has(id);
      const nextCustoms = (prev.customVaccines ?? []).filter((v) => v.id !== id);
      const nextHidden = isDefault
        ? Array.from(new Set([...(prev.hiddenVaccineIds ?? []), id]))
        : prev.hiddenVaccineIds ?? [];
      return {
        ...prev,
        customVaccines: nextCustoms,
        hiddenVaccineIds: nextHidden,
      };
    });
  };

  const handleRestoreDefaultVaccines = async () => {
    await updatePrefs((prev) => ({
      ...prev,
      hiddenVaccineIds: [],
    }));
  };

  const handleImportCustomVaccines = async (imported: VaccineCatalogItem[]) => {
    await updatePrefs((prev) => {
      const merged = new Map<string, VaccineCatalogItem>();
      for (const v of prev.customVaccines ?? []) merged.set(v.id, v);
      for (const v of imported) merged.set(v.id, { ...v, isCustom: true });
      return {
        ...prev,
        customVaccines: Array.from(merged.values()),
      };
    });
  };

  // Dental Care & Physiotherapy CRUD handlers
  const handleSaveCareVisit = async (rec: CareVisitRecord) => {
    const linked: CareVisitRecord = {
      ...rec,
      personId: rec.personId ?? activePerson.id,
    };
    await saveCareVisitRecord(linked);
    setCareVisits((prev) =>
      [linked, ...prev.filter((c) => c.id !== linked.id)].sort((a, b) => {
        const tsDiff = (b.timestamp ?? 0) - (a.timestamp ?? 0);
        if (tsDiff !== 0) return tsDiff;
        return (b.dateKey || '').localeCompare(a.dateKey || '');
      })
    );
  };

  const handleDeleteCareVisit = async (id: string) => {
    await deleteCareVisitRecord(id);
    setCareVisits((prev) => prev.filter((c) => c.id !== id));
  };

  const handleImportCareVisits = async (imported: CareVisitRecord[]) => {
    await saveCareVisitRecordsBatch(imported);
    const reloaded = await loadAllCareVisits();
    setCareVisits(reloaded);
  };

  // Daily Exercise & Exercise Types CRUD handlers
  const handleSaveExercise = async (rec: ExerciseRecord) => {
    const linked: ExerciseRecord = {
      ...rec,
      personId: rec.personId ?? activePerson.id,
    };
    await saveExerciseRecord(linked);
    setExercises((prev) =>
      [linked, ...prev.filter((ex) => ex.id !== linked.id)].sort((a, b) => {
        const tsDiff = (b.timestamp ?? 0) - (a.timestamp ?? 0);
        if (tsDiff !== 0) return tsDiff;
        return (b.dateKey || '').localeCompare(a.dateKey || '');
      })
    );
  };

  const handleDeleteExercise = async (id: string) => {
    await deleteExerciseRecord(id);
    setExercises((prev) => prev.filter((ex) => ex.id !== id));
  };

  const handleImportExercises = async (imported: ExerciseRecord[]) => {
    await saveExerciseRecordsBatch(imported);
    const reloaded = await loadAllExercises();
    setExercises(reloaded);
  };

  const handleAddExerciseType = async (
    name: string,
    description?: string
  ): Promise<ExerciseTypeItem | null> => {
    const cleaned = name.trim();
    if (!cleaned) return null;
    const slug = cleaned.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'exercise';
    const created: ExerciseTypeItem = {
      id: `ex_custom_${slug}_${Date.now().toString(36)}`,
      name: cleaned.slice(0, 80),
      description: description?.trim() ? description.trim().slice(0, 160) : undefined,
      isCustom: true,
    };
    await updatePrefs((prev) => ({
      ...prev,
      customExerciseTypes: [...(prev.customExerciseTypes ?? []), created],
    }));
    return created;
  };

  const handleUpdateExerciseType = async (id: string, name: string, description?: string) => {
    const cleanedName = name.trim().slice(0, 80);
    const cleanedDesc = description?.trim() ? description.trim().slice(0, 160) : '';
    if (!cleanedName) return;
    await updatePrefs((prev) => {
      const nextCustoms = (prev.customExerciseTypes ?? []).map((et) =>
        et.id === id ? { ...et, name: cleanedName, description: cleanedDesc || undefined } : et
      );
      const nextOverrides = {
        ...(prev.exerciseTypeOverrides ?? {}),
        [id]: { name: cleanedName, description: cleanedDesc },
      };
      return {
        ...prev,
        customExerciseTypes: nextCustoms,
        exerciseTypeOverrides: nextOverrides,
      };
    });
    const affected = exercises.filter(
      (ex) => ex.exerciseTypeId === id && ex.exerciseTypeName !== cleanedName
    );
    if (affected.length > 0) {
      const updated = affected.map((ex) => ({ ...ex, exerciseTypeName: cleanedName }));
      await saveExerciseRecordsBatch(updated);
      const updatedMap = new Map(updated.map((ex) => [ex.id, ex]));
      setExercises((prev) => prev.map((ex) => updatedMap.get(ex.id) ?? ex));
    }
  };

  const handleDeleteExerciseType = async (id: string) => {
    await updatePrefs((prev) => {
      const isDefault = DEFAULT_EXERCISE_TYPE_IDS.has(id);
      const nextCustoms = (prev.customExerciseTypes ?? []).filter((et) => et.id !== id);
      const nextHidden = isDefault
        ? Array.from(new Set([...(prev.hiddenExerciseTypeIds ?? []), id]))
        : prev.hiddenExerciseTypeIds ?? [];
      return {
        ...prev,
        customExerciseTypes: nextCustoms,
        hiddenExerciseTypeIds: nextHidden,
      };
    });
  };

  const handleRestoreDefaultExerciseTypes = async () => {
    await updatePrefs((prev) => ({
      ...prev,
      hiddenExerciseTypeIds: [],
    }));
  };

  const handleImportCustomExerciseTypes = async (imported: ExerciseTypeItem[]) => {
    await updatePrefs((prev) => {
      const merged = new Map<string, ExerciseTypeItem>();
      for (const et of prev.customExerciseTypes ?? []) merged.set(et.id, et);
      for (const et of imported) merged.set(et.id, { ...et, isCustom: true });
      return {
        ...prev,
        customExerciseTypes: Array.from(merged.values()),
      };
    });
  };

  const handleClearAllData = async () => {
    await clearAllVaultData();
    setEntries([]);
    setMeasurements([]);
    setDiagnoses([]);
    setMedications([]);
    setVaccinations([]);
    setCareVisits([]);
    setExercises([]);
    setReports([]);
    setEditingEntryId(null);
  };

  const handleAddCustomSymptom = async (label: string, category: SymptomCategory) => {
    const existingByLabel = symptomCatalog.find(
      (s) => s.label.toLowerCase() === label.toLowerCase()
    );
    if (existingByLabel) return existingByLabel;
    const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'item';
    const id = `custom_sym_${slug}_${Date.now().toString(36)}`;
    const created = { id, label, category, isCustom: true };
    await updatePrefs((prev) => ({
      ...prev,
      customSymptoms: [...prev.customSymptoms, created],
    }));
    return created;
  };

  const handleAddCustomTrigger = async (label: string, category: ContextCategory) => {
    const existingByLabel = triggerCatalog.find(
      (t) => t.label.toLowerCase() === label.toLowerCase()
    );
    if (existingByLabel) return existingByLabel;
    const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'item';
    const id = `custom_trig_${slug}_${Date.now().toString(36)}`;
    const created = { id, label, category, isCustom: true };
    await updatePrefs((prev) => ({
      ...prev,
      customTriggers: [...prev.customTriggers, created],
    }));
    return created;
  };

  const handleAddCustomRelief = async (label: string) => {
    const existingByLabel = reliefCatalog.find(
      (r) => r.label.toLowerCase() === label.toLowerCase()
    );
    if (existingByLabel) return existingByLabel;
    const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'item';
    const id = `custom_rel_${slug}_${Date.now().toString(36)}`;
    const created = { id, label, category: 'Relief' as const, isCustom: true };
    await updatePrefs((prev) => ({
      ...prev,
      customReliefs: [...(prev.customReliefs ?? []), created],
    }));
    return created;
  };

  const handleEditCatalogItem = async (
    kind: 'symptom' | 'trigger' | 'relief',
    id: string,
    newLabel: string,
    newCategory?: SymptomCategory | ContextCategory | 'Relief'
  ) => {
    await updatePrefs((prev) => {
      const nextCustomSymptoms =
        kind === 'symptom'
          ? prev.customSymptoms.map((s) =>
              s.id === id ? { ...s, label: newLabel, category: newCategory ?? s.category } : s
            )
          : prev.customSymptoms;

      const nextCustomTriggers =
        kind === 'trigger'
          ? prev.customTriggers.map((t) =>
              t.id === id ? { ...t, label: newLabel, category: newCategory ?? t.category } : t
            )
          : prev.customTriggers;

      const nextCustomReliefs =
        kind === 'relief'
          ? (prev.customReliefs ?? []).map((r) => (r.id === id ? { ...r, label: newLabel } : r))
          : prev.customReliefs ?? [];

      const nextOverrides = {
        ...(prev.editedCatalogItems ?? {}),
        [id]: { label: newLabel, category: newCategory },
      };

      return {
        ...prev,
        customSymptoms: nextCustomSymptoms,
        customTriggers: nextCustomTriggers,
        customReliefs: nextCustomReliefs,
        editedCatalogItems: nextOverrides,
      };
    });
  };

  const handleDeleteCatalogItem = async (kind: 'symptom' | 'trigger' | 'relief', id: string) => {
    await updatePrefs((prev) => {
      const isCustom =
        (kind === 'symptom' && prev.customSymptoms.some((s) => s.id === id)) ||
        (kind === 'trigger' && prev.customTriggers.some((t) => t.id === id)) ||
        (kind === 'relief' && (prev.customReliefs ?? []).some((r) => r.id === id));

      const nextCustomSymptoms =
        kind === 'symptom' ? prev.customSymptoms.filter((s) => s.id !== id) : prev.customSymptoms;
      const nextCustomTriggers =
        kind === 'trigger' ? prev.customTriggers.filter((t) => t.id !== id) : prev.customTriggers;
      const nextCustomReliefs =
        kind === 'relief'
          ? (prev.customReliefs ?? []).filter((r) => r.id !== id)
          : prev.customReliefs ?? [];

      const nextHidden = isCustom
        ? prev.hiddenCatalogIds ?? []
        : Array.from(new Set([...(prev.hiddenCatalogIds ?? []), id]));

      return {
        ...prev,
        customSymptoms: nextCustomSymptoms,
        customTriggers: nextCustomTriggers,
        customReliefs: nextCustomReliefs,
        hiddenCatalogIds: nextHidden,
      };
    });
  };

  const handleRestoreDefaultCatalog = async () => {
    await updatePrefs((prev) => ({
      ...prev,
      hiddenCatalogIds: [],
    }));
  };

  const handleUpdateAdvisorSettings = async (advisor: AdvisorSettings) => {
    await updatePrefs((prev) => ({ ...prev, advisor }));
  };

  const handleSaveReport = async (report: AdvisorReport) => {
    const linked: AdvisorReport = {
      ...report,
      personId: report.personId ?? activePerson.id,
    };
    await saveAdvisorReport(linked);
    setReports((prev) => [linked, ...prev]);
  };

  const handleUpdateReport = async (report: AdvisorReport) => {
    const linked: AdvisorReport = {
      ...report,
      personId: report.personId ?? activePerson.id,
    };
    await saveAdvisorReport(linked);
    setReports((prev) => prev.map((r) => (r.id === linked.id ? linked : r)));
  };

  const handleDeleteReport = async (id: string) => {
    await deleteAdvisorReport(id);
    setReports((prev) => prev.filter((r) => r.id !== id));
  };

  const handleImportReports = async (imported: AdvisorReport[]) => {
    await saveAdvisorReportsBatch(imported);
    const reloaded = await loadAllAdvisorReports();
    setReports(reloaded);
  };

  const handleExportPDF = () => {
    const summaries = computeSymptomSummaries(personEntries, language, overrides);
    const correlations = computeLocalCorrelations(personEntries, triggerCatalog, language, overrides);
    const reliefStats = computeReliefEffectiveness(personEntries, language, overrides);
    const dayOfWeekStats = computeDayOfWeekPatterns(personEntries, language);
    exportGPVisitPDF({
      person: activePerson,
      entries: personEntries,
      measurements: personMeasurements,
      parameters: parametersCatalog,
      diagnoses: personDiagnoses,
      medications: personMedications,
      vaccinations: personVaccinations,
      vaccines: vaccineCatalog,
      careVisits: personCareVisits,
      exercises: personExercises,
      exerciseTypes: exerciseTypesCatalog,
      summaries,
      correlations,
      reliefStats,
      dayOfWeekStats,
      latestReport: personReports[0] ?? null,
      triggerCatalog,
      language,
      overrides,
    });
  };

  if (vaultReady && isVaultLocked) {
    return (
      <I18nProvider language={language} onChangeLanguage={handleChangeLanguage}>
        <VaultLockScreen onUnlocked={() => setIsVaultLocked(false)} />
      </I18nProvider>
    );
  }

  return (
    <I18nProvider language={language} onChangeLanguage={handleChangeLanguage}>
    <div className="min-h-screen bg-[var(--neu-bg)] text-[var(--neu-ink)] flex flex-col">
      {/* Top Bar Contract: Single row, 3 clean zones */}
      <header className="sticky top-0 z-30 bg-[var(--neu-bg)]/90 backdrop-blur-md border-b border-[var(--neu-divider)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-4 sm:gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('checkin')}
            className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-[#0D7377] dark:text-teal-300 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D7377]"
          >
            MyHealthPro
          </button>

          <nav aria-label={t('nav.primaryAria')} className="hidden md:flex items-center gap-3 lg:gap-4 overflow-x-auto min-w-0">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`text-xs lg:text-sm font-semibold whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D7377] ${
                    active
                      ? 'border-[#0D7377] dark:border-teal-400 text-[#0D7377] dark:text-teal-300'
                      : 'border-transparent text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)]'
                  }`}
                >
                  {t(item.labelKey)}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0 flex items-center gap-2">
            <label className="relative inline-flex items-center">
              <span className="sr-only">{t('app.selectLanguage')}</span>
              <Globe className="w-3.5 h-3.5 text-[var(--neu-ink-muted)] absolute start-2.5 pointer-events-none" />
              <select
                aria-label={t('app.selectLanguage')}
                value={language}
                onChange={(e) => handleChangeLanguage(e.target.value as LanguageCode)}
                className="neu-btn min-h-[40px] ps-7 pe-2.5 rounded-xl text-xs font-semibold text-[var(--neu-ink)] cursor-pointer max-w-[116px] sm:max-w-[138px]"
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
              onClick={handleExportPDF}
              className="neu-cta min-h-[40px] px-3 sm:px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D7377]"
            >
              <FileDown className="w-4 h-4 shrink-0" />
              <span className="hidden xs:inline sm:inline">{t('app.exportGpPdf')}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 md:pb-12">
        <div className="mb-5 flex justify-end empty:hidden">
          <PWAInstallButton compact />
        </div>

        {!vaultReady ? (
          <div className="neu-raised rounded-3xl p-10 text-center max-w-md mx-auto mt-12">
            <p className="text-sm font-semibold text-[var(--neu-ink)]">
              {t('app.unlockingVault')}
            </p>
          </div>
        ) : (
          <>
            <ActivePersonBar
              persons={persons}
              activePerson={activePerson}
              diagnosesCount={personDiagnoses.length}
              isDiagnosesActive={activeTab === 'diagnoses'}
              medicationsCount={personMedications.length}
              isMedicationsActive={activeTab === 'medications'}
              vaccinationsCount={personVaccinations.length}
              isVaccinationsActive={activeTab === 'vaccinations'}
              careVisitsCount={personCareVisits.length}
              isCareActive={activeTab === 'care'}
              exercisesCount={personExercises.length}
              isExerciseActive={activeTab === 'exercise'}
              onSelectPerson={handleSelectPerson}
              onOpenDiagnoses={() => setActiveTab('diagnoses')}
              onOpenMedications={() => setActiveTab('medications')}
              onOpenVaccinations={() => setActiveTab('vaccinations')}
              onOpenCare={() => setActiveTab('care')}
              onOpenExercise={() => setActiveTab('exercise')}
              onOpenManager={() => setShowPersonManager(true)}
            />

            {activeTab === 'checkin' && (
              <CheckInView
                key={activePerson.id}
                activePerson={activePerson}
                activeMedications={personMedications.filter(
                  (m) => !m.endDate || m.endDate >= getTodayKey()
                )}
                entries={personEntries}
                selectedDateKey={selectedDateKey}
                onSelectDateKey={setSelectedDateKey}
                editingEntryId={editingEntryId}
                onSelectEditEntry={setEditingEntryId}
                symptomCatalog={symptomCatalog}
                triggerCatalog={triggerCatalog}
                reliefCatalog={reliefCatalog}
                hiddenCatalogCount={hiddenCatalogCount}
                onSaveEntry={handleSaveEntry}
                onDeleteEntry={handleDeleteEntry}
                onAddCustomSymptom={handleAddCustomSymptom}
                onAddCustomTrigger={handleAddCustomTrigger}
                onAddCustomRelief={handleAddCustomRelief}
                onEditCatalogItem={handleEditCatalogItem}
                onDeleteCatalogItem={handleDeleteCatalogItem}
                onRestoreDefaultCatalog={handleRestoreDefaultCatalog}
                onNavigateToAdvisor={() => setActiveTab('advisor')}
                onOpenMedications={handleOpenMedications}
              />
            )}

            {activeTab === 'vitals' && (
              <MeasurementsView
                key={activePerson.id}
                activePerson={activePerson}
                measurements={personMeasurements}
                parameters={parametersCatalog}
                onSaveMeasurement={handleSaveMeasurement}
                onDeleteMeasurement={handleDeleteMeasurement}
                onAddCustomParameter={handleAddCustomParameter}
                onUpdateCustomParameter={handleUpdateCustomParameter}
                onDeleteCustomParameter={handleDeleteCustomParameter}
                onLoadSampleMeasurements={handleLoadSampleMeasurements}
              />
            )}

            {activeTab === 'diagnoses' && (
              <DiagnosesView
                key={activePerson.id}
                activePerson={activePerson}
                diagnoses={personDiagnoses}
                onSaveDiagnosis={handleSaveDiagnosis}
                onDeleteDiagnosis={handleDeleteDiagnosis}
                onExportPDF={handleExportPDF}
              />
            )}

            {activeTab === 'medications' && (
              <MedicationsView
                persons={persons}
                activePerson={activePerson}
                onSelectPerson={handleSelectPerson}
                medications={personMedications}
                onSaveMedication={handleSaveMedication}
                onDeleteMedication={handleDeleteMedication}
                onExportPDF={handleExportPDF}
                prefillMedicine={prefillMedicationName}
                onClearPrefill={() => setPrefillMedicationName(null)}
              />
            )}

            {activeTab === 'vaccinations' && (
              <VaccinationsView
                persons={persons}
                activePerson={activePerson}
                onSelectPerson={handleSelectPerson}
                vaccinations={personVaccinations}
                allVaccinationsCountByVaccine={allVaccinationsCountByVaccine}
                vaccines={vaccineCatalog}
                hiddenVaccinesCount={hiddenVaccinesCount}
                onSaveVaccination={handleSaveVaccination}
                onDeleteVaccination={handleDeleteVaccination}
                onAddVaccine={handleAddVaccine}
                onUpdateVaccine={handleUpdateVaccine}
                onDeleteVaccine={handleDeleteVaccine}
                onRestoreDefaultVaccines={handleRestoreDefaultVaccines}
                onExportPDF={handleExportPDF}
              />
            )}

            {activeTab === 'care' && (
              <CareVisitsView
                persons={persons}
                activePerson={activePerson}
                onSelectPerson={handleSelectPerson}
                careVisits={personCareVisits}
                onSaveCareVisit={handleSaveCareVisit}
                onDeleteCareVisit={handleDeleteCareVisit}
                onExportPDF={handleExportPDF}
              />
            )}

            {activeTab === 'exercise' && (
              <ExerciseView
                persons={persons}
                activePerson={activePerson}
                onSelectPerson={handleSelectPerson}
                exercises={personExercises}
                allExercisesCountByType={allExercisesCountByType}
                exerciseTypes={exerciseTypesCatalog}
                hiddenExerciseTypesCount={hiddenExerciseTypesCount}
                onSaveExercise={handleSaveExercise}
                onDeleteExercise={handleDeleteExercise}
                onAddExerciseType={handleAddExerciseType}
                onUpdateExerciseType={handleUpdateExerciseType}
                onDeleteExerciseType={handleDeleteExerciseType}
                onRestoreDefaultExerciseTypes={handleRestoreDefaultExerciseTypes}
                onExportPDF={handleExportPDF}
              />
            )}

            {activeTab === 'patterns' && (
              <PatternsView
                key={activePerson.id}
                entries={personEntries}
                triggerCatalog={triggerCatalog}
                overrides={overrides}
                onExportPDF={handleExportPDF}
                onLoadSampleData={handleLoadSampleData}
                onNavigateToAdvisor={() => setActiveTab('advisor')}
              />
            )}

            {activeTab === 'advisor' && (
              <AdvisorView
                activePerson={activePerson}
                entries={personEntries}
                measurements={personMeasurements}
                parameters={parametersCatalog}
                diagnoses={personDiagnoses}
                medications={personMedications}
                vaccinations={personVaccinations}
                vaccines={vaccineCatalog}
                careVisits={personCareVisits}
                exercises={personExercises}
                exerciseTypes={exerciseTypesCatalog}
                triggerCatalog={triggerCatalog}
                overrides={overrides}
                advisorSettings={prefs.advisor}
                reports={personReports}
                onUpdateAdvisorSettings={handleUpdateAdvisorSettings}
                onSaveReport={handleSaveReport}
                onUpdateReport={handleUpdateReport}
                onDeleteReport={handleDeleteReport}
                onExportPDF={handleExportPDF}
              />
            )}

            {activeTab === 'history' && (
              <HistoryVaultView
                key={activePerson.id}
                entries={personEntries}
                allEntriesForBackup={entries}
                measurements={personMeasurements}
                allMeasurementsForBackup={measurements}
                customParametersForBackup={prefs.customParameters ?? []}
                diagnoses={personDiagnoses}
                allDiagnosesForBackup={diagnoses}
                medications={personMedications}
                allMedicationsForBackup={medications}
                vaccinations={personVaccinations}
                allVaccinationsForBackup={vaccinations}
                customVaccinesForBackup={prefs.customVaccines ?? []}
                careVisits={personCareVisits}
                allCareVisitsForBackup={careVisits}
                exercises={personExercises}
                allExercisesForBackup={exercises}
                customExerciseTypesForBackup={prefs.customExerciseTypes ?? []}
                reports={personReports}
                allReportsForBackup={reports}
                persons={persons}
                activePersonId={activePerson.id}
                triggerCatalog={triggerCatalog}
                overrides={overrides}
                vaultLockEnabled={vaultLockEnabled}
                onVaultLockChanged={(enabled) => setVaultLockEnabled(enabled)}
                onLockVaultNow={() => setIsVaultLocked(true)}
                onEditEntry={(entry) => {
                  setSelectedDateKey(entry.dateKey);
                  setEditingEntryId(entry.id);
                  setActiveTab('checkin');
                }}
                onDeleteEntry={handleDeleteEntry}
                onExportPDF={handleExportPDF}
                onImportEntries={handleImportEntries}
                onImportMeasurements={handleImportMeasurements}
                onImportCustomParameters={handleImportCustomParameters}
                onImportDiagnoses={handleImportDiagnoses}
                onImportMedications={handleImportMedications}
                onImportVaccinations={handleImportVaccinations}
                onImportCustomVaccines={handleImportCustomVaccines}
                onImportCareVisits={handleImportCareVisits}
                onImportExercises={handleImportExercises}
                onImportCustomExerciseTypes={handleImportCustomExerciseTypes}
                onImportReports={handleImportReports}
                onImportPersons={handleImportPersons}
                onLoadSampleData={handleLoadSampleData}
                onClearAllData={handleClearAllData}
              />
            )}

            {activeTab === 'help' && (
              <HelpDisclaimerView
                darkMode={prefs.darkMode}
                onToggleDarkMode={() => void updatePrefs((prev) => ({ ...prev, darkMode: !prev.darkMode }))}
                onReplayWalkthrough={() => setShowWalkthrough(true)}
              />
            )}
          </>
        )}
      </main>

      {showPersonManager && (
        <PersonProfileModal
          persons={persons}
          activePersonId={activePerson.id}
          getPersonRecordCounts={getPersonRecordCounts}
          onSelectPerson={handleSelectPerson}
          onOpenPersonDiagnoses={(personId) => {
            handleSelectPerson(personId);
            setActiveTab('diagnoses');
          }}
          onOpenPersonMedications={(personId) => {
            handleSelectPerson(personId);
            setActiveTab('medications');
          }}
          onOpenPersonVaccinations={(personId) => {
            handleSelectPerson(personId);
            setActiveTab('vaccinations');
          }}
          onOpenPersonCare={(personId) => {
            handleSelectPerson(personId);
            setActiveTab('care');
          }}
          onOpenPersonExercise={(personId) => {
            handleSelectPerson(personId);
            setActiveTab('exercise');
          }}
          onOpenPersonVitals={(personId) => {
            handleSelectPerson(personId);
            setActiveTab('vitals');
          }}
          onSavePerson={handleSavePerson}
          onDeletePerson={handleDeletePerson}
          onClose={() => setShowPersonManager(false)}
        />
      )}

      <footer className="hidden md:block border-t border-[var(--neu-divider)] py-6">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--neu-ink-muted)]">
          <p>{t('app.footerDisclaimer')}</p>
          <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
            <a
              href="mailto:peltagsoftware@gmail.com"
              className="hover:text-[var(--neu-ink)] underline-offset-4 hover:underline"
            >
              peltagsoftware@gmail.com
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="https://info.pelsoft.org"
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono-num hover:text-[var(--neu-ink)] underline-offset-4 hover:underline"
            >
              info.pelsoft.org
            </a>
          </div>
        </div>
      </footer>

      <nav
        aria-label={t('nav.mobileAria')}
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--neu-bg)]/95 backdrop-blur-md border-t border-[var(--neu-divider)] pb-safe"
      >
        <div className="flex items-center justify-between overflow-x-auto gap-0.5 h-14 px-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[44px] min-w-[52px] flex-1 shrink-0 flex flex-col items-center justify-center rounded-xl transition-colors cursor-pointer ${
                  active
                    ? 'text-[#0D7377] dark:text-teal-300 font-bold'
                    : 'text-[var(--neu-ink-muted)] font-medium'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] leading-tight mt-0.5 whitespace-nowrap truncate max-w-full px-0.5">
                  {t(item.labelKey)}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {showWalkthrough && (
        <WalkthroughModal
          onComplete={(loadDemo) => void handleCompleteWalkthrough(loadDemo)}
          onSkip={() => void handleSkipWalkthrough()}
        />
      )}

      <OfflineIndicator />
    </div>
    </I18nProvider>
  );
}

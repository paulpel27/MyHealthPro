import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Trash2,
  Edit3,
  FileDown,
  Upload,
  Download,
  ShieldCheck,
  Database,
  AlertTriangle,
  Lock,
  Unlock,
  KeyRound,
  Calendar,
  Clock,
} from 'lucide-react';
import type {
  AdvisorFollowUp,
  AdvisorReport,
  CareDiscipline,
  CareVisitRecord,
  CatalogItem,
  CatalogItemOverride,
  CheckInEntry,
  DiagnosisClinicianType,
  DiagnosisRecord,
  DiagnosisStatus,
  ExerciseRecord,
  ExerciseTypeItem,
  LoggedRelief,
  MeasurementParameter,
  MeasurementRecord,
  MedicationRecord,
  ParameterCategory,
  ParameterValueType,
  PersonGender,
  PersonProfile,
  ReliefOutcome,
  VaccinationRecord,
  VaccineCatalogItem,
} from '../types/health';
import {
  type EncryptedBackupEnvelope,
  MAX_PERSONS,
  createEncryptedBackupEnvelope,
  decryptBackupEnvelope,
  getVaultStorageSummary,
  removeVaultPassphrase,
  setVaultPassphrase,
} from '../lib/cryptoDb';
import { getTodayKey } from '../data/catalog';
import { useI18n } from '../i18n/I18nContext';

interface HistoryVaultViewProps {
  entries: CheckInEntry[];
  allEntriesForBackup: CheckInEntry[];
  measurements: MeasurementRecord[];
  allMeasurementsForBackup: MeasurementRecord[];
  customParametersForBackup: MeasurementParameter[];
  diagnoses: DiagnosisRecord[];
  allDiagnosesForBackup: DiagnosisRecord[];
  medications: MedicationRecord[];
  allMedicationsForBackup: MedicationRecord[];
  vaccinations: VaccinationRecord[];
  allVaccinationsForBackup: VaccinationRecord[];
  customVaccinesForBackup: VaccineCatalogItem[];
  careVisits: CareVisitRecord[];
  allCareVisitsForBackup: CareVisitRecord[];
  exercises: ExerciseRecord[];
  allExercisesForBackup: ExerciseRecord[];
  customExerciseTypesForBackup: ExerciseTypeItem[];
  reports: AdvisorReport[];
  allReportsForBackup: AdvisorReport[];
  persons: PersonProfile[];
  activePersonId: string;
  triggerCatalog: CatalogItem[];
  overrides?: Record<string, CatalogItemOverride>;
  vaultLockEnabled: boolean;
  onVaultLockChanged: (enabled: boolean) => void;
  onLockVaultNow: () => void;
  onEditEntry: (entry: CheckInEntry) => void;
  onDeleteEntry: (id: string) => Promise<void>;
  onExportPDF: () => void;
  onImportEntries: (imported: CheckInEntry[]) => Promise<void>;
  onImportMeasurements: (imported: MeasurementRecord[]) => Promise<void>;
  onImportCustomParameters: (imported: MeasurementParameter[]) => Promise<void>;
  onImportDiagnoses: (imported: DiagnosisRecord[]) => Promise<void>;
  onImportMedications: (imported: MedicationRecord[]) => Promise<void>;
  onImportVaccinations: (imported: VaccinationRecord[]) => Promise<void>;
  onImportCustomVaccines: (imported: VaccineCatalogItem[]) => Promise<void>;
  onImportCareVisits: (imported: CareVisitRecord[]) => Promise<void>;
  onImportExercises: (imported: ExerciseRecord[]) => Promise<void>;
  onImportCustomExerciseTypes: (imported: ExerciseTypeItem[]) => Promise<void>;
  onImportReports: (imported: AdvisorReport[]) => Promise<void>;
  onImportPersons: (imported: PersonProfile[]) => Promise<void>;
  onLoadSampleData: () => Promise<void>;
  onClearAllData: () => Promise<void>;
}

function sanitizeImportedEntries(rawEntries: unknown[]): CheckInEntry[] {
  return rawEntries
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .filter((item) => typeof item.dateKey === 'string' && Array.isArray(item.symptoms))
    .map((item) => {
      const reliefs: LoggedRelief[] = Array.isArray(item.reliefs)
        ? item.reliefs
            .filter((r): r is { id?: string; label: string; outcome?: ReliefOutcome } =>
              Boolean(r) && typeof (r as { label?: unknown }).label === 'string'
            )
            .slice(0, 20)
            .map((r) => ({
              id: typeof r.id === 'string' ? r.id : r.label.toLowerCase().replace(/\s+/g, '_'),
              label: r.label.slice(0, 60),
              outcome:
                r.outcome === 'helped' || r.outcome === 'partial' || r.outcome === 'no_effect'
                  ? r.outcome
                  : 'helped',
            }))
        : [];

      return {
        id: typeof item.id === 'string' ? item.id : `entry_${String(item.dateKey)}`,
        personId: typeof item.personId === 'string' ? item.personId : undefined,
        dateKey: String(item.dateKey).slice(0, 10),
        timestamp: typeof item.timestamp === 'number' ? item.timestamp : Date.now(),
        symptoms: (item.symptoms as unknown[])
          .filter((s) => s && typeof (s as { label?: unknown }).label === 'string')
          .map((s) => {
            const sym = s as { id?: string; label: string; severity?: number };
            return {
              id: typeof sym.id === 'string' ? sym.id : sym.label.toLowerCase().replace(/\s+/g, '_'),
              label: sym.label.slice(0, 60),
              severity: Math.min(5, Math.max(1, Number(sym.severity) || 3)) as 1 | 2 | 3 | 4 | 5,
            };
          }),
        triggers: Array.isArray(item.triggers)
          ? item.triggers.filter((t): t is string => typeof t === 'string').slice(0, 30)
          : [],
        reliefs,
        sleepHours: typeof item.sleepHours === 'number' ? item.sleepHours : null,
        stressLevel:
          typeof item.stressLevel === 'number'
            ? (Math.min(5, Math.max(1, Math.round(item.stressLevel))) as 1 | 2 | 3 | 4 | 5)
            : null,
        notes: typeof item.notes === 'string' ? item.notes.slice(0, 600) : '',
      };
    });
}

function sanitizeImportedPersons(rawPersons: unknown[]): PersonProfile[] {
  const validGenders: PersonGender[] = ['', 'Female', 'Male', 'Non-binary', 'Other', 'Prefer not to say'];
  return rawPersons
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .filter((item) => typeof item.id === 'string' && typeof item.name === 'string' && item.name.trim().length > 0)
    .slice(0, MAX_PERSONS)
    .map((item) => ({
      id: String(item.id).slice(0, 80),
      name: String(item.name).trim().slice(0, 80),
      birthdate: typeof item.birthdate === 'string' ? item.birthdate.slice(0, 10) : '',
      gender: validGenders.includes(item.gender as PersonGender) ? (item.gender as PersonGender) : '',
      notes: typeof item.notes === 'string' ? item.notes.slice(0, 1000) : '',
      createdAt: typeof item.createdAt === 'number' && Number.isFinite(item.createdAt) ? item.createdAt : Date.now(),
      updatedAt: typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) ? item.updatedAt : Date.now(),
    }));
}

function sanitizeImportedMeasurements(raw: unknown[], fallbackPersonId: string): MeasurementRecord[] {
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .filter(
      (item) =>
        typeof item.parameterId === 'string' &&
        typeof item.dateKey === 'string' &&
        typeof item.value === 'number' &&
        Number.isFinite(item.value)
    )
    .map((item, idx) => {
      const valueType: ParameterValueType = item.valueType === 'blood_pressure' ? 'blood_pressure' : 'single';
      return {
        id: typeof item.id === 'string' ? item.id : `meas_${String(item.dateKey)}_${idx}`,
        personId: typeof item.personId === 'string' ? item.personId : fallbackPersonId,
        parameterId: String(item.parameterId).slice(0, 80),
        parameterLabel:
          typeof item.parameterLabel === 'string' ? item.parameterLabel.slice(0, 80) : String(item.parameterId).slice(0, 80),
        valueType,
        value: Number(item.value),
        secondaryValue:
          typeof item.secondaryValue === 'number' && Number.isFinite(item.secondaryValue)
            ? item.secondaryValue
            : undefined,
        unit: typeof item.unit === 'string' ? item.unit.slice(0, 24) : '',
        dateKey: String(item.dateKey).slice(0, 10),
        timestamp: typeof item.timestamp === 'number' && Number.isFinite(item.timestamp) ? item.timestamp : Date.now(),
        notes: typeof item.notes === 'string' ? item.notes.slice(0, 600) : '',
      };
    });
}

function sanitizeImportedCustomParameters(raw: unknown[], fallbackPersonId: string): MeasurementParameter[] {
  const validCategories: ParameterCategory[] = ['Body', 'Cardiovascular', 'Blood & Labs', 'Custom'];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .filter(
      (item) =>
        typeof item.id === 'string' &&
        typeof item.label === 'string' &&
        item.label.trim().length > 0 &&
        typeof item.defaultUnit === 'string' &&
        item.defaultUnit.trim().length > 0
    )
    .slice(0, 200)
    .map((item) => {
      const defaultUnit = String(item.defaultUnit).trim().slice(0, 20);
      const allowedUnits = Array.isArray(item.allowedUnits)
        ? item.allowedUnits.filter((u): u is string => typeof u === 'string' && u.trim().length > 0).map((u) => u.trim().slice(0, 20)).slice(0, 8)
        : [defaultUnit];
      if (!allowedUnits.includes(defaultUnit)) allowedUnits.unshift(defaultUnit);
      const valueType: ParameterValueType = item.valueType === 'blood_pressure' ? 'blood_pressure' : 'single';
      const category: ParameterCategory = validCategories.includes(item.category as ParameterCategory)
        ? (item.category as ParameterCategory)
        : 'Custom';
      return {
        id: String(item.id).slice(0, 80),
        personId: typeof item.personId === 'string' ? item.personId.slice(0, 80) : fallbackPersonId,
        label: String(item.label).trim().slice(0, 60),
        description: typeof item.description === 'string' && item.description.trim() ? item.description.trim().slice(0, 400) : undefined,
        category,
        valueType,
        defaultUnit,
        allowedUnits,
        primaryLabel: typeof item.primaryLabel === 'string' ? item.primaryLabel.slice(0, 40) : undefined,
        secondaryLabel: typeof item.secondaryLabel === 'string' ? item.secondaryLabel.slice(0, 40) : undefined,
        normalMin: typeof item.normalMin === 'number' && Number.isFinite(item.normalMin) ? item.normalMin : undefined,
        normalMax: typeof item.normalMax === 'number' && Number.isFinite(item.normalMax) ? item.normalMax : undefined,
        normalRangeText: typeof item.normalRangeText === 'string' && item.normalRangeText.trim() ? item.normalRangeText.trim().slice(0, 260) : undefined,
        isCustom: true,
      };
    });
}

function sanitizeImportedDiagnoses(raw: unknown[], fallbackPersonId: string): DiagnosisRecord[] {
  const validStatuses: DiagnosisStatus[] = ['Active', 'Managed', 'Resolved', 'Under Observation'];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .filter((item) => typeof item.condition === 'string' && item.condition.trim().length > 0 && typeof item.diagnosedDate === 'string')
    .map((item, idx) => {
      const clinicianType: DiagnosisClinicianType = item.clinicianType === 'Specialist' ? 'Specialist' : 'GP';
      const status: DiagnosisStatus = validStatuses.includes(item.status as DiagnosisStatus)
        ? (item.status as DiagnosisStatus)
        : 'Active';
      return {
        id: typeof item.id === 'string' ? item.id : `diag_${String(item.diagnosedDate)}_${idx}`,
        personId: typeof item.personId === 'string' ? item.personId : fallbackPersonId,
        condition: String(item.condition).trim().slice(0, 140),
        diagnosedDate: String(item.diagnosedDate).slice(0, 10),
        clinicianType,
        specialty: typeof item.specialty === 'string' ? item.specialty.slice(0, 80) : clinicianType === 'GP' ? 'General Practice (GP)' : 'Specialist',
        clinicianName: typeof item.clinicianName === 'string' ? item.clinicianName.slice(0, 100) : '',
        status,
        icdCode: typeof item.icdCode === 'string' ? item.icdCode.slice(0, 32) : undefined,
        notes: typeof item.notes === 'string' ? item.notes.slice(0, 1000) : '',
        createdAt: typeof item.createdAt === 'number' && Number.isFinite(item.createdAt) ? item.createdAt : Date.now(),
        updatedAt: typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) ? item.updatedAt : Date.now(),
      };
    });
}

function sanitizeImportedMedications(raw: unknown[], fallbackPersonId: string): MedicationRecord[] {
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .filter((item) => typeof item.medicine === 'string' && item.medicine.trim().length > 0 && typeof item.startDate === 'string')
    .map((item, idx) => ({
      id: typeof item.id === 'string' ? item.id : `med_${String(item.startDate)}_${idx}`,
      personId: typeof item.personId === 'string' ? item.personId : fallbackPersonId,
      medicine: String(item.medicine).trim().slice(0, 120),
      dosage: typeof item.dosage === 'string' ? item.dosage.slice(0, 120) : '',
      dailyDoses: typeof item.dailyDoses === 'string' ? item.dailyDoses.slice(0, 100) : '',
      startDate: String(item.startDate).slice(0, 10),
      endDate: typeof item.endDate === 'string' ? item.endDate.slice(0, 10) : '',
      notes: typeof item.notes === 'string' ? item.notes.slice(0, 1000) : '',
      createdAt: typeof item.createdAt === 'number' && Number.isFinite(item.createdAt) ? item.createdAt : Date.now(),
      updatedAt: typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) ? item.updatedAt : Date.now(),
    }));
}

function sanitizeImportedVaccinations(raw: unknown[], fallbackPersonId: string): VaccinationRecord[] {
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .filter((item) => typeof item.vaccineId === 'string' && typeof item.dateKey === 'string')
    .map((item, idx) => ({
      id: typeof item.id === 'string' ? item.id : `vacrec_${String(item.dateKey)}_${idx}`,
      personId: typeof item.personId === 'string' ? item.personId : fallbackPersonId,
      vaccineId: String(item.vaccineId).slice(0, 80),
      vaccineName:
        typeof item.vaccineName === 'string' && item.vaccineName.trim()
          ? item.vaccineName.trim().slice(0, 120)
          : String(item.vaccineId).slice(0, 80),
      dateKey: String(item.dateKey).slice(0, 10),
      time: typeof item.time === 'string' && item.time.trim() ? item.time.slice(0, 5) : '09:00',
      timestamp: typeof item.timestamp === 'number' && Number.isFinite(item.timestamp) ? item.timestamp : Date.now(),
      doseNumber: typeof item.doseNumber === 'string' ? item.doseNumber.slice(0, 60) : '',
      batchNumber: typeof item.batchNumber === 'string' ? item.batchNumber.slice(0, 80) : '',
      location: typeof item.location === 'string' ? item.location.slice(0, 120) : '',
      nextDueDate: typeof item.nextDueDate === 'string' ? item.nextDueDate.slice(0, 10) : '',
      notes: typeof item.notes === 'string' ? item.notes.slice(0, 600) : '',
      createdAt: typeof item.createdAt === 'number' && Number.isFinite(item.createdAt) ? item.createdAt : Date.now(),
      updatedAt: typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) ? item.updatedAt : Date.now(),
    }));
}

function sanitizeImportedCustomVaccines(raw: unknown[]): VaccineCatalogItem[] {
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .filter((item) => typeof item.id === 'string' && typeof item.name === 'string' && item.name.trim().length > 0)
    .slice(0, 200)
    .map((item) => ({
      id: String(item.id).slice(0, 80),
      name: String(item.name).trim().slice(0, 80),
      description:
        typeof item.description === 'string' && item.description.trim()
          ? item.description.trim().slice(0, 160)
          : undefined,
      isCustom: true,
    }));
}

function sanitizeImportedCareVisits(raw: unknown[], fallbackPersonId: string): CareVisitRecord[] {
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .filter((item) => typeof item.treatmentType === 'string' && typeof item.dateKey === 'string')
    .map((item, idx) => {
      const discipline: CareDiscipline = item.discipline === 'physio' ? 'physio' : 'dental';
      return {
        id: typeof item.id === 'string' ? item.id : `care_${String(item.dateKey)}_${idx}`,
        personId: typeof item.personId === 'string' ? item.personId : fallbackPersonId,
        discipline,
        treatmentType: String(item.treatmentType).trim().slice(0, 120),
        dateKey: String(item.dateKey).slice(0, 10),
        time: typeof item.time === 'string' && item.time.trim() ? item.time.slice(0, 5) : '09:00',
        timestamp: typeof item.timestamp === 'number' && Number.isFinite(item.timestamp) ? item.timestamp : Date.now(),
        description: typeof item.description === 'string' ? item.description.slice(0, 1000) : '',
        providerName: typeof item.providerName === 'string' ? item.providerName.slice(0, 120) : '',
        nextVisitDate: typeof item.nextVisitDate === 'string' ? item.nextVisitDate.slice(0, 10) : '',
        notes: typeof item.notes === 'string' ? item.notes.slice(0, 600) : '',
        createdAt: typeof item.createdAt === 'number' && Number.isFinite(item.createdAt) ? item.createdAt : Date.now(),
        updatedAt: typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) ? item.updatedAt : Date.now(),
      };
    });
}

function sanitizeImportedExercises(raw: unknown[], fallbackPersonId: string): ExerciseRecord[] {
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .filter((item) => typeof item.exerciseTypeId === 'string' && typeof item.dateKey === 'string')
    .map((item, idx) => {
      const rawTotal =
        typeof item.totalMinutes === 'number' && Number.isFinite(item.totalMinutes)
          ? Math.max(1, Math.round(item.totalMinutes))
          : Math.max(
              1,
              (Number(item.hours) || 0) * 60 + (Number(item.minutes) || 0)
            );
      const hours = Math.floor(rawTotal / 60);
      const minutes = rawTotal % 60;
      return {
        id: typeof item.id === 'string' ? item.id : `exrec_${String(item.dateKey)}_${idx}`,
        personId: typeof item.personId === 'string' ? item.personId : fallbackPersonId,
        exerciseTypeId: String(item.exerciseTypeId).slice(0, 80),
        exerciseTypeName:
          typeof item.exerciseTypeName === 'string' && item.exerciseTypeName.trim()
            ? item.exerciseTypeName.trim().slice(0, 120)
            : String(item.exerciseTypeId).slice(0, 80),
        dateKey: String(item.dateKey).slice(0, 10),
        time: typeof item.time === 'string' && item.time.trim() ? item.time.slice(0, 5) : '09:00',
        timestamp: typeof item.timestamp === 'number' && Number.isFinite(item.timestamp) ? item.timestamp : Date.now(),
        hours,
        minutes,
        totalMinutes: rawTotal,
        notes: typeof item.notes === 'string' ? item.notes.slice(0, 600) : '',
        createdAt: typeof item.createdAt === 'number' && Number.isFinite(item.createdAt) ? item.createdAt : Date.now(),
        updatedAt: typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) ? item.updatedAt : Date.now(),
      };
    });
}

function sanitizeImportedCustomExerciseTypes(raw: unknown[]): ExerciseTypeItem[] {
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .filter((item) => typeof item.id === 'string' && typeof item.name === 'string' && item.name.trim().length > 0)
    .slice(0, 200)
    .map((item) => ({
      id: String(item.id).slice(0, 80),
      name: String(item.name).trim().slice(0, 80),
      description:
        typeof item.description === 'string' && item.description.trim()
          ? item.description.trim().slice(0, 160)
          : undefined,
      isCustom: true,
    }));
}

function sanitizeImportedReports(raw: unknown[], fallbackPersonId: string): AdvisorReport[] {
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .filter((item) => typeof item.summary === 'string')
    .map((item, idx) => {
      const provider = typeof item.provider === 'string' && item.provider.trim() ? item.provider.slice(0, 80) : 'openrouter';
      const followUps: AdvisorFollowUp[] = Array.isArray(item.followUps)
        ? item.followUps
            .filter(
              (f): f is Record<string, unknown> =>
                Boolean(f) &&
                typeof f === 'object' &&
                typeof (f as Record<string, unknown>).question === 'string' &&
                typeof (f as Record<string, unknown>).answer === 'string'
            )
            .slice(0, 50)
            .map((f, fIdx) => ({
              id: typeof f.id === 'string' ? f.id : `fu_${idx}_${fIdx}`,
              createdAt: typeof f.createdAt === 'number' && Number.isFinite(f.createdAt) ? f.createdAt : Date.now(),
              question: String(f.question).slice(0, 1000),
              answer: String(f.answer).slice(0, 6000),
              provider: typeof f.provider === 'string' && f.provider.trim() ? f.provider.slice(0, 80) : provider,
              model: typeof f.model === 'string' ? f.model.slice(0, 120) : '',
            }))
        : [];

      const toStrArr = (v: unknown) =>
        Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string').slice(0, 20) : [];

      const possibleCauses = Array.isArray(item.possibleCauses)
        ? item.possibleCauses
            .filter(
              (c): c is Record<string, unknown> =>
                Boolean(c) && typeof c === 'object' && typeof (c as Record<string, unknown>).name === 'string'
            )
            .slice(0, 12)
            .map((c) => ({
              name: String(c.name).slice(0, 140),
              category: typeof c.category === 'string' ? c.category.slice(0, 80) : '',
              matchStrength:
                c.matchStrength === 'High'
                  ? ('High' as const)
                  : c.matchStrength === 'Low'
                    ? ('Low' as const)
                    : ('Moderate' as const),
              explanation: typeof c.explanation === 'string' ? c.explanation.slice(0, 1000) : '',
              matchingSymptoms: toStrArr(c.matchingSymptoms),
              matchingTriggers: toStrArr(c.matchingTriggers),
            }))
        : [];

      return {
        id: typeof item.id === 'string' ? item.id : `rep_${Date.now()}_${idx}`,
        personId: typeof item.personId === 'string' ? item.personId : fallbackPersonId,
        createdAt: typeof item.createdAt === 'number' && Number.isFinite(item.createdAt) ? item.createdAt : Date.now(),
        provider,
        model: typeof item.model === 'string' ? item.model.slice(0, 120) : '',
        timeframeLabel: typeof item.timeframeLabel === 'string' ? item.timeframeLabel.slice(0, 120) : '',
        customDescription: typeof item.customDescription === 'string' ? item.customDescription.slice(0, 2000) : '',
        summary: String(item.summary).slice(0, 4000),
        possibleCauses,
        redFlags: toStrArr(item.redFlags),
        gpQuestions: toStrArr(item.gpQuestions),
        lifestyleNotes: toStrArr(item.lifestyleNotes),
        disclaimer: typeof item.disclaimer === 'string' ? item.disclaimer.slice(0, 1000) : '',
        followUps,
      };
    });
}

export const HistoryVaultView: React.FC<HistoryVaultViewProps> = ({
  entries,
  allEntriesForBackup,
  measurements,
  allMeasurementsForBackup,
  customParametersForBackup,
  diagnoses,
  allDiagnosesForBackup,
  medications,
  allMedicationsForBackup,
  vaccinations,
  allVaccinationsForBackup,
  customVaccinesForBackup,
  careVisits,
  allCareVisitsForBackup,
  exercises,
  allExercisesForBackup,
  customExerciseTypesForBackup,
  reports,
  allReportsForBackup,
  persons,
  activePersonId,
  triggerCatalog,
  overrides,
  vaultLockEnabled,
  onVaultLockChanged,
  onLockVaultNow,
  onEditEntry,
  onDeleteEntry,
  onExportPDF,
  onImportEntries,
  onImportMeasurements,
  onImportCustomParameters,
  onImportDiagnoses,
  onImportMedications,
  onImportVaccinations,
  onImportCustomVaccines,
  onImportCareVisits,
  onImportExercises,
  onImportCustomExerciseTypes,
  onImportReports,
  onImportPersons,
  onLoadSampleData,
  onClearAllData,
}) => {
  const {
    t,
    formatTime,
    symptomLabel,
    triggerLabel,
    reliefLabel,
    outcomeLabel,
  } = useI18n();

  const [query, setQuery] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [vaultStats, setVaultStats] = useState<{
    encryptedRecordsCount: number;
    estimatedBytes: number;
    algorithm: string;
  } | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  // PIN / Passphrase Lock form state
  const [showLockSetup, setShowLockSetup] = useState(false);
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [currentPassForRemove, setCurrentPassForRemove] = useState('');
  const [showRemoveLock, setShowRemoveLock] = useState(false);

  // Encrypted Backup Export/Import state
  const [showEncryptedExport, setShowEncryptedExport] = useState(false);
  const [backupExportPass, setBackupExportPass] = useState('');
  const [backupExportPassConfirm, setBackupExportPassConfirm] = useState('');
  const [pendingEncryptedEnvelope, setPendingEncryptedEnvelope] = useState<EncryptedBackupEnvelope | null>(null);
  const [backupImportPass, setBackupImportPass] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const triggerMap = useMemo(
    () => new Map(triggerCatalog.map((tr) => [tr.id, tr.label])),
    [triggerCatalog]
  );

  useEffect(() => {
    void getVaultStorageSummary().then(setVaultStats);
  }, [entries, measurements, diagnoses, medications, vaccinations, careVisits, exercises, reports]);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter((entry) => {
      const symText = entry.symptoms
        .map((s) => symptomLabel(s.id, s.label, overrides).toLowerCase())
        .join(' ');
      const trigText = entry.triggers
        .map((tr) => triggerLabel(tr, triggerMap.get(tr) ?? tr, overrides).toLowerCase())
        .join(' ');
      const relText = (entry.reliefs ?? [])
        .map((r) => reliefLabel(r.id, r.label, overrides).toLowerCase())
        .join(' ');
      const timeText = entry.timestamp ? formatTime(entry.timestamp).toLowerCase() : '';
      return (
        entry.dateKey.includes(q) ||
        timeText.includes(q) ||
        symText.includes(q) ||
        trigText.includes(q) ||
        relText.includes(q) ||
        entry.notes.toLowerCase().includes(q)
      );
    });
  }, [entries, query, triggerMap, overrides, symptomLabel, triggerLabel, reliefLabel, formatTime]);

  const handleConfirmDelete = async (entry: CheckInEntry) => {
    setErrorNotice(null);
    setStatusNotice(null);
    try {
      await onDeleteEntry(entry.id);
      setConfirmDeleteId(null);
      setStatusNotice(t('vault.fbDeleted', { date: entry.dateKey }));
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : t('vault.errReadFile'));
    }
  };

  const handleEnableLock = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorNotice(null);
    setStatusNotice(null);
    if (newPass.length < 4) {
      setErrorNotice(t('vault.errPinMin'));
      return;
    }
    if (newPass !== confirmPass) {
      setErrorNotice(t('vault.errPinMismatch'));
      return;
    }
    try {
      await setVaultPassphrase(newPass);
      onVaultLockChanged(true);
      setNewPass('');
      setConfirmPass('');
      setShowLockSetup(false);
      setStatusNotice(t('vault.fbLockEnabled'));
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : t('lock.errVerify'));
    }
  };

  const handleDisableLock = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorNotice(null);
    setStatusNotice(null);
    const removed = await removeVaultPassphrase(currentPassForRemove);
    if (!removed) {
      setErrorNotice(t('vault.errPinWrong'));
      return;
    }
    onVaultLockChanged(false);
    setCurrentPassForRemove('');
    setShowRemoveLock(false);
    setStatusNotice(t('vault.fbLockRemoved'));
  };

  const handleExportEncryptedBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorNotice(null);
    setStatusNotice(null);
    if (backupExportPass.length < 6) {
      setErrorNotice(t('vault.errBackupMin'));
      return;
    }
    if (backupExportPass !== backupExportPassConfirm) {
      setErrorNotice(t('vault.errBackupMismatch'));
      return;
    }
    try {
      const envelope = await createEncryptedBackupEnvelope(
        allEntriesForBackup,
        backupExportPass,
        allMeasurementsForBackup,
        persons,
        allDiagnosesForBackup,
        allMedicationsForBackup,
        allReportsForBackup,
        customParametersForBackup,
        allVaccinationsForBackup,
        customVaccinesForBackup,
        allCareVisitsForBackup,
        allExercisesForBackup,
        customExerciseTypesForBackup
      );
      const blob = new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `MyHealthPro-Encrypted-Backup-${getTodayKey()}.mhp`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupExportPass('');
      setBackupExportPassConfirm('');
      setShowEncryptedExport(false);
      setStatusNotice(t('vault.fbExported'));
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : t('vault.errReadFile'));
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorNotice(null);
    setStatusNotice(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (parsed && parsed.format === 'mhp-encrypted-v1') {
        setPendingEncryptedEnvelope(parsed as EncryptedBackupEnvelope);
        setBackupImportPass('');
        return;
      }
      const rawEntries = Array.isArray(parsed) ? parsed : parsed?.entries;
      if (!Array.isArray(rawEntries)) {
        setErrorNotice(t('vault.errInvalidFile'));
        return;
      }
      const sanitized = sanitizeImportedEntries(rawEntries).map((en) => ({
        ...en,
        personId: en.personId ?? activePersonId,
      }));
      await onImportEntries(sanitized);
      setStatusNotice(t('vault.fbRestored', { count: sanitized.length }));
    } catch {
      setErrorNotice(t('vault.errReadFile'));
    } finally {
      e.target.value = '';
    }
  };

  const handleDecryptAndRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingEncryptedEnvelope) return;
    setErrorNotice(null);
    setStatusNotice(null);
    try {
      const {
        entries: rawEntries,
        measurements: rawMeasurements,
        customParameters: rawCustomParams,
        diagnoses: rawDiagnoses,
        medications: rawMedications,
        vaccinations: rawVaccinations,
        customVaccines: rawCustomVaccines,
        careVisits: rawCareVisits,
        exercises: rawExercises,
        customExerciseTypes: rawCustomExerciseTypes,
        persons: rawPersons,
        reports: rawReports,
      } = await decryptBackupEnvelope(pendingEncryptedEnvelope, backupImportPass);

      const sanitizedPersons = sanitizeImportedPersons(rawPersons);
      if (sanitizedPersons.length > 0) {
        await onImportPersons(sanitizedPersons);
      }
      const sanitizedCustomParams = sanitizeImportedCustomParameters(rawCustomParams, activePersonId);
      if (sanitizedCustomParams.length > 0) {
        await onImportCustomParameters(sanitizedCustomParams);
      }
      const sanitizedCustomVaccines = sanitizeImportedCustomVaccines(rawCustomVaccines);
      if (sanitizedCustomVaccines.length > 0) {
        await onImportCustomVaccines(sanitizedCustomVaccines);
      }
      const sanitizedCustomExerciseTypes = sanitizeImportedCustomExerciseTypes(rawCustomExerciseTypes);
      if (sanitizedCustomExerciseTypes.length > 0) {
        await onImportCustomExerciseTypes(sanitizedCustomExerciseTypes);
      }
      const sanitizedEntries = sanitizeImportedEntries(rawEntries).map((en) => ({
        ...en,
        personId: en.personId ?? activePersonId,
      }));
      if (sanitizedEntries.length > 0) {
        await onImportEntries(sanitizedEntries);
      }
      const sanitizedMeasurements = sanitizeImportedMeasurements(rawMeasurements, activePersonId);
      if (sanitizedMeasurements.length > 0) {
        await onImportMeasurements(sanitizedMeasurements);
      }
      const sanitizedDiagnoses = sanitizeImportedDiagnoses(rawDiagnoses, activePersonId);
      if (sanitizedDiagnoses.length > 0) {
        await onImportDiagnoses(sanitizedDiagnoses);
      }
      const sanitizedMedications = sanitizeImportedMedications(rawMedications, activePersonId);
      if (sanitizedMedications.length > 0) {
        await onImportMedications(sanitizedMedications);
      }
      const sanitizedVaccinations = sanitizeImportedVaccinations(rawVaccinations, activePersonId);
      if (sanitizedVaccinations.length > 0) {
        await onImportVaccinations(sanitizedVaccinations);
      }
      const sanitizedCareVisits = sanitizeImportedCareVisits(rawCareVisits, activePersonId);
      if (sanitizedCareVisits.length > 0) {
        await onImportCareVisits(sanitizedCareVisits);
      }
      const sanitizedExercises = sanitizeImportedExercises(rawExercises, activePersonId);
      if (sanitizedExercises.length > 0) {
        await onImportExercises(sanitizedExercises);
      }
      const sanitizedReports = sanitizeImportedReports(rawReports, activePersonId);
      if (sanitizedReports.length > 0) {
        await onImportReports(sanitizedReports);
      }
      setPendingEncryptedEnvelope(null);
      setBackupImportPass('');
      const restoredCount =
        sanitizedEntries.length > 0
          ? sanitizedEntries.length
          : sanitizedMeasurements.length +
            sanitizedDiagnoses.length +
            sanitizedMedications.length +
            sanitizedVaccinations.length +
            sanitizedCareVisits.length +
            sanitizedExercises.length +
            sanitizedReports.length +
            sanitizedCustomParams.length +
            sanitizedCustomVaccines.length +
            sanitizedCustomExerciseTypes.length;
      setStatusNotice(t('vault.fbRestored', { count: restoredCount }));
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : t('vault.errReadFile'));
    }
  };

  return (
    <div className="space-y-6">
      <section className="neu-raised rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {t('vault.title')}
          </h1>
          <p className="mt-1 text-sm text-[var(--neu-ink-muted)]">
            {t('vault.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {vaultLockEnabled && (
            <button
              type="button"
              onClick={onLockVaultNow}
              className="neu-btn min-h-[46px] px-4 rounded-2xl text-xs font-bold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Lock className="w-4 h-4 shrink-0" />
              <span>{t('vault.lockNow')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onExportPDF}
            className="neu-cta min-h-[46px] px-5 rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <FileDown className="w-4 h-4 shrink-0" />
            <span>{t('app.exportGpVisitPdf')}</span>
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 Cols: Searchable Log Feed */}
        <div className="lg:col-span-8 space-y-4">
          <div className="neu-raised rounded-3xl p-4 sm:p-5">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--neu-ink-muted)] absolute start-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('vault.searchPh')}
                className="neu-inset w-full min-h-[46px] ps-11 pe-4 rounded-2xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
              />
            </div>

            {filteredEntries.length === 0 ? (
              <div className="mt-6 py-10 text-center text-sm text-[var(--neu-ink-muted)]">
                {entries.length === 0 ? t('vault.emptyVault') : t('vault.emptySearch')}
              </div>
            ) : (
              <div className="mt-5 divide-y divide-[var(--neu-divider)]">
                {filteredEntries.map((entry) => {
                  const timeStr = entry.timestamp ? formatTime(entry.timestamp) : '—';
                  const isConfirming = confirmDeleteId === entry.id;
                  return (
                    <article key={entry.id} className="py-4 first:pt-1 last:pb-1 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="font-mono-num font-bold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 shrink-0" />
                            <span>{entry.dateKey}</span>
                          </span>
                          <span aria-hidden="true" className="text-[var(--neu-ink-muted)]">·</span>
                          <span className="text-xs font-mono-num font-semibold text-[var(--neu-ink)] inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-[#0D7377] dark:text-teal-400 shrink-0" />
                            <span>{timeStr}</span>
                          </span>
                          <span aria-hidden="true" className="text-[var(--neu-ink-muted)]">·</span>
                          <span className="text-xs font-mono-num text-[var(--neu-ink-muted)]">
                            {entry.symptoms.length === 0
                              ? t('checkin.symptomFreeShort')
                              : `${entry.symptoms.length} ${entry.symptoms.length === 1 ? t('common.symptomSingular') : t('common.symptomPlural')}`}
                          </span>
                          {entry.sleepHours !== null && (
                            <>
                              <span aria-hidden="true" className="text-[var(--neu-ink-muted)]">·</span>
                              <span className="text-xs font-mono-num text-[var(--neu-ink-muted)]">
                                {t('checkin.sleepLabel')} {entry.sleepHours}h
                              </span>
                            </>
                          )}
                          {entry.stressLevel !== null && (
                            <>
                              <span aria-hidden="true" className="text-[var(--neu-ink-muted)]">·</span>
                              <span className="text-xs font-mono-num text-[var(--neu-ink-muted)]">
                                {t('checkin.stressLabel')} {entry.stressLevel}/5
                              </span>
                            </>
                          )}
                        </div>

                        {isConfirming ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="neu-btn min-h-[36px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
                            >
                              {t('common.cancel')}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleConfirmDelete(entry)}
                              className="min-h-[36px] px-3 rounded-xl text-xs font-bold bg-[#BE123C] text-white cursor-pointer"
                            >
                              {t('common.confirmDelete')}
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onEditEntry(entry)}
                              className="neu-btn min-h-[38px] px-3 rounded-xl text-xs font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>{t('common.edit')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(entry.id)}
                              aria-label={`${t('common.delete')} ${entry.dateKey} ${timeStr}`}
                              className="neu-btn min-h-[38px] px-3 rounded-xl text-xs font-semibold text-[#BE123C] dark:text-rose-400 inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{t('common.delete')}</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {entry.symptoms.length > 0 && (
                        <p className="text-sm text-[var(--neu-ink)]">
                          <strong className="font-semibold">{t('checkin.symptomsLabel')}:</strong>{' '}
                          {entry.symptoms
                            .map((s) => `${symptomLabel(s.id, s.label, overrides)} (${s.severity}/5)`)
                            .join(' · ')}
                        </p>
                      )}

                      {entry.triggers.length > 0 && (
                        <p className="text-xs text-[var(--neu-ink-muted)]">
                          <strong className="text-[var(--neu-ink)]">{t('checkin.contextTriggersLabel')}:</strong>{' '}
                          {entry.triggers
                            .map((tr) => triggerLabel(tr, triggerMap.get(tr) ?? tr, overrides))
                            .join(' · ')}
                        </p>
                      )}

                      {entry.reliefs && entry.reliefs.length > 0 && (
                        <p className="text-xs text-[var(--neu-ink-muted)]">
                          <strong className="text-[var(--neu-ink)]">{t('checkin.medReliefsLabel')}:</strong>{' '}
                          {entry.reliefs
                            .map((r) => `${reliefLabel(r.id, r.label, overrides)} (${outcomeLabel(r.outcome)})`)
                            .join(' · ')}
                        </p>
                      )}

                      {entry.notes && (
                        <p className="text-xs text-[var(--neu-ink-muted)] italic">
                          &ldquo;{entry.notes}&rdquo;
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right 4 Cols: Vault Security Lock + Encrypted Backups + Erase */}
        <aside className="lg:col-span-4 space-y-6">
          {/* PIN / Passphrase Lock Panel */}
          <section className="neu-raised rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                {vaultLockEnabled ? (
                  <Lock className="w-5 h-5 text-[#0D7377] dark:text-teal-400 shrink-0" />
                ) : (
                  <Unlock className="w-5 h-5 text-[var(--neu-ink-muted)] shrink-0" />
                )}
                <h2 className="text-base font-bold">{t('vault.pinTitle')}</h2>
              </div>
              <span className="text-xs font-semibold text-[#0D7377] dark:text-teal-300">
                {vaultLockEnabled ? t('vault.enabled') : t('vault.off')}
              </span>
            </div>

            <p className="text-xs text-[var(--neu-ink-muted)] leading-relaxed">
              {t('vault.pinDesc')}
            </p>

            {!vaultLockEnabled && !showLockSetup && (
              <button
                type="button"
                onClick={() => {
                  setShowLockSetup(true);
                  setErrorNotice(null);
                }}
                className="neu-btn w-full min-h-[44px] px-4 rounded-xl text-xs font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                <span>{t('vault.setPinBtn')}</span>
              </button>
            )}

            {showLockSetup && (
              <form onSubmit={(e) => void handleEnableLock(e)} className="neu-inset rounded-2xl p-3.5 space-y-2.5">
                <input
                  type="password"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  placeholder={t('vault.newPinPh')}
                  className="neu-raised-sm w-full min-h-[40px] px-3 rounded-xl text-xs bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
                />
                <input
                  type="password"
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  placeholder={t('vault.confirmPinPh')}
                  className="neu-raised-sm w-full min-h-[40px] px-3 rounded-xl text-xs bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
                />
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowLockSetup(false);
                      setNewPass('');
                      setConfirmPass('');
                    }}
                    className="neu-btn min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    {t('common.cancel')}
                  </button>
                  <button type="submit" className="neu-cta min-h-[38px] rounded-xl text-xs font-bold cursor-pointer">
                    {t('vault.enableLock')}
                  </button>
                </div>
              </form>
            )}

            {vaultLockEnabled && !showRemoveLock && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onLockVaultNow}
                  className="neu-cta min-h-[42px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{t('vault.lockShort')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowRemoveLock(true);
                    setErrorNotice(null);
                  }}
                  className="neu-btn min-h-[42px] px-3 rounded-xl text-xs font-semibold text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)] cursor-pointer"
                >
                  {t('vault.disableLock')}
                </button>
              </div>
            )}

            {vaultLockEnabled && showRemoveLock && (
              <form onSubmit={(e) => void handleDisableLock(e)} className="neu-inset rounded-2xl p-3.5 space-y-2.5">
                <input
                  type="password"
                  value={currentPassForRemove}
                  onChange={(e) => setCurrentPassForRemove(e.target.value)}
                  placeholder={t('vault.currentPinPh')}
                  className="neu-raised-sm w-full min-h-[40px] px-3 rounded-xl text-xs bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowRemoveLock(false);
                      setCurrentPassForRemove('');
                    }}
                    className="neu-btn min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="submit"
                    className="min-h-[38px] rounded-xl text-xs font-bold bg-[#BE123C] text-white cursor-pointer"
                  >
                    {t('vault.removeLock')}
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Local Storage & Encrypted Backups Panel */}
          <section className="neu-raised rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-[#0D7377] dark:text-teal-400 shrink-0" />
              <h2 className="text-base font-bold">{t('vault.backupsTitle')}</h2>
            </div>

            <div className="neu-inset rounded-2xl p-4 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[var(--neu-ink-muted)]">{t('vault.cipher')}</span>
                <span className="font-mono-num font-semibold text-[var(--neu-ink)]">
                  {vaultStats?.algorithm ?? 'AES-256-GCM'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--neu-ink-muted)]">{t('vault.encryptedRecords')}</span>
                <span className="font-mono-num font-semibold text-[var(--neu-ink)]">
                  {vaultStats?.encryptedRecordsCount ?? entries.length}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--neu-ink-muted)]">{t('vault.footprint')}</span>
                <span className="font-mono-num font-semibold text-[var(--neu-ink)]">
                  {vaultStats ? `${(vaultStats.estimatedBytes / 1024).toFixed(1)} KB` : '0.0 KB'}
                </span>
              </div>
            </div>

            {statusNotice && (
              <p role="status" className="text-xs font-medium text-[#0D7377] dark:text-teal-300">
                {statusNotice}
              </p>
            )}
            {errorNotice && (
              <p role="alert" className="text-xs font-semibold text-[#BE123C] dark:text-rose-400">
                {errorNotice}
              </p>
            )}

            {/* Password-encrypted .mhp export */}
            {!showEncryptedExport ? (
              <button
                type="button"
                onClick={() => {
                  setShowEncryptedExport(true);
                  setErrorNotice(null);
                }}
                disabled={
                  allEntriesForBackup.length === 0 &&
                  allMeasurementsForBackup.length === 0 &&
                  allDiagnosesForBackup.length === 0 &&
                  allMedicationsForBackup.length === 0 &&
                  allReportsForBackup.length === 0 &&
                  customParametersForBackup.length === 0
                }
                className="neu-btn w-full min-h-[44px] px-4 rounded-xl text-xs font-semibold text-[var(--neu-ink)] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4 text-[#0D7377] dark:text-teal-400" />
                <span>{t('vault.exportMhp')}</span>
              </button>
            ) : (
              <form
                onSubmit={(e) => void handleExportEncryptedBackup(e)}
                className="neu-inset rounded-2xl p-3.5 space-y-2.5"
              >
                <p className="text-[11px] font-semibold text-[var(--neu-ink)]">
                  {t('vault.exportPassHint')}
                </p>
                <input
                  type="password"
                  value={backupExportPass}
                  onChange={(e) => setBackupExportPass(e.target.value)}
                  placeholder={t('vault.backupPassPh')}
                  className="neu-raised-sm w-full min-h-[40px] px-3 rounded-xl text-xs bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
                />
                <input
                  type="password"
                  value={backupExportPassConfirm}
                  onChange={(e) => setBackupExportPassConfirm(e.target.value)}
                  placeholder={t('vault.confirmBackupPassPh')}
                  className="neu-raised-sm w-full min-h-[40px] px-3 rounded-xl text-xs bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowEncryptedExport(false);
                      setBackupExportPass('');
                      setBackupExportPassConfirm('');
                    }}
                    className="neu-btn min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    {t('common.cancel')}
                  </button>
                  <button type="submit" className="neu-cta min-h-[38px] rounded-xl text-xs font-bold cursor-pointer">
                    {t('vault.downloadMhp')}
                  </button>
                </div>
              </form>
            )}

            {/* Restore (.mhp encrypted or legacy .json) */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="neu-btn w-full min-h-[44px] px-4 rounded-xl text-xs font-semibold text-[var(--neu-ink)] inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>{t('vault.restoreBackup')}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".mhp,application/json"
              onChange={(e) => void handleFileChange(e)}
              className="sr-only"
            />

            {pendingEncryptedEnvelope && (
              <form
                onSubmit={(e) => void handleDecryptAndRestore(e)}
                className="neu-inset rounded-2xl p-3.5 space-y-2.5"
              >
                <p className="text-[11px] font-semibold text-[#0D7377] dark:text-teal-300">
                  {t('vault.detectedMhp')}
                </p>
                <input
                  type="password"
                  value={backupImportPass}
                  onChange={(e) => setBackupImportPass(e.target.value)}
                  placeholder={t('vault.enterBackupPassPh')}
                  className="neu-raised-sm w-full min-h-[40px] px-3 rounded-xl text-xs bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPendingEncryptedEnvelope(null);
                      setBackupImportPass('');
                    }}
                    className="neu-btn min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    {t('common.cancel')}
                  </button>
                  <button type="submit" className="neu-cta min-h-[38px] rounded-xl text-xs font-bold cursor-pointer">
                    {t('vault.decryptRestore')}
                  </button>
                </div>
              </form>
            )}

            <button
              type="button"
              onClick={() => {
                void onLoadSampleData().then(() =>
                  setStatusNotice(t('vault.fbSampleLoaded'))
                );
              }}
              className="neu-btn w-full min-h-[44px] px-4 rounded-xl text-xs font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Database className="w-4 h-4" />
              <span>{t('patterns.loadSample')}</span>
            </button>

            <div className="pt-4 border-t border-[var(--neu-divider)]">
              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  disabled={
                    allEntriesForBackup.length === 0 &&
                    allMeasurementsForBackup.length === 0 &&
                    allDiagnosesForBackup.length === 0 &&
                    allMedicationsForBackup.length === 0 &&
                    allReportsForBackup.length === 0
                  }
                  className="neu-btn w-full min-h-[44px] px-4 rounded-xl text-xs font-semibold text-[#BE123C] dark:text-rose-400 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{t('vault.eraseAllBtn')}</span>
                </button>
              ) : (
                <div className="neu-inset rounded-2xl p-3.5 space-y-3">
                  <div className="flex items-start gap-2 text-xs text-[#BE123C] dark:text-rose-400 font-semibold">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{t('vault.eraseConfirm')}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="neu-btn min-h-[40px] rounded-xl text-xs font-semibold text-[var(--neu-ink)] cursor-pointer"
                    >
                      {t('common.cancel')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void onClearAllData().then(() => {
                          setConfirmClear(false);
                          setStatusNotice(t('vault.fbErased'));
                        });
                      }}
                      className="min-h-[40px] rounded-xl text-xs font-bold bg-[#BE123C] text-white cursor-pointer"
                    >
                      {t('vault.yesEraseAll')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
};

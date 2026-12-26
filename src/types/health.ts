export type SymptomCategory = 'Head & Neuro' | 'Digestive' | 'Respiratory & Allergy' | 'Energy & Body';

export type ContextCategory = 'Sleep' | 'Food & Drink' | 'Environment' | 'Stress & Routine';

export type ReliefOutcome = 'helped' | 'partial' | 'no_effect';

export interface CatalogItem {
  id: string;
  label: string;
  category: SymptomCategory | ContextCategory | 'Relief';
  isCustom?: boolean;
}

export interface LoggedSymptom {
  id: string;
  label: string;
  severity: 1 | 2 | 3 | 4 | 5;
}

export interface LoggedRelief {
  id: string;
  label: string;
  outcome: ReliefOutcome;
}

export type PersonGender = '' | 'Female' | 'Male' | 'Non-binary' | 'Other' | 'Prefer not to say';

export interface PersonProfile {
  id: string;
  name: string;
  birthdate: string; // YYYY-MM-DD or ''
  gender: PersonGender;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface CheckInEntry {
  id: string;
  personId?: string;
  /** YYYY-MM-DD local calendar key */
  dateKey: string;
  timestamp: number;
  symptoms: LoggedSymptom[];
  triggers: string[]; // trigger IDs or labels
  reliefs?: LoggedRelief[];
  sleepHours: number | null;
  stressLevel: 1 | 2 | 3 | 4 | 5 | null;
  notes: string;
}

export interface CorrelationInsight {
  id: string;
  symptomId: string;
  symptomLabel: string;
  triggerIds: string[];
  triggerLabels: string[];
  lagType: 'same_day' | 'next_day' | 'two_days_later';
  coOccurrences: number;
  triggerOccurrences: number;
  totalDays: number;
  conditionalRate: number; // 0..100
  baselineRate: number; // 0..100
  lift: number; // ratio conditionalRate / baselineRate
  avgSeverityWithTrigger: number;
  baselineAvgSeverity: number;
  severityDelta: number; // positive means more severe with this trigger
  confidence: 'Strong' | 'Moderate' | 'Emerging';
  summaryText: string;
}

export interface DayOfWeekStat {
  dayIndex: number; // 0 Sun .. 6 Sat
  dayName: string;
  shortName: string;
  loggedDays: number;
  symptomDays: number;
  symptomRate: number; // 0..100
  avgPeakSeverity: number;
}

export interface SymptomSummaryStat {
  symptomId: string;
  label: string;
  count: number;
  avgSeverity: number;
  maxSeverity: number;
  frequencyPct: number;
  lastSeenDate: string;
}

export interface ReliefEffectivenessStat {
  reliefId: string;
  label: string;
  uses: number;
  helpedCount: number;
  partialCount: number;
  noEffectCount: number;
  helpedRate: number; // % where outcome === 'helped'
  anyBenefitRate: number; // % where outcome === 'helped' || 'partial'
  topSymptoms: string[];
  summaryText: string;
}

export type AdvisorProviderId =
  | 'openrouter'
  | 'openai'
  | 'anthropic'
  | 'mistral'
  | 'groq'
  | 'google'
  | 'custom';

export interface AdvisorConnectionProfile {
  id: string;
  label: string;
  provider: AdvisorProviderId;
  apiKey: string;
  model: string;
  baseUrl: string;
  lastTestedAt: number | null;
  lastTestSuccess: boolean | null;
  lastTestLatencyMs: number | null;
  lastTestMessage: string | null;
}

export interface AdvisorSettings {
  activeProfileId: string;
  provider: AdvisorProviderId;
  apiKey: string;
  model: string;
  baseUrl: string;
  lastTestedAt: number | null;
  lastTestSuccess: boolean | null;
  lastTestLatencyMs: number | null;
  lastTestMessage: string | null;
  savedProfiles: AdvisorConnectionProfile[];
}

export interface PossibleCause {
  name: string;
  category: string;
  matchStrength: 'High' | 'Moderate' | 'Low';
  explanation: string;
  matchingSymptoms: string[];
  matchingTriggers: string[];
}

export interface AdvisorFollowUp {
  id: string;
  createdAt: number;
  question: string;
  answer: string;
  provider: string;
  model: string;
}

export interface AdvisorReport {
  id: string;
  personId?: string;
  createdAt: number;
  model: string;
  provider: string;
  timeframeLabel: string;
  customDescription: string;
  summary: string;
  possibleCauses: PossibleCause[];
  redFlags: string[];
  gpQuestions: string[];
  lifestyleNotes: string[];
  disclaimer: string;
  followUps?: AdvisorFollowUp[];
}

export type ParameterCategory = 'Body' | 'Cardiovascular' | 'Blood & Labs' | 'Custom';

export type ParameterValueType = 'single' | 'blood_pressure';

export interface MeasurementParameter {
  id: string;
  /** Links custom vitals/lab parameters to a specific person's dossier */
  personId?: string;
  label: string;
  /** Optional clinical or personal description of what this vital/lab test measures */
  description?: string;
  category: ParameterCategory;
  valueType: ParameterValueType;
  defaultUnit: string;
  allowedUnits: string[];
  primaryLabel?: string;
  secondaryLabel?: string;
  normalMin?: number;
  normalMax?: number;
  secondaryNormalMin?: number;
  secondaryNormalMax?: number;
  normalRangeText?: string;
  isCustom?: boolean;
}

export interface MeasurementRecord {
  id: string;
  personId?: string;
  parameterId: string;
  parameterLabel: string;
  valueType: ParameterValueType;
  value: number;
  secondaryValue?: number;
  unit: string;
  /** YYYY-MM-DD local calendar key */
  dateKey: string;
  /** Registration timestamp in epoch ms (exact date + HH:MM) */
  timestamp: number;
  notes: string;
}

export type DiagnosisClinicianType = 'GP' | 'Specialist';

export type DiagnosisStatus = 'Active' | 'Managed' | 'Under Observation' | 'Resolved';

export interface DiagnosisRecord {
  id: string;
  personId?: string;
  condition: string;
  /** YYYY-MM-DD official diagnosis date */
  diagnosedDate: string;
  clinicianType: DiagnosisClinicianType;
  specialty: string;
  clinicianName: string;
  status: DiagnosisStatus;
  icdCode?: string;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface MedicationRecord {
  id: string;
  personId?: string;
  medicine: string;
  dosage: string;
  /** Daily frequency / doses schedule, e.g. "2× / day", "3 tablets daily" */
  dailyDoses?: string;
  /** YYYY-MM-DD start date */
  startDate: string;
  /** YYYY-MM-DD end date, or '' if ongoing */
  endDate: string;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface VaccineCatalogItem {
  id: string;
  name: string;
  description?: string;
  isCustom?: boolean;
}

export interface VaccineCatalogOverride {
  name: string;
  description?: string;
}

export interface VaccinationRecord {
  id: string;
  personId?: string;
  vaccineId: string;
  vaccineName: string;
  /** YYYY-MM-DD vaccination date */
  dateKey: string;
  /** HH:MM 24h vaccination time */
  time: string;
  /** Epoch ms combining dateKey + time */
  timestamp: number;
  /** Optional dose / booster label (e.g., "Dose 1", "Booster", "Annual") */
  doseNumber?: string;
  /** Optional manufacturer / brand / batch or lot number */
  batchNumber?: string;
  /** Optional clinic / doctor / location */
  location?: string;
  /** Optional YYYY-MM-DD next booster due date */
  nextDueDate?: string;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export type CareDiscipline = 'dental' | 'physio';

export interface CareVisitRecord {
  id: string;
  personId?: string;
  discipline: CareDiscipline;
  treatmentType: string;
  /** YYYY-MM-DD visit date */
  dateKey: string;
  /** HH:MM 24h visit time */
  time: string;
  /** Epoch ms combining dateKey + time */
  timestamp: number;
  /** Description of the dental or physiotherapy treatment */
  description: string;
  /** Optional practitioner / clinic name */
  providerName?: string;
  /** Optional YYYY-MM-DD next scheduled appointment */
  nextVisitDate?: string;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface ExerciseTypeItem {
  id: string;
  name: string;
  description?: string;
  isCustom?: boolean;
}

export interface ExerciseTypeOverride {
  name: string;
  description?: string;
}

export interface ExerciseRecord {
  id: string;
  personId?: string;
  exerciseTypeId: string;
  exerciseTypeName: string;
  /** YYYY-MM-DD exercise date */
  dateKey: string;
  /** HH:MM 24h exercise time */
  time: string;
  /** Epoch ms combining dateKey + time */
  timestamp: number;
  /** Hours part of duration (>= 0) */
  hours: number;
  /** Minutes part of duration (0..59) */
  minutes: number;
  /** Total duration in minutes (hours * 60 + minutes) */
  totalMinutes: number;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface CatalogItemOverride {
  label: string;
  category?: SymptomCategory | ContextCategory | 'Relief';
}

export type LanguageCode =
  | 'en'
  | 'nl'
  | 'de'
  | 'fr'
  | 'es'
  | 'pt'
  | 'it'
  | 'no'
  | 'sv'
  | 'fi'
  | 'da'
  | 'pl'
  | 'cs'
  | 'hu'
  | 'ja'
  | 'zh'
  | 'ko'
  | 'ar';

export interface AppPreferences {
  hasCompletedWalkthrough: boolean;
  darkMode: boolean;
  language: LanguageCode;
  persons: PersonProfile[];
  activePersonId: string;
  customSymptoms: CatalogItem[];
  customTriggers: CatalogItem[];
  customReliefs: CatalogItem[];
  editedCatalogItems?: Record<string, CatalogItemOverride>;
  hiddenCatalogIds?: string[];
  customParameters?: MeasurementParameter[];
  hiddenParameterIds?: string[];
  customVaccines?: VaccineCatalogItem[];
  vaccineOverrides?: Record<string, VaccineCatalogOverride>;
  hiddenVaccineIds?: string[];
  customExerciseTypes?: ExerciseTypeItem[];
  exerciseTypeOverrides?: Record<string, ExerciseTypeOverride>;
  hiddenExerciseTypeIds?: string[];
  advisor: AdvisorSettings;
}

export type NavTab =
  | 'checkin'
  | 'vitals'
  | 'diagnoses'
  | 'medications'
  | 'vaccinations'
  | 'care'
  | 'exercise'
  | 'patterns'
  | 'advisor'
  | 'history'
  | 'help';

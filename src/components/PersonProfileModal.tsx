import React, { useState } from 'react';
import {
  User,
  Users,
  UserPlus,
  Edit3,
  Trash2,
  X,
  Check,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Stethoscope,
  Pill,
  HeartPulse,
  Syringe,
  BriefcaseMedical,
  Dumbbell,
} from 'lucide-react';
import type { PersonGender, PersonProfile } from '../types/health';
import { DEFAULT_PERSON_ID, MAX_PERSONS } from '../lib/cryptoDb';
import { getTodayKey } from '../data/catalog';
import { useI18n } from '../i18n/I18nContext';

const GENDER_VALUES: PersonGender[] = [
  '',
  'Female',
  'Male',
  'Non-binary',
  'Other',
  'Prefer not to say',
];

export function computePersonAgeYears(birthdate: string): number | null {
  if (!birthdate) return null;
  const [y, m, d] = birthdate.split('-').map(Number);
  if (!y || !m || !d) return null;
  const today = new Date();
  let age = today.getFullYear() - y;
  const monthDiff = today.getMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < d)) {
    age -= 1;
  }
  return age >= 0 && age < 140 ? age : null;
}

interface ActivePersonBarProps {
  persons: PersonProfile[];
  activePerson: PersonProfile;
  diagnosesCount: number;
  isDiagnosesActive: boolean;
  medicationsCount: number;
  isMedicationsActive: boolean;
  vaccinationsCount: number;
  isVaccinationsActive: boolean;
  careVisitsCount: number;
  isCareActive: boolean;
  exercisesCount: number;
  isExerciseActive: boolean;
  onSelectPerson: (personId: string) => void;
  onOpenDiagnoses: () => void;
  onOpenMedications: () => void;
  onOpenVaccinations: () => void;
  onOpenCare: () => void;
  onOpenExercise: () => void;
  onOpenManager: () => void;
}

export const ActivePersonBar: React.FC<ActivePersonBarProps> = ({
  persons,
  activePerson,
  diagnosesCount,
  isDiagnosesActive,
  medicationsCount,
  isMedicationsActive,
  vaccinationsCount,
  isVaccinationsActive,
  careVisitsCount,
  isCareActive,
  exercisesCount,
  isExerciseActive,
  onSelectPerson,
  onOpenDiagnoses,
  onOpenMedications,
  onOpenVaccinations,
  onOpenCare,
  onOpenExercise,
  onOpenManager,
}) => {
  const { t, genderLabel, personName } = useI18n();
  const displayName = personName(activePerson.name, activePerson.id);
  const age = computePersonAgeYears(activePerson.birthdate);
  const metaParts = [
    activePerson.birthdate
      ? `${t('person.dobShort')} ${activePerson.birthdate}${age !== null ? ` (${age}${t('common.yShort')})` : ''}`
      : null,
    activePerson.gender ? genderLabel(activePerson.gender) : null,
  ].filter(Boolean);

  return (
    <div className="mb-5 neu-raised rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="neu-inset w-10 h-10 rounded-xl flex items-center justify-center text-[#0D7377] dark:text-teal-400 shrink-0">
          <User className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--neu-ink-muted)]">
              {t('person.activePerson')}
            </span>
            <span className="text-sm font-bold text-[var(--neu-ink)] truncate">
              {displayName}
            </span>
            {metaParts.length > 0 && (
              <span className="text-xs font-mono-num text-[var(--neu-ink-muted)]">
                · {metaParts.join(' · ')}
              </span>
            )}
          </div>
          {activePerson.notes ? (
            <p className="text-xs text-[var(--neu-ink-muted)] truncate max-w-xl mt-0.5">
              {activePerson.notes}
            </p>
          ) : (
            <p className="text-xs text-[var(--neu-ink-muted)] mt-0.5">
              {t('person.linkedHint', { name: displayName })}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {persons.length > 1 && (
          <select
            aria-label={t('person.switchAria')}
            value={activePerson.id}
            onChange={(e) => onSelectPerson(e.target.value)}
            className="neu-inset min-h-[40px] px-3 rounded-xl text-xs font-semibold text-[var(--neu-ink)] bg-transparent focus:outline-2 focus:outline-[#0D7377] cursor-pointer"
          >
            {persons.map((p) => (
              <option key={p.id} value={p.id}>
                {personName(p.name, p.id)}
              </option>
            ))}
          </select>
        )}

        <button
          type="button"
          onClick={onOpenDiagnoses}
          className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            isDiagnosesActive
              ? 'neu-btn-selected text-[#0D7377] dark:text-teal-300'
              : 'neu-btn text-[var(--neu-ink)]'
          }`}
        >
          <Stethoscope className="w-3.5 h-3.5 text-[#0D7377] dark:text-teal-400 shrink-0" />
          <span>{t('person.diagnosesBtn', { count: diagnosesCount })}</span>
        </button>

        <button
          type="button"
          onClick={onOpenMedications}
          className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            isMedicationsActive
              ? 'neu-btn-selected text-[#0D7377] dark:text-teal-300'
              : 'neu-btn text-[var(--neu-ink)]'
          }`}
        >
          <Pill className="w-3.5 h-3.5 text-[#0D7377] dark:text-teal-400 shrink-0" />
          <span>{t('person.medsBtn', { count: medicationsCount })}</span>
        </button>

        <button
          type="button"
          onClick={onOpenVaccinations}
          className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            isVaccinationsActive
              ? 'neu-btn-selected text-[#0D7377] dark:text-teal-300'
              : 'neu-btn text-[var(--neu-ink)]'
          }`}
        >
          <Syringe className="w-3.5 h-3.5 text-[#0D7377] dark:text-teal-400 shrink-0" />
          <span>{t('person.vacsBtn', { count: vaccinationsCount })}</span>
        </button>

        <button
          type="button"
          onClick={onOpenCare}
          className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            isCareActive
              ? 'neu-btn-selected text-[#0D7377] dark:text-teal-300'
              : 'neu-btn text-[var(--neu-ink)]'
          }`}
        >
          <BriefcaseMedical className="w-3.5 h-3.5 text-[#0D7377] dark:text-teal-400 shrink-0" />
          <span>{t('person.careBtn', { count: careVisitsCount })}</span>
        </button>

        <button
          type="button"
          onClick={onOpenExercise}
          className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            isExerciseActive
              ? 'neu-btn-selected text-[#0D7377] dark:text-teal-300'
              : 'neu-btn text-[var(--neu-ink)]'
          }`}
        >
          <Dumbbell className="w-3.5 h-3.5 text-[#0D7377] dark:text-teal-400 shrink-0" />
          <span>{t('person.exerciseBtn', { count: exercisesCount })}</span>
        </button>

        <button
          type="button"
          onClick={onOpenManager}
          className="neu-btn min-h-[40px] px-3.5 rounded-xl text-xs font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <Users className="w-3.5 h-3.5 shrink-0" />
          <span>{t('person.personsBtn', { count: persons.length, max: MAX_PERSONS })}</span>
        </button>
      </div>
    </div>
  );
};

interface PersonProfileModalProps {
  persons: PersonProfile[];
  activePersonId: string;
  getPersonRecordCounts: (personId: string) => {
    entries: number;
    measurements: number;
    diagnoses: number;
    medications: number;
    vaccinations: number;
    careVisits: number;
    exercises: number;
    reports: number;
  };
  onSelectPerson: (personId: string) => void;
  onOpenPersonDiagnoses: (personId: string) => void;
  onOpenPersonMedications: (personId: string) => void;
  onOpenPersonVaccinations?: (personId: string) => void;
  onOpenPersonCare?: (personId: string) => void;
  onOpenPersonExercise?: (personId: string) => void;
  onOpenPersonVitals?: (personId: string) => void;
  onSavePerson: (person: PersonProfile) => Promise<void>;
  onDeletePerson: (personId: string) => Promise<void>;
  onClose: () => void;
}

export const PersonProfileModal: React.FC<PersonProfileModalProps> = ({
  persons,
  activePersonId,
  getPersonRecordCounts,
  onSelectPerson,
  onOpenPersonDiagnoses,
  onOpenPersonMedications,
  onOpenPersonVaccinations,
  onOpenPersonCare,
  onOpenPersonExercise,
  onOpenPersonVitals,
  onSavePerson,
  onDeletePerson,
  onClose,
}) => {
  const { t, genderLabel, personName } = useI18n();
  const [mode, setMode] = useState<'list' | 'add' | 'edit'>('list');
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [birthdate, setBirthdate] = useState('');
  const [gender, setGender] = useState<PersonGender>('');
  const [notes, setNotes] = useState('');

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const atMaxLimit = persons.length >= MAX_PERSONS;
  const todayKey = getTodayKey();

  const openAddForm = () => {
    if (atMaxLimit) {
      setErrorMsg(t('person.errMaxLimit', { max: MAX_PERSONS }));
      return;
    }
    setEditingId(null);
    setName('');
    setBirthdate('');
    setGender('');
    setNotes('');
    setErrorMsg(null);
    setStatusMsg(null);
    setMode('add');
  };

  const openEditForm = (person: PersonProfile) => {
    setEditingId(person.id);
    setName(personName(person.name, person.id));
    setBirthdate(person.birthdate);
    setGender(person.gender);
    setNotes(person.notes);
    setErrorMsg(null);
    setStatusMsg(null);
    setMode('edit');
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    const cleanedName = name.trim();
    if (!cleanedName) {
      setErrorMsg(t('person.errNameRequired'));
      return;
    }

    if (mode === 'add' && atMaxLimit) {
      setErrorMsg(t('person.errMaxLimit', { max: MAX_PERSONS }));
      return;
    }

    const now = Date.now();
    const existing = editingId ? persons.find((p) => p.id === editingId) : null;
    const isUnchangedDefaultName =
      existing?.id === DEFAULT_PERSON_ID &&
      existing.name === 'Primary Profile' &&
      cleanedName === personName(existing.name, existing.id);
    const storedName = isUnchangedDefaultName ? 'Primary Profile' : cleanedName.slice(0, 60);

    const profile: PersonProfile = {
      id: existing ? existing.id : `person_${now}_${Math.random().toString(36).slice(2, 6)}`,
      name: storedName,
      birthdate: birthdate.trim(),
      gender,
      notes: notes.trim().slice(0, 500),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    setSaving(true);
    try {
      await onSavePerson(profile);
      setMode('list');
      setEditingId(null);
      const displaySavedName = personName(profile.name, profile.id);
      setStatusMsg(
        existing
          ? t('person.statusUpdated', { name: displaySavedName })
          : t('person.statusAdded', { name: displaySavedName })
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('person.errSave'));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async (person: PersonProfile) => {
    setErrorMsg(null);
    setStatusMsg(null);
    if (persons.length <= 1) {
      setErrorMsg(t('person.errMinOne'));
      setConfirmDeleteId(null);
      return;
    }
    try {
      await onDeletePerson(person.id);
      setConfirmDeleteId(null);
      setStatusMsg(t('person.statusDeleted', { name: personName(person.name, person.id) }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('person.errDelete'));
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('person.modalTitle', { count: persons.length, max: MAX_PERSONS })}
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="neu-raised rounded-3xl w-full max-w-2xl p-5 sm:p-7 space-y-5 my-auto max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Users className="w-5 h-5 text-[#0D7377] dark:text-teal-400" />
              <span>{t('person.modalTitle', { count: persons.length, max: MAX_PERSONS })}</span>
            </h2>
            <p className="text-xs text-[var(--neu-ink-muted)] mt-1">
              {t('person.modalSubtitle', { max: MAX_PERSONS })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="neu-btn min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {statusMsg && (
          <div role="status" className="neu-inset rounded-2xl p-3 flex items-center gap-2 text-xs font-semibold text-[#0D7377] dark:text-teal-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div role="alert" className="neu-inset rounded-2xl p-3 flex items-start gap-2 text-xs font-semibold text-[#BE123C] dark:text-rose-400">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {mode === 'list' ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--neu-ink-muted)]">
                {t('person.tapToSwitch')}
              </span>
              <button
                type="button"
                disabled={atMaxLimit}
                onClick={openAddForm}
                className="neu-cta min-h-[42px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <UserPlus className="w-4 h-4" />
                <span>
                  {atMaxLimit
                    ? t('person.limitReached', { max: MAX_PERSONS })
                    : t('person.addPerson')}
                </span>
              </button>
            </div>

            <div className="space-y-3">
              {persons.map((person) => {
                const isActive = person.id === activePersonId;
                const displayName = personName(person.name, person.id);
                const age = computePersonAgeYears(person.birthdate);
                const counts = getPersonRecordCounts(person.id);
                const isConfirming = confirmDeleteId === person.id;
                return (
                  <div
                    key={person.id}
                    className={`rounded-2xl p-4 space-y-2.5 transition-all ${
                      isActive ? 'neu-btn-selected' : 'neu-inset'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectPerson(person.id);
                          onClose();
                        }}
                        className="flex-1 text-start min-w-0 cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[var(--neu-ink)]">
                            {displayName}
                          </span>
                          {isActive && (
                            <span className="text-[11px] font-bold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" />
                              {t('common.active')}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-mono-num text-[var(--neu-ink-muted)] mt-1">
                          {person.birthdate
                            ? `${t('person.birthdateValue', { date: person.birthdate })}${age !== null ? ` (${age} ${t('common.yrs')})` : ''}`
                            : t('person.birthdateNotSet')}
                          {person.gender ? ` · ${genderLabel(person.gender)}` : ''}
                        </p>
                        {person.notes && (
                          <p className="text-xs text-[var(--neu-ink-muted)] mt-1 line-clamp-2">
                            {person.notes}
                          </p>
                        )}
                        <p className="text-[11px] font-mono-num text-[var(--neu-ink-muted)] mt-1.5">
                          {t('person.linkedSummary', {
                            entries: counts.entries,
                            measurements: counts.measurements,
                            diagnoses: counts.diagnoses,
                            medications: counts.medications,
                            reports: counts.reports,
                          })}
                          {counts.vaccinations > 0 ? ` · ${t('person.vacsBtn', { count: counts.vaccinations })}` : ''}
                          {counts.careVisits > 0 ? ` · ${t('person.careBtn', { count: counts.careVisits })}` : ''}
                          {counts.exercises > 0 ? ` · ${t('person.exerciseBtn', { count: counts.exercises })}` : ''}
                        </p>
                      </button>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {onOpenPersonVitals && (
                          <button
                            type="button"
                            onClick={() => {
                              onOpenPersonVitals(person.id);
                              onClose();
                            }}
                            className="neu-btn min-h-[36px] px-2.5 rounded-xl text-xs font-semibold text-[var(--neu-ink)] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <HeartPulse className="w-3.5 h-3.5 text-[#0D7377] dark:text-teal-400" />
                            <span>{t('nav.vitals')}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onOpenPersonDiagnoses(person.id);
                            onClose();
                          }}
                          className="neu-btn min-h-[36px] px-2.5 rounded-xl text-xs font-semibold text-[var(--neu-ink)] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Stethoscope className="w-3.5 h-3.5 text-[#0D7377] dark:text-teal-400" />
                          <span>{t('person.diagnosesShort')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onOpenPersonMedications(person.id);
                            onClose();
                          }}
                          className="neu-btn min-h-[36px] px-2.5 rounded-xl text-xs font-semibold text-[var(--neu-ink)] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pill className="w-3.5 h-3.5 text-[#0D7377] dark:text-teal-400" />
                          <span>{t('person.medsShort')}</span>
                        </button>
                        {onOpenPersonVaccinations && (
                          <button
                            type="button"
                            onClick={() => {
                              onOpenPersonVaccinations(person.id);
                              onClose();
                            }}
                            className="neu-btn min-h-[36px] px-2.5 rounded-xl text-xs font-semibold text-[var(--neu-ink)] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Syringe className="w-3.5 h-3.5 text-[#0D7377] dark:text-teal-400" />
                            <span>{t('person.vacsShort')}</span>
                          </button>
                        )}
                        {onOpenPersonCare && (
                          <button
                            type="button"
                            onClick={() => {
                              onOpenPersonCare(person.id);
                              onClose();
                            }}
                            className="neu-btn min-h-[36px] px-2.5 rounded-xl text-xs font-semibold text-[var(--neu-ink)] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <BriefcaseMedical className="w-3.5 h-3.5 text-[#0D7377] dark:text-teal-400" />
                            <span>{t('person.careShort')}</span>
                          </button>
                        )}
                        {onOpenPersonExercise && (
                          <button
                            type="button"
                            onClick={() => {
                              onOpenPersonExercise(person.id);
                              onClose();
                            }}
                            className="neu-btn min-h-[36px] px-2.5 rounded-xl text-xs font-semibold text-[var(--neu-ink)] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Dumbbell className="w-3.5 h-3.5 text-[#0D7377] dark:text-teal-400" />
                            <span>{t('person.exerciseShort')}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditForm(person)}
                          className="neu-btn min-h-[36px] px-2.5 rounded-xl text-xs font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>{t('common.edit')}</span>
                        </button>
                        {persons.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(person.id)}
                            aria-label={`${t('common.delete')} ${displayName}`}
                            className="neu-btn min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[#BE123C] dark:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {isConfirming && (
                      <div className="pt-2.5 border-t border-[var(--neu-divider)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#BE123C] dark:text-rose-400">
                          {t('person.deleteConfirm', {
                            name: displayName,
                            entries: counts.entries,
                            measurements: counts.measurements,
                            diagnoses: counts.diagnoses,
                            medications: counts.medications,
                            reports: counts.reports,
                          })}
                        </p>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="neu-btn min-h-[36px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
                          >
                            {t('common.cancel')}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleConfirmDelete(person)}
                            className="min-h-[36px] px-3 rounded-xl text-xs font-bold bg-[#BE123C] text-white cursor-pointer"
                          >
                            {t('person.yesDeleteAll')}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmitForm(e)} className="space-y-4">
            <h3 className="text-base font-bold">
              {mode === 'add' ? t('person.registerNew') : t('person.editDetails')}
            </h3>

            <div>
              <label htmlFor="person-name" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
                {t('person.fullNameLabel')}
              </label>
              <input
                id="person-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('person.fullNamePlaceholder')}
                maxLength={60}
                className="neu-inset w-full min-h-[44px] px-4 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="person-dob" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
                  {t('person.birthdate')}
                </label>
                <div className="neu-inset min-h-[44px] px-3 rounded-xl flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
                  <input
                    id="person-dob"
                    type="date"
                    max={todayKey}
                    value={birthdate}
                    onChange={(e) => setBirthdate(e.target.value)}
                    className="w-full bg-transparent text-sm font-mono-num text-[var(--neu-ink)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="person-gender" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
                  {t('person.genderLabel')}
                </label>
                <select
                  id="person-gender"
                  value={gender}
                  onChange={(e) => setGender(e.target.value as PersonGender)}
                  className="neu-inset w-full min-h-[44px] px-3.5 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
                >
                  {GENDER_VALUES.map((val) => (
                    <option key={val || 'none'} value={val}>
                      {genderLabel(val)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="person-notes" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
                {t('person.notesLabel')}
              </label>
              <textarea
                id="person-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('person.notesPlaceholder')}
                maxLength={500}
                className="neu-inset w-full rounded-2xl p-3.5 text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] resize-y focus:outline-2 focus:outline-[#0D7377]"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setMode('list');
                  setErrorMsg(null);
                }}
                className="neu-btn min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="neu-cta min-h-[44px] px-5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {saving
                  ? t('common.saving')
                  : mode === 'add'
                    ? t('person.addPerson')
                    : t('person.saveChanges')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pill,
  Calendar,
  Edit3,
  Trash2,
  Plus,
  Search,
  CheckCircle2,
  AlertCircle,
  X,
  FileDown,
  Clock,
  User,
} from 'lucide-react';
import type { MedicationRecord, PersonProfile } from '../types/health';
import { getTodayKey } from '../data/catalog';
import { useI18n } from '../i18n/I18nContext';

type MedFilterMode = 'all' | 'active' | 'ended';

export function isMedicationActive(med: MedicationRecord, todayKey: string): boolean {
  if (!med.endDate) return true;
  return med.endDate >= todayKey;
}

export function formatMedicationDoseSummary(med: Pick<MedicationRecord, 'dosage' | 'dailyDoses'>): string {
  return [med.dosage?.trim(), med.dailyDoses?.trim()].filter(Boolean).join(' · ');
}

interface MedicationsViewProps {
  persons: PersonProfile[];
  activePerson: PersonProfile;
  onSelectPerson: (personId: string) => void;
  medications: MedicationRecord[];
  onSaveMedication: (med: MedicationRecord) => Promise<void>;
  onDeleteMedication: (id: string) => Promise<void>;
  onExportPDF: () => void;
  prefillMedicine?: string | null;
  onClearPrefill?: () => void;
}

const DAILY_DOSE_PRESET_KEYS = [
  'meds.dose1x',
  'meds.dose2x',
  'meds.dose3x',
  'meds.dose4x',
  'meds.doseAsNeeded',
] as const;

export const MedicationsView: React.FC<MedicationsViewProps> = ({
  persons,
  activePerson,
  onSelectPerson,
  medications,
  onSaveMedication,
  onDeleteMedication,
  onExportPDF,
  prefillMedicine,
  onClearPrefill,
}) => {
  const { t, personName } = useI18n();
  const displayPersonName = personName(activePerson.name, activePerson.id);
  const todayKey = getTodayKey();
  const formRef = useRef<HTMLFormElement>(null);
  const dosageInputRef = useRef<HTMLInputElement>(null);

  const [targetPersonId, setTargetPersonId] = useState<string>(activePerson.id);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [medicine, setMedicine] = useState('');
  const [dosage, setDosage] = useState('');
  const [dailyDoses, setDailyDoses] = useState('');
  const [startDate, setStartDate] = useState(todayKey);
  const [endDate, setEndDate] = useState('');
  const [notes, setNotes] = useState('');

  const [filterMode, setFilterMode] = useState<MedFilterMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const editingIdRef = useRef<string | null>(null);
  editingIdRef.current = editingId;

  // Keep selected person in sync when active person changes externally;
  // only clear draft fields if an existing record was being edited.
  useEffect(() => {
    setTargetPersonId(activePerson.id);
    setConfirmDeleteId(null);
    setErrorMsg(null);
    if (editingIdRef.current) {
      setEditingId(null);
      setMedicine('');
      setDosage('');
      setDailyDoses('');
      setStartDate(getTodayKey());
      setEndDate('');
      setNotes('');
      setStatusMsg(null);
    }
  }, [activePerson.id]);

  // Prefill medicine name when navigating from Check-In "Medication & Relief Taken"
  useEffect(() => {
    if (!prefillMedicine) return;
    setEditingId(null);
    setTargetPersonId(activePerson.id);
    setMedicine(prefillMedicine);
    setStartDate((cur) => cur || getTodayKey());
    setErrorMsg(null);
    setStatusMsg(null);
    onClearPrefill?.();
    requestAnimationFrame(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      dosageInputRef.current?.focus();
    });
  }, [prefillMedicine, activePerson.id, onClearPrefill]);

  const targetPerson = useMemo(
    () => persons.find((p) => p.id === targetPersonId) ?? activePerson,
    [persons, targetPersonId, activePerson]
  );
  const targetPersonDisplayName = personName(targetPerson.name, targetPerson.id);

  const counts = useMemo(() => {
    let active = 0;
    let ended = 0;
    for (const m of medications) {
      if (isMedicationActive(m, todayKey)) active += 1;
      else ended += 1;
    }
    return { total: medications.length, active, ended };
  }, [medications, todayKey]);

  const filteredMedications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return medications.filter((m) => {
      const ongoing = isMedicationActive(m, todayKey);
      if (filterMode === 'active' && !ongoing) return false;
      if (filterMode === 'ended' && ongoing) return false;
      if (!q) return true;
      const localizedStatus = ongoing
        ? m.endDate
          ? t('meds.statusScheduled')
          : t('meds.statusOngoing')
        : t('common.completed');
      return (
        m.medicine.toLowerCase().includes(q) ||
        m.dosage.toLowerCase().includes(q) ||
        (m.dailyDoses ?? '').toLowerCase().includes(q) ||
        m.startDate.includes(q) ||
        m.endDate.includes(q) ||
        localizedStatus.toLowerCase().includes(q) ||
        m.notes.toLowerCase().includes(q)
      );
    });
  }, [medications, filterMode, searchQuery, todayKey, t]);

  const resetForm = () => {
    setEditingId(null);
    setMedicine('');
    setDosage('');
    setDailyDoses('');
    setStartDate(getTodayKey());
    setEndDate('');
    setNotes('');
    setErrorMsg(null);
  };

  const handlePersonChange = (nextPersonId: string) => {
    setTargetPersonId(nextPersonId);
    setErrorMsg(null);
    if (!editingId && nextPersonId !== activePerson.id) {
      onSelectPerson(nextPersonId);
    }
  };

  const handleStartEdit = (record: MedicationRecord) => {
    setEditingId(record.id);
    setTargetPersonId(record.personId ?? activePerson.id);
    setMedicine(record.medicine);
    setDosage(record.dosage);
    setDailyDoses(record.dailyDoses ?? '');
    setStartDate(record.startDate || todayKey);
    setEndDate(record.endDate || '');
    setNotes(record.notes);
    setConfirmDeleteId(null);
    setErrorMsg(null);
    setStatusMsg(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    const cleanedMedicine = medicine.trim();
    if (!cleanedMedicine) {
      setErrorMsg(t('meds.errName'));
      return;
    }

    const cleanedDosage = dosage.trim();
    const cleanedDailyDoses = dailyDoses.trim();
    if (!cleanedDosage && !cleanedDailyDoses) {
      setErrorMsg(t('meds.errDosage'));
      return;
    }

    const cleanedStart = startDate.trim();
    if (!cleanedStart) {
      setErrorMsg(t('meds.errStart'));
      return;
    }

    const cleanedEnd = endDate.trim();
    if (cleanedEnd && cleanedEnd < cleanedStart) {
      setErrorMsg(t('meds.errEndBeforeStart'));
      return;
    }

    const now = Date.now();
    const existing = editingId ? medications.find((m) => m.id === editingId) : null;
    const assignedPersonId = targetPersonId || activePerson.id;

    const record: MedicationRecord = {
      id: existing ? existing.id : `med_${now}_${Math.random().toString(36).slice(2, 6)}`,
      personId: assignedPersonId,
      medicine: cleanedMedicine.slice(0, 120),
      dosage: cleanedDosage.slice(0, 100),
      dailyDoses: cleanedDailyDoses.slice(0, 100),
      startDate: cleanedStart,
      endDate: cleanedEnd,
      notes: notes.trim().slice(0, 600),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    setSaving(true);
    try {
      await onSaveMedication(record);
      if (assignedPersonId !== activePerson.id) {
        onSelectPerson(assignedPersonId);
      }
      const doseSummary = formatMedicationDoseSummary(record);
      setStatusMsg(
        existing
          ? t('meds.fbUpdated', { name: record.medicine, dosage: doseSummary })
          : t('meds.fbSaved', { name: record.medicine, person: targetPersonDisplayName })
      );
      resetForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('checkin.errSave'));
    } finally {
      setSaving(false);
    }
  };

  const handleMarkEndedToday = async (record: MedicationRecord) => {
    setErrorMsg(null);
    setStatusMsg(null);
    const endKey = todayKey < record.startDate ? record.startDate : todayKey;
    try {
      await onSaveMedication({
        ...record,
        endDate: endKey,
        updatedAt: Date.now(),
      });
      setStatusMsg(t('meds.fbEnded', { name: record.medicine, date: endKey }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('checkin.errSave'));
    }
  };

  const handleConfirmDelete = async (record: MedicationRecord) => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await onDeleteMedication(record.id);
      if (editingId === record.id) {
        resetForm();
      }
      setConfirmDeleteId(null);
      setStatusMsg(t('meds.fbDeleted', { name: record.medicine }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('checkin.errSave'));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="neu-raised rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {t('meds.title')}
          </h1>
          <p className="mt-1 text-sm text-[var(--neu-ink-muted)]">
            {t('meds.subtitle')} <strong className="text-[var(--neu-ink)]">{displayPersonName}</strong>
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-mono-num text-[var(--neu-ink-muted)]">
            <span>{t('diag.countsTotal', { count: counts.total })}</span>
            <span aria-hidden="true">·</span>
            <span>{t('meds.countsActive', { count: counts.active })}</span>
            <span aria-hidden="true">·</span>
            <span>{t('meds.countsEnded', { count: counts.ended })}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onExportPDF}
            className="neu-cta min-h-[44px] px-4 rounded-2xl text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <FileDown className="w-4 h-4 shrink-0" />
            <span>{t('app.exportGpPdf')}</span>
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 5 Cols: Add / Edit Medicine Form */}
        <form
          ref={formRef}
          onSubmit={(e) => void handleSubmit(e)}
          className="lg:col-span-5 neu-raised rounded-3xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Pill className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
              <span>{editingId ? t('meds.editTitle') : t('meds.registerTitle')}</span>
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="neu-btn min-h-[36px] px-2.5 rounded-xl text-xs font-semibold text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)] inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>{t('common.cancel')}</span>
              </button>
            )}
          </div>

          {statusMsg && (
            <div
              role="status"
              className="neu-inset rounded-2xl p-3 flex items-center gap-2 text-xs font-semibold text-[#0D7377] dark:text-teal-300"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="neu-inset rounded-2xl p-3 flex items-start gap-2 text-xs font-semibold text-[#BE123C] dark:text-rose-400"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Person / Dossier Selector */}
          <div>
            <label htmlFor="med-person" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
              {t('meds.personLabel')}
            </label>
            <div className="neu-inset min-h-[44px] px-3 rounded-xl flex items-center gap-2">
              <User className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
              <select
                id="med-person"
                value={targetPersonId}
                onChange={(e) => handlePersonChange(e.target.value)}
                className="w-full bg-transparent text-sm font-semibold text-[var(--neu-ink)] focus:outline-none cursor-pointer"
              >
                {persons.map((p) => (
                  <option key={p.id} value={p.id}>
                    {personName(p.name, p.id)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="med-name" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
              {t('meds.nameLabel')}
            </label>
            <input
              id="med-name"
              type="text"
              required
              value={medicine}
              onChange={(e) => setMedicine(e.target.value)}
              placeholder={t('meds.namePh')}
              maxLength={120}
              className="neu-inset w-full min-h-[44px] px-3.5 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
            />
          </div>

          <div>
            <label htmlFor="med-dosage" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
              {t('meds.dosageLabel')}
            </label>
            <input
              ref={dosageInputRef}
              id="med-dosage"
              type="text"
              value={dosage}
              onChange={(e) => setDosage(e.target.value)}
              placeholder={t('meds.dosagePh')}
              maxLength={100}
              className="neu-inset w-full min-h-[44px] px-3.5 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
            />
          </div>

          {/* Daily Doses (Frequency) */}
          <div className="space-y-2">
            <label htmlFor="med-daily-doses" className="block text-xs font-semibold text-[var(--neu-ink-muted)]">
              {t('meds.dailyDosesLabel')}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {DAILY_DOSE_PRESET_KEYS.map((presetKey) => {
                const label = t(presetKey);
                const selected = dailyDoses.trim().toLowerCase() === label.toLowerCase();
                return (
                  <button
                    key={presetKey}
                    type="button"
                    onClick={() => setDailyDoses(selected ? '' : label)}
                    aria-pressed={selected}
                    className={`min-h-[34px] px-2.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-all ${
                      selected
                        ? 'neu-btn-selected text-[#0D7377] dark:text-teal-300'
                        : 'neu-btn text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <input
              id="med-daily-doses"
              type="text"
              value={dailyDoses}
              onChange={(e) => setDailyDoses(e.target.value)}
              placeholder={t('meds.dailyDosesPh')}
              maxLength={100}
              className="neu-inset w-full min-h-[44px] px-3.5 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="med-start" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
                {t('meds.startDateLabel')}
              </label>
              <div className="neu-inset min-h-[44px] px-3 rounded-xl flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
                <input
                  id="med-start"
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full bg-transparent text-sm font-mono-num text-[var(--neu-ink)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="med-end" className="text-xs font-semibold text-[var(--neu-ink-muted)]">
                  {t('meds.endDateLabel')}
                </label>
                {endDate && (
                  <button
                    type="button"
                    onClick={() => setEndDate('')}
                    className="text-[11px] font-semibold text-[#0D7377] dark:text-teal-300 hover:underline cursor-pointer"
                  >
                    {t('common.clear')}
                  </button>
                )}
              </div>
              <div className="neu-inset min-h-[44px] px-3 rounded-xl flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[var(--neu-ink-muted)] shrink-0" />
                <input
                  id="med-end"
                  type="date"
                  min={startDate || undefined}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full bg-transparent text-sm font-mono-num text-[var(--neu-ink)] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="med-notes" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
              {t('meds.notesLabel')}
            </label>
            <textarea
              id="med-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t('meds.notesPh')}
              maxLength={600}
              className="neu-inset w-full rounded-2xl p-3.5 text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] resize-y focus:outline-2 focus:outline-[#0D7377]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="neu-cta w-full min-h-[48px] px-5 rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>
              {saving
                ? t('common.encryptingSaving')
                : editingId
                  ? t('meds.updateBtn')
                  : t('meds.saveBtn')}
            </span>
          </button>

          <p className="text-[11px] text-[var(--neu-ink-muted)] leading-relaxed">
            {t('meds.storageNote', { name: targetPersonDisplayName })}
          </p>
        </form>

        {/* Right 7 Cols: Searchable & Filterable Saved Medications List */}
        <section className="lg:col-span-7 neu-raised rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">
                {t('meds.savedTitle', { name: displayPersonName })}
              </h2>
              <p className="text-xs text-[var(--neu-ink-muted)] mt-0.5">
                {t('meds.savedSub')}
              </p>
            </div>

            <div className="neu-inset rounded-xl p-1 flex items-center gap-1 overflow-x-auto">
              {([
                { key: 'all', label: t('meds.tabAll', { count: counts.total }) },
                { key: 'active', label: t('meds.tabActive', { count: counts.active }) },
                { key: 'ended', label: t('meds.tabPast', { count: counts.ended }) },
              ] as const).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilterMode(tab.key)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    filterMode === tab.key
                      ? 'neu-cta text-white'
                      : 'text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[var(--neu-ink-muted)] absolute start-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('meds.searchPh')}
              className="neu-inset w-full min-h-[44px] ps-11 pe-4 rounded-2xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
            />
          </div>

          {filteredMedications.length === 0 ? (
            <div className="neu-inset rounded-2xl py-10 px-6 text-center space-y-2">
              <p className="text-sm font-semibold text-[var(--neu-ink)]">
                {medications.length === 0
                  ? t('meds.emptyTitle', { name: displayPersonName })
                  : t('meds.emptySearchTitle')}
              </p>
              <p className="text-xs text-[var(--neu-ink-muted)] max-w-md mx-auto">
                {medications.length === 0
                  ? t('meds.emptyBody')
                  : t('diag.emptySearchBody')}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--neu-divider)]">
              {filteredMedications.map((record) => {
                const ongoing = isMedicationActive(record, todayKey);
                const isEditing = editingId === record.id;
                const isConfirming = confirmDeleteId === record.id;
                const doseSummary = formatMedicationDoseSummary(record);

                return (
                  <article
                    key={record.id}
                    className={`py-4 first:pt-1 last:pb-1 space-y-2 ${isEditing ? 'opacity-95' : ''}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <h3 className="text-base font-bold text-[var(--neu-ink)]">
                            {record.medicine}
                          </h3>
                          {doseSummary && (
                            <>
                              <span aria-hidden="true" className="text-[var(--neu-ink-muted)]">·</span>
                              <span className="text-sm font-semibold text-[#0D7377] dark:text-teal-300">
                                {doseSummary}
                              </span>
                            </>
                          )}
                          <span aria-hidden="true" className="text-[var(--neu-ink-muted)]">·</span>
                          <span
                            className={`text-xs font-bold ${
                              ongoing
                                ? 'text-[#0D7377] dark:text-teal-300'
                                : 'text-[var(--neu-ink-muted)]'
                            }`}
                          >
                            {ongoing
                              ? record.endDate
                                ? t('meds.statusScheduled')
                                : t('meds.statusOngoing')
                              : t('common.completed')}
                          </span>
                          {isEditing && (
                            <span className="text-xs font-semibold text-[#B45309] dark:text-amber-300">
                              ({t('common.editing')})
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono-num text-[var(--neu-ink-muted)]">
                          <span className="inline-flex items-center gap-1 text-[var(--neu-ink)] font-semibold">
                            <Calendar className="w-3.5 h-3.5 text-[#0D7377] dark:text-teal-400 shrink-0" />
                            <span>{t('meds.startPrefix', { date: record.startDate })}</span>
                          </span>
                          <span aria-hidden="true">→</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            <span>{t('meds.endPrefix', { date: record.endDate || t('common.ongoing') })}</span>
                          </span>
                        </div>

                        {record.notes && (
                          <p className="text-xs sm:text-sm text-[var(--neu-ink-muted)] leading-relaxed pt-1">
                            {record.notes}
                          </p>
                        )}
                      </div>

                      {isConfirming ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="neu-btn min-h-[38px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
                          >
                            {t('common.cancel')}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleConfirmDelete(record)}
                            className="min-h-[38px] px-3 rounded-xl text-xs font-bold bg-[#BE123C] text-white cursor-pointer"
                          >
                            {t('common.confirmDelete')}
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {ongoing && !record.endDate && (
                            <button
                              type="button"
                              onClick={() => void handleMarkEndedToday(record)}
                              className="neu-btn min-h-[38px] px-3 rounded-xl text-xs font-semibold text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)] cursor-pointer whitespace-nowrap"
                            >
                              {t('meds.endToday')}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleStartEdit(record)}
                            className="neu-btn min-h-[38px] px-3 rounded-xl text-xs font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{t('common.edit')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(record.id)}
                            aria-label={`${t('common.delete')} ${record.medicine}`}
                            className="neu-btn min-h-[38px] px-3 rounded-xl text-xs font-semibold text-[#BE123C] dark:text-rose-400 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{t('common.delete')}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

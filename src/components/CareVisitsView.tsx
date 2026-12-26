import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BriefcaseMedical,
  Calendar,
  Clock,
  Edit3,
  Trash2,
  Plus,
  Search,
  CheckCircle2,
  AlertCircle,
  X,
  FileDown,
  User,
  Building2,
  Bell,
  Activity,
  Sparkles,
} from 'lucide-react';
import type {
  CareDiscipline,
  CareVisitRecord,
  PersonProfile,
} from '../types/health';
import { getTodayKey } from '../data/catalog';
import { combineDateAndTime, getCurrentTimeHHMM } from '../data/vaccines';
import {
  DENTAL_TREATMENT_PRESET_KEYS,
  PHYSIO_TREATMENT_PRESET_KEYS,
} from '../data/careAndExercise';
import { useI18n } from '../i18n/I18nContext';

type CareFilterTab = 'all' | 'dental' | 'physio';

interface CareVisitsViewProps {
  persons: PersonProfile[];
  activePerson: PersonProfile;
  onSelectPerson: (personId: string) => void;
  careVisits: CareVisitRecord[];
  onSaveCareVisit: (record: CareVisitRecord) => Promise<void>;
  onDeleteCareVisit: (id: string) => Promise<void>;
  onExportPDF: () => void;
}

export const CareVisitsView: React.FC<CareVisitsViewProps> = ({
  persons,
  activePerson,
  onSelectPerson,
  careVisits,
  onSaveCareVisit,
  onDeleteCareVisit,
  onExportPDF,
}) => {
  const { t, personName } = useI18n();
  const displayPersonName = personName(activePerson.name, activePerson.id);
  const todayKey = getTodayKey();
  const formRef = useRef<HTMLFormElement>(null);

  const [targetPersonId, setTargetPersonId] = useState<string>(activePerson.id);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [discipline, setDiscipline] = useState<CareDiscipline>('dental');
  const [treatmentType, setTreatmentType] = useState<string>('');
  const [dateKey, setDateKey] = useState<string>(todayKey);
  const [time, setTime] = useState<string>(() => getCurrentTimeHHMM());
  const [description, setDescription] = useState<string>('');
  const [providerName, setProviderName] = useState<string>('');
  const [nextVisitDate, setNextVisitDate] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [filterTab, setFilterTab] = useState<CareFilterTab>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const editingIdRef = useRef<string | null>(null);
  editingIdRef.current = editingId;

  useEffect(() => {
    setTargetPersonId(activePerson.id);
    setConfirmDeleteId(null);
    setErrorMsg(null);
    if (editingIdRef.current) {
      setEditingId(null);
      setDiscipline('dental');
      setTreatmentType('');
      setDateKey(getTodayKey());
      setTime(getCurrentTimeHHMM());
      setDescription('');
      setProviderName('');
      setNextVisitDate('');
      setNotes('');
      setStatusMsg(null);
    }
  }, [activePerson.id]);

  const targetPerson = useMemo(
    () => persons.find((p) => p.id === targetPersonId) ?? activePerson,
    [persons, targetPersonId, activePerson]
  );
  const targetPersonDisplayName = personName(targetPerson.name, targetPerson.id);

  const counts = useMemo(() => {
    let dental = 0;
    let physio = 0;
    for (const v of careVisits) {
      if (v.discipline === 'dental') dental += 1;
      else physio += 1;
    }
    return {
      total: careVisits.length,
      dental,
      physio,
    };
  }, [careVisits]);

  const presetKeys =
    discipline === 'dental' ? DENTAL_TREATMENT_PRESET_KEYS : PHYSIO_TREATMENT_PRESET_KEYS;

  const filteredVisits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return careVisits.filter((rec) => {
      if (filterTab !== 'all' && rec.discipline !== filterTab) return false;
      if (!q) return true;
      const discLabel = rec.discipline === 'dental' ? t('care.dental') : t('care.physio');
      return (
        rec.treatmentType.toLowerCase().includes(q) ||
        rec.description.toLowerCase().includes(q) ||
        discLabel.toLowerCase().includes(q) ||
        rec.dateKey.includes(q) ||
        rec.time.includes(q) ||
        (rec.providerName ?? '').toLowerCase().includes(q) ||
        (rec.nextVisitDate ?? '').includes(q) ||
        rec.notes.toLowerCase().includes(q)
      );
    });
  }, [careVisits, filterTab, searchQuery, t]);

  const resetForm = (keepDiscipline?: CareDiscipline) => {
    setEditingId(null);
    if (keepDiscipline) setDiscipline(keepDiscipline);
    setTreatmentType('');
    setDateKey(getTodayKey());
    setTime(getCurrentTimeHHMM());
    setDescription('');
    setProviderName('');
    setNextVisitDate('');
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

  const handleStartEdit = (rec: CareVisitRecord) => {
    setEditingId(rec.id);
    setTargetPersonId(rec.personId ?? activePerson.id);
    setDiscipline(rec.discipline);
    setTreatmentType(rec.treatmentType);
    setDateKey(rec.dateKey || todayKey);
    setTime(rec.time || '09:00');
    setDescription(rec.description ?? '');
    setProviderName(rec.providerName ?? '');
    setNextVisitDate(rec.nextVisitDate ?? '');
    setNotes(rec.notes ?? '');
    setConfirmDeleteId(null);
    setErrorMsg(null);
    setStatusMsg(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    const cleanedType = treatmentType.trim();
    if (!cleanedType) {
      setErrorMsg(t('care.errType'));
      return;
    }

    const cleanedDate = dateKey.trim();
    if (!cleanedDate) {
      setErrorMsg(t('care.errDate'));
      return;
    }

    const cleanedDesc = description.trim();
    if (!cleanedDesc) {
      setErrorMsg(t('care.errDesc'));
      return;
    }

    const cleanedTime = time.trim() || '09:00';
    const cleanedNextVisit = nextVisitDate.trim();
    if (cleanedNextVisit && cleanedNextVisit < cleanedDate) {
      setErrorMsg(t('care.errNextBeforeDate'));
      return;
    }

    const existing = editingId ? careVisits.find((v) => v.id === editingId) : null;
    const now = Date.now();
    const assignedPersonId = targetPersonId || activePerson.id;

    const record: CareVisitRecord = {
      id: existing ? existing.id : `care_${now}_${Math.random().toString(36).slice(2, 6)}`,
      personId: assignedPersonId,
      discipline,
      treatmentType: cleanedType.slice(0, 120),
      dateKey: cleanedDate,
      time: cleanedTime,
      timestamp: combineDateAndTime(cleanedDate, cleanedTime),
      description: cleanedDesc.slice(0, 1000),
      providerName: providerName.trim().slice(0, 120),
      nextVisitDate: cleanedNextVisit,
      notes: notes.trim().slice(0, 600),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    setSaving(true);
    try {
      await onSaveCareVisit(record);
      if (assignedPersonId !== activePerson.id) {
        onSelectPerson(assignedPersonId);
      }
      setStatusMsg(
        existing
          ? t('care.fbUpdated', {
              type: record.treatmentType,
              date: `${record.dateKey} ${record.time}`,
            })
          : t('care.fbSaved', {
              type: record.treatmentType,
              person: targetPersonDisplayName,
            })
      );
      resetForm(discipline);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('checkin.errSave'));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async (rec: CareVisitRecord) => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await onDeleteCareVisit(rec.id);
      if (editingId === rec.id) resetForm(discipline);
      setConfirmDeleteId(null);
      setStatusMsg(t('care.fbDeleted', { type: rec.treatmentType }));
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
            {t('care.title')}
          </h1>
          <p className="mt-1 text-sm text-[var(--neu-ink-muted)]">
            {t('care.subtitle')}{' '}
            <strong className="text-[var(--neu-ink)]">{displayPersonName}</strong>
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-mono-num text-[var(--neu-ink-muted)]">
            <span>{t('care.countsTotal', { count: counts.total })}</span>
            <span aria-hidden="true">·</span>
            <span>{t('care.countsDental', { count: counts.dental })}</span>
            <span aria-hidden="true">·</span>
            <span>{t('care.countsPhysio', { count: counts.physio })}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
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
        {/* Left 5 Cols: Register / Edit Form */}
        <form
          ref={formRef}
          onSubmit={(e) => void handleSubmit(e)}
          className="lg:col-span-5 neu-raised rounded-3xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold flex items-center gap-2">
              <BriefcaseMedical className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
              <span>{editingId ? t('care.editTitle') : t('care.registerTitle')}</span>
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={() => resetForm()}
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

          {/* Person Selector */}
          <div>
            <label
              htmlFor="care-person"
              className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5"
            >
              {t('meds.personLabel')}
            </label>
            <div className="neu-inset min-h-[44px] px-3 rounded-xl flex items-center gap-2">
              <User className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
              <select
                id="care-person"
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

          {/* Discipline Toggle: Dental Care vs Physiotherapy */}
          <div>
            <span className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
              {t('care.disciplineLabel')}
            </span>
            <div className="neu-inset rounded-2xl p-1.5 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setDiscipline('dental')}
                aria-pressed={discipline === 'dental'}
                className={`min-h-[42px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  discipline === 'dental'
                    ? 'neu-cta text-white'
                    : 'text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>{t('care.dental')}</span>
              </button>
              <button
                type="button"
                onClick={() => setDiscipline('physio')}
                aria-pressed={discipline === 'physio'}
                className={`min-h-[42px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  discipline === 'physio'
                    ? 'neu-cta text-white'
                    : 'text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)]'
                }`}
              >
                <Activity className="w-3.5 h-3.5 shrink-0" />
                <span>{t('care.physio')}</span>
              </button>
            </div>
          </div>

          {/* Treatment Type + Quick Presets */}
          <div className="space-y-2">
            <label
              htmlFor="care-type"
              className="block text-xs font-semibold text-[var(--neu-ink-muted)]"
            >
              {t('care.typeLabel')}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {presetKeys.map((key) => {
                const label = t(key);
                const selected = treatmentType.trim().toLowerCase() === label.toLowerCase();
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTreatmentType(selected ? '' : label)}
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
              id="care-type"
              type="text"
              required
              value={treatmentType}
              onChange={(e) => setTreatmentType(e.target.value)}
              placeholder={
                discipline === 'dental' ? t('care.typeDentalPh') : t('care.typePhysioPh')
              }
              maxLength={120}
              className="neu-inset w-full min-h-[44px] px-3.5 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
            />
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="care-date"
                className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5"
              >
                {t('care.dateLabel')}
              </label>
              <div className="neu-inset min-h-[44px] px-3 rounded-xl flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
                <input
                  id="care-date"
                  type="date"
                  required
                  value={dateKey}
                  onChange={(e) => setDateKey(e.target.value)}
                  className="w-full bg-transparent text-sm font-mono-num text-[var(--neu-ink)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="care-time"
                  className="text-xs font-semibold text-[var(--neu-ink-muted)]"
                >
                  {t('care.timeLabel')}
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setDateKey(getTodayKey());
                    setTime(getCurrentTimeHHMM());
                  }}
                  className="text-[11px] font-semibold text-[#0D7377] dark:text-teal-300 hover:underline cursor-pointer"
                >
                  {t('common.now')}
                </button>
              </div>
              <div className="neu-inset min-h-[44px] px-3 rounded-xl flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
                <input
                  id="care-time"
                  type="time"
                  required
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full bg-transparent text-sm font-mono-num text-[var(--neu-ink)] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Description of Treatment (Required) */}
          <div>
            <label
              htmlFor="care-desc"
              className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5"
            >
              {t('care.descLabel')}
            </label>
            <textarea
              id="care-desc"
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('care.descPh')}
              maxLength={1000}
              className="neu-inset w-full rounded-2xl p-3.5 text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] resize-y focus:outline-2 focus:outline-[#0D7377]"
            />
          </div>

          {/* Provider & Next Appointment */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="care-provider"
                className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5"
              >
                {t('care.providerLabel')}
              </label>
              <input
                id="care-provider"
                type="text"
                value={providerName}
                onChange={(e) => setProviderName(e.target.value)}
                placeholder={t('care.providerPh')}
                maxLength={120}
                className="neu-inset w-full min-h-[44px] px-3.5 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="care-next-visit"
                  className="text-xs font-semibold text-[var(--neu-ink-muted)]"
                >
                  {t('care.nextVisitLabel')}
                </label>
                {nextVisitDate && (
                  <button
                    type="button"
                    onClick={() => setNextVisitDate('')}
                    className="text-[11px] font-semibold text-[#0D7377] dark:text-teal-300 hover:underline cursor-pointer"
                  >
                    {t('common.clear')}
                  </button>
                )}
              </div>
              <div className="neu-inset min-h-[44px] px-3 rounded-xl flex items-center gap-2">
                <Bell className="w-4 h-4 text-[var(--neu-ink-muted)] shrink-0" />
                <input
                  id="care-next-visit"
                  type="date"
                  min={dateKey || undefined}
                  value={nextVisitDate}
                  onChange={(e) => setNextVisitDate(e.target.value)}
                  className="w-full bg-transparent text-sm font-mono-num text-[var(--neu-ink)] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Additional Notes */}
          <div>
            <label
              htmlFor="care-notes"
              className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5"
            >
              {t('care.notesLabel')}
            </label>
            <textarea
              id="care-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t('care.notesPh')}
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
                  ? t('care.updateBtn')
                  : t('care.saveBtn')}
            </span>
          </button>

          <p className="text-[11px] text-[var(--neu-ink-muted)] leading-relaxed">
            {t('care.storageNote', { name: targetPersonDisplayName })}
          </p>
        </form>

        {/* Right 7 Cols: Saved Dental & Physio Visits List */}
        <section className="lg:col-span-7 neu-raised rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">
                {t('care.savedTitle', { name: displayPersonName })}
              </h2>
              <p className="text-xs text-[var(--neu-ink-muted)] mt-0.5">
                {t('care.savedSub')}
              </p>
            </div>

            <div className="neu-inset rounded-xl p-1 flex items-center gap-1 overflow-x-auto">
              {(
                [
                  { key: 'all', label: t('care.tabAll', { count: counts.total }) },
                  { key: 'dental', label: t('care.tabDental', { count: counts.dental }) },
                  { key: 'physio', label: t('care.tabPhysio', { count: counts.physio }) },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilterTab(tab.key)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    filterTab === tab.key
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
              placeholder={t('care.searchPh')}
              className="neu-inset w-full min-h-[44px] ps-11 pe-4 rounded-2xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
            />
          </div>

          {filteredVisits.length === 0 ? (
            <div className="neu-inset rounded-2xl py-10 px-6 text-center space-y-2">
              <p className="text-sm font-semibold text-[var(--neu-ink)]">
                {careVisits.length === 0
                  ? t('care.emptyTitle', { name: displayPersonName })
                  : t('care.emptySearchTitle')}
              </p>
              <p className="text-xs text-[var(--neu-ink-muted)] max-w-md mx-auto">
                {careVisits.length === 0
                  ? t('care.emptyBody')
                  : t('diag.emptySearchBody')}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--neu-divider)]">
              {filteredVisits.map((rec) => {
                const isEditing = editingId === rec.id;
                const isConfirming = confirmDeleteId === rec.id;
                const isDental = rec.discipline === 'dental';
                const isUpcoming = Boolean(rec.nextVisitDate && rec.nextVisitDate >= todayKey);

                return (
                  <article
                    key={rec.id}
                    className={`py-4 first:pt-1 last:pb-1 space-y-2 ${isEditing ? 'opacity-95' : ''}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span
                            className={`text-[11px] font-bold uppercase tracking-wider ${
                              isDental
                                ? 'text-[#0D7377] dark:text-teal-300'
                                : 'text-[#6D28D9] dark:text-violet-300'
                            }`}
                          >
                            {isDental ? t('care.dental') : t('care.physio')}
                          </span>
                          <span aria-hidden="true" className="text-[var(--neu-ink-muted)]">
                            ·
                          </span>
                          <h3 className="text-base font-bold text-[var(--neu-ink)]">
                            {rec.treatmentType}
                          </h3>
                          {isEditing && (
                            <span className="text-xs font-semibold text-[#B45309] dark:text-amber-300">
                              ({t('common.editing')})
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono-num text-[var(--neu-ink-muted)]">
                          <span className="inline-flex items-center gap-1 text-[var(--neu-ink)] font-semibold">
                            <Calendar className="w-3.5 h-3.5 text-[#0D7377] dark:text-teal-400 shrink-0" />
                            <span>{rec.dateKey}</span>
                          </span>
                          <span className="inline-flex items-center gap-1 text-[var(--neu-ink)] font-semibold">
                            <Clock className="w-3.5 h-3.5 text-[#0D7377] dark:text-teal-400 shrink-0" />
                            <span>{rec.time}</span>
                          </span>
                          {rec.providerName && (
                            <span className="inline-flex items-center gap-1 font-sans">
                              <Building2 className="w-3.5 h-3.5 shrink-0" />
                              <span>{rec.providerName}</span>
                            </span>
                          )}
                          {rec.nextVisitDate && (
                            <span
                              className={`inline-flex items-center gap-1 ${
                                isUpcoming
                                  ? 'text-[#0D7377] dark:text-teal-300 font-semibold'
                                  : ''
                              }`}
                            >
                              <Bell className="w-3.5 h-3.5 shrink-0" />
                              <span>{t('care.nextVisitShort', { date: rec.nextVisitDate })}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {isConfirming ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="neu-btn min-h-[36px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
                          >
                            {t('common.cancel')}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleConfirmDelete(rec)}
                            className="min-h-[36px] px-3 rounded-xl text-xs font-bold bg-[#BE123C] text-white cursor-pointer"
                          >
                            {t('common.confirmDelete')}
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleStartEdit(rec)}
                            aria-label={`${t('common.edit')} ${rec.treatmentType}`}
                            className="neu-btn min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[#0D7377] dark:text-teal-300 cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(rec.id)}
                            aria-label={`${t('common.delete')} ${rec.treatmentType}`}
                            className="neu-btn min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[#BE123C] dark:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>

                    <p className="text-sm text-[var(--neu-ink)] leading-relaxed whitespace-pre-wrap">
                      {rec.description}
                    </p>

                    {rec.notes && (
                      <p className="text-xs text-[var(--neu-ink-muted)] leading-relaxed whitespace-pre-wrap">
                        <strong className="text-[var(--neu-ink)]">{t('common.notes')}:</strong>{' '}
                        {rec.notes}
                      </p>
                    )}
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

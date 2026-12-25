import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Stethoscope,
  Calendar,
  Edit3,
  Trash2,
  Plus,
  Search,
  CheckCircle2,
  AlertCircle,
  X,
  FileDown,
  Building2,
} from 'lucide-react';
import type {
  DiagnosisClinicianType,
  DiagnosisRecord,
  DiagnosisStatus,
  PersonProfile,
} from '../types/health';
import { getTodayKey } from '../data/catalog';
import { useI18n } from '../i18n/I18nContext';

const SPECIALTY_PRESETS = [
  'Cardiology',
  'Neurology',
  'Internal Medicine',
  'Endocrinology',
  'Dermatology',
  'Allergology & Immunology',
  'Gastroenterology',
  'Pulmonology',
  'Rheumatology',
  'Orthopedics',
  'Psychiatry',
  'ENT (Otolaryngology)',
  'Ophthalmology',
  'Gynecology',
  'Urology',
  'Oncology',
  'Pediatrics',
  'Other',
];

const STATUS_OPTIONS: DiagnosisStatus[] = [
  'Active',
  'Managed',
  'Under Observation',
  'Resolved',
];

type FilterMode = 'all' | 'GP' | 'Specialist' | 'active';

interface DiagnosesViewProps {
  activePerson: PersonProfile;
  diagnoses: DiagnosisRecord[];
  onSaveDiagnosis: (diagnosis: DiagnosisRecord) => Promise<void>;
  onDeleteDiagnosis: (id: string) => Promise<void>;
  onExportPDF: () => void;
}

export const DiagnosesView: React.FC<DiagnosesViewProps> = ({
  activePerson,
  diagnoses,
  onSaveDiagnosis,
  onDeleteDiagnosis,
  onExportPDF,
}) => {
  const { t, statusLabel, specialtyLabel, personName } = useI18n();
  const displayPersonName = personName(activePerson.name, activePerson.id);
  const todayKey = getTodayKey();
  const formRef = useRef<HTMLFormElement>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [condition, setCondition] = useState('');
  const [diagnosedDate, setDiagnosedDate] = useState(todayKey);
  const [clinicianType, setClinicianType] = useState<DiagnosisClinicianType>('GP');
  const [specialtyPreset, setSpecialtyPreset] = useState('Cardiology');
  const [customSpecialty, setCustomSpecialty] = useState('');
  const [clinicianName, setClinicianName] = useState('');
  const [status, setStatus] = useState<DiagnosisStatus>('Active');
  const [icdCode, setIcdCode] = useState('');
  const [notes, setNotes] = useState('');

  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Reset form cleanly whenever the user switches to a different person
  useEffect(() => {
    setEditingId(null);
    setCondition('');
    setDiagnosedDate(getTodayKey());
    setClinicianType('GP');
    setSpecialtyPreset('Cardiology');
    setCustomSpecialty('');
    setClinicianName('');
    setStatus('Active');
    setIcdCode('');
    setNotes('');
    setConfirmDeleteId(null);
    setStatusMsg(null);
    setErrorMsg(null);
  }, [activePerson.id]);

  const counts = useMemo(() => {
    let gp = 0;
    let specialist = 0;
    let activeOrManaged = 0;
    for (const d of diagnoses) {
      if (d.clinicianType === 'Specialist') specialist += 1;
      else gp += 1;
      if (d.status === 'Active' || d.status === 'Managed' || d.status === 'Under Observation') {
        activeOrManaged += 1;
      }
    }
    return { total: diagnoses.length, gp, specialist, activeOrManaged };
  }, [diagnoses]);

  const filteredDiagnoses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return diagnoses.filter((d) => {
      if (filterMode === 'GP' && d.clinicianType !== 'GP') return false;
      if (filterMode === 'Specialist' && d.clinicianType !== 'Specialist') return false;
      if (filterMode === 'active' && d.status === 'Resolved') return false;
      if (!q) return true;
      const localizedClinician =
        d.clinicianType === 'Specialist' ? t('diag.specialistShort') : t('diag.gpLabel');
      const localizedSpecialty = specialtyLabel(d.specialty || 'Specialist');
      const localizedStatus = statusLabel(d.status);
      return (
        d.condition.toLowerCase().includes(q) ||
        d.diagnosedDate.includes(q) ||
        d.clinicianType.toLowerCase().includes(q) ||
        localizedClinician.toLowerCase().includes(q) ||
        d.specialty.toLowerCase().includes(q) ||
        localizedSpecialty.toLowerCase().includes(q) ||
        d.clinicianName.toLowerCase().includes(q) ||
        (d.icdCode ?? '').toLowerCase().includes(q) ||
        d.status.toLowerCase().includes(q) ||
        localizedStatus.toLowerCase().includes(q) ||
        d.notes.toLowerCase().includes(q)
      );
    });
  }, [diagnoses, filterMode, searchQuery, statusLabel, specialtyLabel, t]);

  const resetForm = () => {
    setEditingId(null);
    setCondition('');
    setDiagnosedDate(getTodayKey());
    setClinicianType('GP');
    setSpecialtyPreset('Cardiology');
    setCustomSpecialty('');
    setClinicianName('');
    setStatus('Active');
    setIcdCode('');
    setNotes('');
    setErrorMsg(null);
  };

  const handleStartEdit = (record: DiagnosisRecord) => {
    setEditingId(record.id);
    setCondition(record.condition);
    setDiagnosedDate(record.diagnosedDate || todayKey);
    setClinicianType(record.clinicianType);
    if (record.clinicianType === 'Specialist') {
      if (SPECIALTY_PRESETS.includes(record.specialty)) {
        setSpecialtyPreset(record.specialty);
        setCustomSpecialty('');
      } else {
        setSpecialtyPreset('Other');
        setCustomSpecialty(record.specialty);
      }
    } else {
      setSpecialtyPreset('Cardiology');
      setCustomSpecialty('');
    }
    setClinicianName(record.clinicianName);
    setStatus(record.status);
    setIcdCode(record.icdCode ?? '');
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

    const cleanedCondition = condition.trim();
    if (!cleanedCondition) {
      setErrorMsg(t('diag.errCondition'));
      return;
    }

    const cleanedDate = diagnosedDate.trim();
    if (!cleanedDate) {
      setErrorMsg(t('diag.errDate'));
      return;
    }

    const resolvedSpecialty =
      clinicianType === 'Specialist'
        ? (specialtyPreset === 'Other' ? customSpecialty.trim() : specialtyPreset) || 'Specialist'
        : 'General Practice';

    const now = Date.now();
    const existing = editingId ? diagnoses.find((d) => d.id === editingId) : null;

    const record: DiagnosisRecord = {
      id: existing ? existing.id : `diag_${now}_${Math.random().toString(36).slice(2, 6)}`,
      personId: existing?.personId ?? activePerson.id,
      condition: cleanedCondition.slice(0, 120),
      diagnosedDate: cleanedDate,
      clinicianType,
      specialty: resolvedSpecialty.slice(0, 80),
      clinicianName: clinicianName.trim().slice(0, 100),
      status,
      icdCode: icdCode.trim().slice(0, 24) || undefined,
      notes: notes.trim().slice(0, 600),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    setSaving(true);
    try {
      await onSaveDiagnosis(record);
      setStatusMsg(
        existing
          ? t('diag.fbUpdated', { condition: record.condition, date: record.diagnosedDate })
          : t('diag.fbSaved', { condition: record.condition, name: displayPersonName })
      );
      resetForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('checkin.errSave'));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async (record: DiagnosisRecord) => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await onDeleteDiagnosis(record.id);
      if (editingId === record.id) {
        resetForm();
      }
      setConfirmDeleteId(null);
      setStatusMsg(t('diag.fbDeleted', { condition: record.condition, date: record.diagnosedDate }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('checkin.errSave'));
    }
  };

  const statusTextClass = (st: DiagnosisStatus) => {
    if (st === 'Active') return 'text-[#BE123C] dark:text-rose-400';
    if (st === 'Managed') return 'text-[#0D7377] dark:text-teal-300';
    if (st === 'Under Observation') return 'text-[#B45309] dark:text-amber-300';
    return 'text-[var(--neu-ink-muted)]';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="neu-raised rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {t('diag.title')}
          </h1>
          <p className="mt-1 text-sm text-[var(--neu-ink-muted)]">
            {t('diag.subtitle')} <strong className="text-[var(--neu-ink)]">{displayPersonName}</strong>
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-mono-num text-[var(--neu-ink-muted)]">
            <span>{t('diag.countsTotal', { count: counts.total })}</span>
            <span aria-hidden="true">·</span>
            <span>{t('diag.countsGp', { count: counts.gp })}</span>
            <span aria-hidden="true">·</span>
            <span>{t('diag.countsSpec', { count: counts.specialist })}</span>
            <span aria-hidden="true">·</span>
            <span>{t('diag.countsOngoing', { count: counts.activeOrManaged })}</span>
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
        {/* Left 5 Cols: Add / Edit Diagnosis Form */}
        <form
          ref={formRef}
          onSubmit={(e) => void handleSubmit(e)}
          className="lg:col-span-5 neu-raised rounded-3xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
              <span>{editingId ? t('diag.editTitle') : t('diag.registerTitle')}</span>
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

          <div>
            <label htmlFor="diag-condition" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
              {t('diag.conditionLabel')}
            </label>
            <input
              id="diag-condition"
              type="text"
              required
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
              placeholder={t('diag.conditionPh')}
              maxLength={120}
              className="neu-inset w-full min-h-[44px] px-3.5 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="diag-date" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
                {t('diag.dateLabel')}
              </label>
              <div className="neu-inset min-h-[44px] px-3 rounded-xl flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
                <input
                  id="diag-date"
                  type="date"
                  required
                  max={todayKey}
                  value={diagnosedDate}
                  onChange={(e) => setDiagnosedDate(e.target.value)}
                  className="w-full bg-transparent text-sm font-mono-num text-[var(--neu-ink)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="diag-status" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
                {t('diag.statusLabel')}
              </label>
              <select
                id="diag-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as DiagnosisStatus)}
                className="neu-inset w-full min-h-[44px] px-3 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {statusLabel(opt)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
              {t('diag.diagnosedBy')}
            </span>
            <div className="neu-inset rounded-xl p-1 grid grid-cols-2 gap-1.5">
              {([
                { value: 'GP', label: t('diag.gpLabel') },
                { value: 'Specialist', label: t('diag.specialistLabel') },
              ] as const).map((opt) => {
                const active = clinicianType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setClinicianType(opt.value)}
                    className={`min-h-[42px] px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'neu-cta text-white'
                        : 'text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {clinicianType === 'Specialist' && (
            <div className="space-y-3">
              <div>
                <label htmlFor="diag-specialty" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
                  {t('diag.specialtyLabel')}
                </label>
                <select
                  id="diag-specialty"
                  value={specialtyPreset}
                  onChange={(e) => setSpecialtyPreset(e.target.value)}
                  className="neu-inset w-full min-h-[44px] px-3.5 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
                >
                  {SPECIALTY_PRESETS.map((sp) => (
                    <option key={sp} value={sp}>
                      {specialtyLabel(sp)}
                    </option>
                  ))}
                </select>
              </div>

              {specialtyPreset === 'Other' && (
                <div>
                  <label htmlFor="diag-custom-specialty" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
                    {t('diag.specifySpecialty')}
                  </label>
                  <input
                    id="diag-custom-specialty"
                    type="text"
                    value={customSpecialty}
                    onChange={(e) => setCustomSpecialty(e.target.value)}
                    placeholder={t('diag.specifySpecialtyPh')}
                    maxLength={80}
                    className="neu-inset w-full min-h-[44px] px-3.5 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
                  />
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="diag-clinician" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
                {t('diag.clinicianLabel')}
              </label>
              <div className="neu-inset min-h-[44px] px-3 rounded-xl flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[var(--neu-ink-muted)] shrink-0" />
                <input
                  id="diag-clinician"
                  type="text"
                  value={clinicianName}
                  onChange={(e) => setClinicianName(e.target.value)}
                  placeholder={clinicianType === 'GP' ? t('diag.clinicianPhGp') : t('diag.clinicianPhSpec')}
                  maxLength={100}
                  className="w-full bg-transparent text-sm text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="diag-icd" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
                {t('diag.icdLabel')}
              </label>
              <input
                id="diag-icd"
                type="text"
                value={icdCode}
                onChange={(e) => setIcdCode(e.target.value)}
                placeholder="G43.0"
                maxLength={24}
                className="neu-inset w-full min-h-[44px] px-3 rounded-xl text-sm font-mono-num bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="diag-notes" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
              {t('diag.notesLabel')}
            </label>
            <textarea
              id="diag-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t('diag.notesPh')}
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
                  ? t('diag.updateBtn')
                  : t('diag.saveBtn')}
            </span>
          </button>

          <p className="text-[11px] text-[var(--neu-ink-muted)] leading-relaxed">
            {t('diag.storageNote', { name: displayPersonName })}
          </p>
        </form>

        {/* Right 7 Cols: Searchable & Filterable Saved Diagnoses List */}
        <section className="lg:col-span-7 neu-raised rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">
                {t('diag.savedTitle', { name: displayPersonName })}
              </h2>
              <p className="text-xs text-[var(--neu-ink-muted)] mt-0.5">
                {t('diag.savedSub')}
              </p>
            </div>

            <div className="neu-inset rounded-xl p-1 flex items-center gap-1 overflow-x-auto">
              {([
                { key: 'all', label: `${t('common.all')} (${counts.total})` },
                { key: 'GP', label: `${t('diag.gpShort')} (${counts.gp})` },
                { key: 'Specialist', label: `${t('diag.specialistShort')} (${counts.specialist})` },
                { key: 'active', label: t('common.ongoing') },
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
              placeholder={t('diag.searchPh')}
              className="neu-inset w-full min-h-[44px] ps-11 pe-4 rounded-2xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
            />
          </div>

          {filteredDiagnoses.length === 0 ? (
            <div className="neu-inset rounded-2xl py-10 px-6 text-center space-y-2">
              <p className="text-sm font-semibold text-[var(--neu-ink)]">
                {diagnoses.length === 0
                  ? t('diag.emptyTitle', { name: displayPersonName })
                  : t('diag.emptySearchTitle')}
              </p>
              <p className="text-xs text-[var(--neu-ink-muted)] max-w-md mx-auto">
                {diagnoses.length === 0
                  ? t('diag.emptyBody')
                  : t('diag.emptySearchBody')}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--neu-divider)]">
              {filteredDiagnoses.map((record) => {
                const isEditing = editingId === record.id;
                const isConfirming = confirmDeleteId === record.id;
                const providerLabel =
                  record.clinicianType === 'Specialist'
                    ? `${t('diag.specialistShort')} (${specialtyLabel(record.specialty || 'Specialist')})`
                    : t('diag.gpLabel');

                return (
                  <article
                    key={record.id}
                    className={`py-4 first:pt-1 last:pb-1 space-y-2 ${
                      isEditing ? 'opacity-95' : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <h3 className="text-base font-bold text-[var(--neu-ink)]">
                            {record.condition}
                          </h3>
                          <span aria-hidden="true" className="text-[var(--neu-ink-muted)]">·</span>
                          <span className={`text-xs font-bold ${statusTextClass(record.status)}`}>
                            {statusLabel(record.status)}
                          </span>
                          {isEditing && (
                            <span className="text-xs font-semibold text-[#0D7377] dark:text-teal-300">
                              ({t('common.editing')})
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--neu-ink-muted)]">
                          <span className="font-mono-num font-bold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 shrink-0" />
                            <span>{record.diagnosedDate}</span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[var(--neu-ink)]">{providerLabel}</span>
                          {record.clinicianName && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{record.clinicianName}</span>
                            </>
                          )}
                          {record.icdCode && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-num">{t('diag.codePrefix', { code: record.icdCode })}</span>
                            </>
                          )}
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
                        <div className="flex items-center gap-1.5 shrink-0">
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
                            aria-label={`${t('common.delete')} ${record.condition}`}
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

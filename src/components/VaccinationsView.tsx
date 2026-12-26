import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Syringe,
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
  SlidersHorizontal,
  RotateCcw,
  MapPin,
  Hash,
  Bell,
} from 'lucide-react';
import type {
  PersonProfile,
  VaccinationRecord,
  VaccineCatalogItem,
} from '../types/health';
import { getTodayKey } from '../data/catalog';
import { combineDateAndTime, getCurrentTimeHHMM } from '../data/vaccines';
import { useI18n } from '../i18n/I18nContext';

type VacFilterMode = 'all' | 'upcoming';

const DOSE_PRESET_KEYS = [
  'vac.dose1',
  'vac.dose2',
  'vac.dose3',
  'vac.doseBooster',
  'vac.doseAnnual',
] as const;

interface VaccinationsViewProps {
  persons: PersonProfile[];
  activePerson: PersonProfile;
  onSelectPerson: (personId: string) => void;
  vaccinations: VaccinationRecord[];
  allVaccinationsCountByVaccine?: Record<string, number>;
  vaccines: VaccineCatalogItem[];
  hiddenVaccinesCount: number;
  onSaveVaccination: (record: VaccinationRecord) => Promise<void>;
  onDeleteVaccination: (id: string) => Promise<void>;
  onAddVaccine: (name: string, description?: string) => Promise<VaccineCatalogItem | null>;
  onUpdateVaccine: (id: string, name: string, description?: string) => Promise<void>;
  onDeleteVaccine: (id: string) => Promise<void>;
  onRestoreDefaultVaccines: () => Promise<void>;
  onExportPDF: () => void;
}

export const VaccinationsView: React.FC<VaccinationsViewProps> = ({
  persons,
  activePerson,
  onSelectPerson,
  vaccinations,
  allVaccinationsCountByVaccine = {},
  vaccines,
  hiddenVaccinesCount,
  onSaveVaccination,
  onDeleteVaccination,
  onAddVaccine,
  onUpdateVaccine,
  onDeleteVaccine,
  onRestoreDefaultVaccines,
  onExportPDF,
}) => {
  const { t, personName } = useI18n();
  const displayPersonName = personName(activePerson.name, activePerson.id);
  const todayKey = getTodayKey();
  const formRef = useRef<HTMLFormElement>(null);
  const catalogRef = useRef<HTMLElement>(null);

  // Vaccination registration form state
  const [targetPersonId, setTargetPersonId] = useState<string>(activePerson.id);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [vaccineId, setVaccineId] = useState<string>(() => vaccines[0]?.id ?? '');
  const [dateKey, setDateKey] = useState<string>(todayKey);
  const [time, setTime] = useState<string>(() => getCurrentTimeHHMM());
  const [doseNumber, setDoseNumber] = useState<string>('');
  const [batchNumber, setBatchNumber] = useState<string>('');
  const [location, setLocation] = useState<string>('');
  const [nextDueDate, setNextDueDate] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // List filter/search/delete state
  const [filterMode, setFilterMode] = useState<VacFilterMode>('all');
  const [filterVaccineId, setFilterVaccineId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Vaccine Catalog (Set of Vaccines) CRUD state
  const [showCatalogManager, setShowCatalogManager] = useState(false);
  const [newVacName, setNewVacName] = useState('');
  const [newVacDesc, setNewVacDesc] = useState('');
  const [editingVaccineId, setEditingVaccineId] = useState<string | null>(null);
  const [editVacName, setEditVacName] = useState('');
  const [editVacDesc, setEditVacDesc] = useState('');
  const [confirmDeleteVaccineId, setConfirmDeleteVaccineId] = useState<string | null>(null);
  const [catalogStatus, setCatalogStatus] = useState<string | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [savingCatalog, setSavingCatalog] = useState(false);

  const editingIdRef = useRef<string | null>(null);
  editingIdRef.current = editingId;

  useEffect(() => {
    setTargetPersonId(activePerson.id);
    setConfirmDeleteId(null);
    setErrorMsg(null);
    if (editingIdRef.current) {
      setEditingId(null);
      setDateKey(getTodayKey());
      setTime(getCurrentTimeHHMM());
      setDoseNumber('');
      setBatchNumber('');
      setLocation('');
      setNextDueDate('');
      setNotes('');
      setStatusMsg(null);
    }
  }, [activePerson.id]);

  // Keep selected vaccineId valid when catalog updates
  useEffect(() => {
    if (vaccines.length === 0) {
      if (!editingId) setVaccineId('');
      return;
    }
    if (!vaccineId || (!editingId && !vaccines.some((v) => v.id === vaccineId))) {
      setVaccineId(vaccines[0].id);
    }
  }, [vaccines, vaccineId, editingId]);

  const vaccineMap = useMemo(() => new Map(vaccines.map((v) => [v.id, v])), [vaccines]);

  const resolveVaccineName = (rec: VaccinationRecord): string =>
    vaccineMap.get(rec.vaccineId)?.name ?? rec.vaccineName;

  const targetPerson = useMemo(
    () => persons.find((p) => p.id === targetPersonId) ?? activePerson,
    [persons, targetPersonId, activePerson]
  );
  const targetPersonDisplayName = personName(targetPerson.name, targetPerson.id);

  const counts = useMemo(() => {
    const uniqueTypes = new Set(vaccinations.map((v) => v.vaccineId));
    const upcoming = vaccinations.filter((v) => Boolean(v.nextDueDate && v.nextDueDate >= todayKey)).length;
    return {
      total: vaccinations.length,
      uniqueTypes: uniqueTypes.size,
      upcoming,
    };
  }, [vaccinations, todayKey]);

  const filteredVaccinations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vaccinations.filter((rec) => {
      if (filterMode === 'upcoming' && (!rec.nextDueDate || rec.nextDueDate < todayKey)) {
        return false;
      }
      if (filterVaccineId !== 'all' && rec.vaccineId !== filterVaccineId) {
        return false;
      }
      if (!q) return true;
      const vName = resolveVaccineName(rec).toLowerCase();
      return (
        vName.includes(q) ||
        rec.dateKey.includes(q) ||
        rec.time.includes(q) ||
        (rec.doseNumber ?? '').toLowerCase().includes(q) ||
        (rec.batchNumber ?? '').toLowerCase().includes(q) ||
        (rec.location ?? '').toLowerCase().includes(q) ||
        (rec.nextDueDate ?? '').includes(q) ||
        rec.notes.toLowerCase().includes(q)
      );
    });
  }, [vaccinations, filterMode, filterVaccineId, searchQuery, todayKey, vaccineMap]);

  const resetForm = () => {
    setEditingId(null);
    setVaccineId(vaccines[0]?.id ?? '');
    setDateKey(getTodayKey());
    setTime(getCurrentTimeHHMM());
    setDoseNumber('');
    setBatchNumber('');
    setLocation('');
    setNextDueDate('');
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

  const handleStartEdit = (rec: VaccinationRecord) => {
    setEditingId(rec.id);
    setTargetPersonId(rec.personId ?? activePerson.id);
    setVaccineId(rec.vaccineId);
    setDateKey(rec.dateKey || todayKey);
    setTime(rec.time || '09:00');
    setDoseNumber(rec.doseNumber ?? '');
    setBatchNumber(rec.batchNumber ?? '');
    setLocation(rec.location ?? '');
    setNextDueDate(rec.nextDueDate ?? '');
    setNotes(rec.notes ?? '');
    setConfirmDeleteId(null);
    setErrorMsg(null);
    setStatusMsg(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSubmitVaccination = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    const existing = editingId ? vaccinations.find((v) => v.id === editingId) : null;
    const selectedVac = vaccineMap.get(vaccineId);
    const resolvedName = selectedVac?.name ?? existing?.vaccineName ?? '';
    if (!vaccineId || !resolvedName) {
      setErrorMsg(t('vac.errVaccine'));
      return;
    }

    const cleanedDate = dateKey.trim();
    if (!cleanedDate) {
      setErrorMsg(t('vac.errDate'));
      return;
    }

    const cleanedTime = time.trim() || '09:00';
    const cleanedNextDue = nextDueDate.trim();
    if (cleanedNextDue && cleanedNextDue < cleanedDate) {
      setErrorMsg(t('vac.errDueBeforeDate'));
      return;
    }

    const now = Date.now();
    const assignedPersonId = targetPersonId || activePerson.id;

    const record: VaccinationRecord = {
      id: existing ? existing.id : `vacrec_${now}_${Math.random().toString(36).slice(2, 6)}`,
      personId: assignedPersonId,
      vaccineId,
      vaccineName: resolvedName.slice(0, 120),
      dateKey: cleanedDate,
      time: cleanedTime,
      timestamp: combineDateAndTime(cleanedDate, cleanedTime),
      doseNumber: doseNumber.trim().slice(0, 60),
      batchNumber: batchNumber.trim().slice(0, 80),
      location: location.trim().slice(0, 120),
      nextDueDate: cleanedNextDue,
      notes: notes.trim().slice(0, 600),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    setSaving(true);
    try {
      await onSaveVaccination(record);
      if (assignedPersonId !== activePerson.id) {
        onSelectPerson(assignedPersonId);
      }
      setStatusMsg(
        existing
          ? t('vac.fbUpdated', { name: record.vaccineName, date: `${record.dateKey} ${record.time}` })
          : t('vac.fbSaved', { name: record.vaccineName, person: targetPersonDisplayName })
      );
      resetForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('checkin.errSave'));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeleteRecord = async (rec: VaccinationRecord) => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await onDeleteVaccination(rec.id);
      if (editingId === rec.id) resetForm();
      setConfirmDeleteId(null);
      setStatusMsg(t('vac.fbDeleted', { name: resolveVaccineName(rec) }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('checkin.errSave'));
    }
  };

  // ---------- Vaccine Set (Catalog) CRUD Handlers ----------

  const openCatalogManager = () => {
    setShowCatalogManager(true);
    setCatalogError(null);
    setCatalogStatus(null);
    requestAnimationFrame(() => {
      catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleCreateVaccine = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatalogError(null);
    setCatalogStatus(null);
    const cleaned = newVacName.trim();
    if (!cleaned) {
      setCatalogError(t('vac.errCatalogName'));
      return;
    }
    if (vaccines.some((v) => v.name.trim().toLowerCase() === cleaned.toLowerCase())) {
      setCatalogError(t('vac.errCatalogDuplicate'));
      return;
    }
    setSavingCatalog(true);
    try {
      const created = await onAddVaccine(cleaned, newVacDesc.trim());
      if (created) {
        setVaccineId(created.id);
        setNewVacName('');
        setNewVacDesc('');
        setCatalogStatus(t('vac.fbCatalogAdded', { name: created.name }));
      }
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : t('checkin.errSave'));
    } finally {
      setSavingCatalog(false);
    }
  };

  const handleStartEditVaccine = (item: VaccineCatalogItem) => {
    setEditingVaccineId(item.id);
    setEditVacName(item.name);
    setEditVacDesc(item.description ?? '');
    setConfirmDeleteVaccineId(null);
    setCatalogError(null);
    setCatalogStatus(null);
  };

  const handleSaveEditVaccine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVaccineId) return;
    setCatalogError(null);
    setCatalogStatus(null);
    const cleaned = editVacName.trim();
    if (!cleaned) {
      setCatalogError(t('vac.errCatalogName'));
      return;
    }
    if (
      vaccines.some(
        (v) => v.id !== editingVaccineId && v.name.trim().toLowerCase() === cleaned.toLowerCase()
      )
    ) {
      setCatalogError(t('vac.errCatalogDuplicate'));
      return;
    }
    setSavingCatalog(true);
    try {
      await onUpdateVaccine(editingVaccineId, cleaned, editVacDesc.trim());
      setEditingVaccineId(null);
      setEditVacName('');
      setEditVacDesc('');
      setCatalogStatus(t('vac.fbCatalogUpdated', { name: cleaned }));
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : t('checkin.errSave'));
    } finally {
      setSavingCatalog(false);
    }
  };

  const handleConfirmDeleteVaccine = async (item: VaccineCatalogItem) => {
    setCatalogError(null);
    setCatalogStatus(null);
    setSavingCatalog(true);
    try {
      await onDeleteVaccine(item.id);
      if (editingVaccineId === item.id) {
        setEditingVaccineId(null);
      }
      setConfirmDeleteVaccineId(null);
      setCatalogStatus(t('vac.fbCatalogDeleted', { name: item.name }));
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : t('checkin.errSave'));
    } finally {
      setSavingCatalog(false);
    }
  };

  const handleRestoreDefaults = async () => {
    setCatalogError(null);
    setCatalogStatus(null);
    setSavingCatalog(true);
    try {
      await onRestoreDefaultVaccines();
      setCatalogStatus(t('vac.fbCatalogRestored'));
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : t('checkin.errSave'));
    } finally {
      setSavingCatalog(false);
    }
  };

  // Ensure an archived/deleted vaccine still appears as an option while editing an older record
  const editingArchivedOption = useMemo(() => {
    if (!editingId || !vaccineId || vaccineMap.has(vaccineId)) return null;
    const rec = vaccinations.find((v) => v.id === editingId);
    return rec ? { id: rec.vaccineId, name: rec.vaccineName } : null;
  }, [editingId, vaccineId, vaccineMap, vaccinations]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="neu-raised rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {t('vac.title')}
          </h1>
          <p className="mt-1 text-sm text-[var(--neu-ink-muted)]">
            {t('vac.subtitle')} <strong className="text-[var(--neu-ink)]">{displayPersonName}</strong>
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-mono-num text-[var(--neu-ink-muted)]">
            <span>{t('vac.countsTotal', { count: counts.total })}</span>
            <span aria-hidden="true">·</span>
            <span>{t('vac.countsTypes', { count: counts.uniqueTypes })}</span>
            <span aria-hidden="true">·</span>
            <span>{t('vac.countsUpcoming', { count: counts.upcoming })}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowCatalogManager((v) => !v)}
            className={`min-h-[44px] px-4 rounded-2xl text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              showCatalogManager
                ? 'neu-btn-selected text-[#0D7377] dark:text-teal-300'
                : 'neu-btn text-[var(--neu-ink)]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
            <span>{t('vac.manageCatalogBtn', { count: vaccines.length })}</span>
          </button>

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

      {/* Collapsible Vaccine Set (Catalog) CRUD Manager */}
      {showCatalogManager && (
        <section
          ref={catalogRef}
          className="neu-raised rounded-3xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold flex items-center gap-2">
                <Syringe className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
                <span>{t('vac.catalogTitle')}</span>
              </h2>
              <p className="text-xs text-[var(--neu-ink-muted)] mt-0.5">
                {t('vac.catalogSub')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {hiddenVaccinesCount > 0 && (
                <button
                  type="button"
                  disabled={savingCatalog}
                  onClick={() => void handleRestoreDefaults()}
                  className="neu-btn min-h-[38px] px-3 rounded-xl text-xs font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('vac.restoreDefaults')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowCatalogManager(false)}
                aria-label={t('common.close')}
                className="neu-btn min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {catalogStatus && (
            <div
              role="status"
              className="neu-inset rounded-2xl p-3 flex items-center gap-2 text-xs font-semibold text-[#0D7377] dark:text-teal-300"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{catalogStatus}</span>
            </div>
          )}

          {catalogError && (
            <div
              role="alert"
              className="neu-inset rounded-2xl p-3 flex items-start gap-2 text-xs font-semibold text-[#BE123C] dark:text-rose-400"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{catalogError}</span>
            </div>
          )}

          {/* Create New Vaccine Form */}
          <form
            onSubmit={(e) => void handleCreateVaccine(e)}
            className="neu-inset rounded-2xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
          >
            <div className="md:col-span-4">
              <label htmlFor="new-vac-name" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
                {t('vac.catalogNameLabel')}
              </label>
              <input
                id="new-vac-name"
                type="text"
                value={newVacName}
                onChange={(e) => setNewVacName(e.target.value)}
                placeholder={t('vac.catalogNamePh')}
                maxLength={80}
                className="neu-raised-sm w-full min-h-[42px] px-3.5 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
              />
            </div>

            <div className="md:col-span-5">
              <label htmlFor="new-vac-desc" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
                {t('vac.catalogDescLabel')}
              </label>
              <input
                id="new-vac-desc"
                type="text"
                value={newVacDesc}
                onChange={(e) => setNewVacDesc(e.target.value)}
                placeholder={t('vac.catalogDescPh')}
                maxLength={160}
                className="neu-raised-sm w-full min-h-[42px] px-3.5 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
              />
            </div>

            <div className="md:col-span-3">
              <button
                type="submit"
                disabled={savingCatalog}
                className="neu-cta w-full min-h-[42px] px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>{t('vac.catalogAddBtn')}</span>
              </button>
            </div>
          </form>

          {/* Existing Vaccines Catalog Grid */}
          {vaccines.length === 0 ? (
            <div className="neu-inset rounded-2xl py-8 px-4 text-center text-xs text-[var(--neu-ink-muted)]">
              {t('vac.catalogEmpty')}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {vaccines.map((item) => {
                const isEditingItem = editingVaccineId === item.id;
                const isConfirmingDel = confirmDeleteVaccineId === item.id;
                const usageCount = allVaccinationsCountByVaccine[item.id] ?? 0;

                if (isEditingItem) {
                  return (
                    <form
                      key={item.id}
                      onSubmit={(e) => void handleSaveEditVaccine(e)}
                      className="neu-inset rounded-2xl p-3.5 space-y-2.5"
                    >
                      <input
                        type="text"
                        value={editVacName}
                        onChange={(e) => setEditVacName(e.target.value)}
                        placeholder={t('vac.catalogNamePh')}
                        maxLength={80}
                        aria-label={t('vac.catalogNameLabel')}
                        className="neu-raised-sm w-full min-h-[40px] px-3 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
                      />
                      <input
                        type="text"
                        value={editVacDesc}
                        onChange={(e) => setEditVacDesc(e.target.value)}
                        placeholder={t('vac.catalogDescPh')}
                        maxLength={160}
                        aria-label={t('vac.catalogDescLabel')}
                        className="neu-raised-sm w-full min-h-[40px] px-3 rounded-xl text-xs bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingVaccineId(null)}
                          className="neu-btn min-h-[36px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
                        >
                          {t('common.cancel')}
                        </button>
                        <button
                          type="submit"
                          disabled={savingCatalog}
                          className="neu-cta min-h-[36px] px-3.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60"
                        >
                          {t('common.save')}
                        </button>
                      </div>
                    </form>
                  );
                }

                return (
                  <div
                    key={item.id}
                    className="neu-inset rounded-2xl p-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="text-sm font-bold text-[var(--neu-ink)]">
                          {item.name}
                        </span>
                        {usageCount > 0 && (
                          <span className="text-[11px] font-mono-num text-[var(--neu-ink-muted)]">
                            · {t('vac.catalogUsedCount', { count: usageCount })}
                          </span>
                        )}
                      </div>
                      {item.description && (
                        <p className="text-xs text-[var(--neu-ink-muted)] mt-0.5 line-clamp-2">
                          {item.description}
                        </p>
                      )}
                    </div>

                    {isConfirmingDel ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteVaccineId(null)}
                          className="neu-btn min-h-[34px] px-2.5 rounded-lg text-xs font-semibold cursor-pointer"
                        >
                          {t('common.cancel')}
                        </button>
                        <button
                          type="button"
                          disabled={savingCatalog}
                          onClick={() => void handleConfirmDeleteVaccine(item)}
                          className="min-h-[34px] px-2.5 rounded-lg text-xs font-bold bg-[#BE123C] text-white cursor-pointer"
                        >
                          {t('common.confirmDelete')}
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEditVaccine(item)}
                          aria-label={`${t('common.edit')} ${item.name}`}
                          className="neu-btn min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[#0D7377] dark:text-teal-300 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteVaccineId(item.id)}
                          aria-label={`${t('common.delete')} ${item.name}`}
                          className="neu-btn min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[#BE123C] dark:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 5 Cols: Register / Edit Vaccination Form */}
        <form
          ref={formRef}
          onSubmit={(e) => void handleSubmitVaccination(e)}
          className="lg:col-span-5 neu-raised rounded-3xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Syringe className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
              <span>{editingId ? t('vac.editTitle') : t('vac.registerTitle')}</span>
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
            <label htmlFor="vac-person" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
              {t('meds.personLabel')}
            </label>
            <div className="neu-inset min-h-[44px] px-3 rounded-xl flex items-center gap-2">
              <User className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
              <select
                id="vac-person"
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

          {/* Vaccine Selector from Managed Vaccine Set */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="vac-select" className="text-xs font-semibold text-[var(--neu-ink-muted)]">
                {t('vac.vaccineLabel')}
              </label>
              <button
                type="button"
                onClick={openCatalogManager}
                className="text-[11px] font-semibold text-[#0D7377] dark:text-teal-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>{t('vac.editSetLink')}</span>
              </button>
            </div>
            {vaccines.length === 0 && !editingArchivedOption ? (
              <button
                type="button"
                onClick={openCatalogManager}
                className="neu-btn w-full min-h-[44px] px-3.5 rounded-xl text-xs font-semibold text-[#0D7377] dark:text-teal-300 cursor-pointer"
              >
                {t('vac.addFirstVaccineBtn')}
              </button>
            ) : (
              <div className="neu-inset min-h-[44px] px-3 rounded-xl flex items-center gap-2">
                <Syringe className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
                <select
                  id="vac-select"
                  required
                  value={vaccineId}
                  onChange={(e) => setVaccineId(e.target.value)}
                  className="w-full bg-transparent text-sm font-semibold text-[var(--neu-ink)] focus:outline-none cursor-pointer"
                >
                  {editingArchivedOption && (
                    <option value={editingArchivedOption.id}>{editingArchivedOption.name}</option>
                  )}
                  {vaccines.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {vaccineMap.get(vaccineId)?.description && (
              <p className="mt-1 text-[11px] text-[var(--neu-ink-muted)]">
                {vaccineMap.get(vaccineId)?.description}
              </p>
            )}
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="vac-date" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
                {t('vac.dateLabel')}
              </label>
              <div className="neu-inset min-h-[44px] px-3 rounded-xl flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
                <input
                  id="vac-date"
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
                <label htmlFor="vac-time" className="text-xs font-semibold text-[var(--neu-ink-muted)]">
                  {t('vac.timeLabel')}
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
                  id="vac-time"
                  type="time"
                  required
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full bg-transparent text-sm font-mono-num text-[var(--neu-ink)] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Dose / Booster */}
          <div className="space-y-2">
            <label htmlFor="vac-dose" className="block text-xs font-semibold text-[var(--neu-ink-muted)]">
              {t('vac.doseLabel')}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {DOSE_PRESET_KEYS.map((key) => {
                const label = t(key);
                const selected = doseNumber.trim().toLowerCase() === label.toLowerCase();
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setDoseNumber(selected ? '' : label)}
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
              id="vac-dose"
              type="text"
              value={doseNumber}
              onChange={(e) => setDoseNumber(e.target.value)}
              placeholder={t('vac.dosePh')}
              maxLength={60}
              className="neu-inset w-full min-h-[44px] px-3.5 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
            />
          </div>

          {/* Batch/Lot & Location */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="vac-batch" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
                {t('vac.batchLabel')}
              </label>
              <input
                id="vac-batch"
                type="text"
                value={batchNumber}
                onChange={(e) => setBatchNumber(e.target.value)}
                placeholder={t('vac.batchPh')}
                maxLength={80}
                className="neu-inset w-full min-h-[44px] px-3.5 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
              />
            </div>

            <div>
              <label htmlFor="vac-location" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
                {t('vac.locationLabel')}
              </label>
              <input
                id="vac-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={t('vac.locationPh')}
                maxLength={120}
                className="neu-inset w-full min-h-[44px] px-3.5 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
              />
            </div>
          </div>

          {/* Optional Next Booster Due Date */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="vac-next-due" className="text-xs font-semibold text-[var(--neu-ink-muted)]">
                {t('vac.nextDueLabel')}
              </label>
              {nextDueDate && (
                <button
                  type="button"
                  onClick={() => setNextDueDate('')}
                  className="text-[11px] font-semibold text-[#0D7377] dark:text-teal-300 hover:underline cursor-pointer"
                >
                  {t('common.clear')}
                </button>
              )}
            </div>
            <div className="neu-inset min-h-[44px] px-3 rounded-xl flex items-center gap-2">
              <Bell className="w-4 h-4 text-[var(--neu-ink-muted)] shrink-0" />
              <input
                id="vac-next-due"
                type="date"
                min={dateKey || undefined}
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
                className="w-full bg-transparent text-sm font-mono-num text-[var(--neu-ink)] focus:outline-none"
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label htmlFor="vac-notes" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
              {t('vac.notesLabel')}
            </label>
            <textarea
              id="vac-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t('vac.notesPh')}
              maxLength={600}
              className="neu-inset w-full rounded-2xl p-3.5 text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] resize-y focus:outline-2 focus:outline-[#0D7377]"
            />
          </div>

          <button
            type="submit"
            disabled={saving || (vaccines.length === 0 && !editingArchivedOption)}
            className="neu-cta w-full min-h-[48px] px-5 rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>
              {saving
                ? t('common.encryptingSaving')
                : editingId
                  ? t('vac.updateBtn')
                  : t('vac.saveBtn')}
            </span>
          </button>

          <p className="text-[11px] text-[var(--neu-ink-muted)] leading-relaxed">
            {t('vac.storageNote', { name: targetPersonDisplayName })}
          </p>
        </form>

        {/* Right 7 Cols: Saved Vaccinations List */}
        <section className="lg:col-span-7 neu-raised rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">
                {t('vac.savedTitle', { name: displayPersonName })}
              </h2>
              <p className="text-xs text-[var(--neu-ink-muted)] mt-0.5">
                {t('vac.savedSub')}
              </p>
            </div>

            <div className="neu-inset rounded-xl p-1 flex items-center gap-1 overflow-x-auto">
              {([
                { key: 'all', label: t('vac.tabAll', { count: counts.total }) },
                { key: 'upcoming', label: t('vac.tabUpcoming', { count: counts.upcoming }) },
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

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-7 relative">
              <Search className="w-4 h-4 text-[var(--neu-ink-muted)] absolute start-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('vac.searchPh')}
                className="neu-inset w-full min-h-[44px] ps-11 pe-4 rounded-2xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
              />
            </div>

            <div className="sm:col-span-5">
              <select
                aria-label={t('vac.filterByVaccine')}
                value={filterVaccineId}
                onChange={(e) => setFilterVaccineId(e.target.value)}
                className="neu-inset w-full min-h-[44px] px-3.5 rounded-2xl text-xs font-semibold bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377] cursor-pointer"
              >
                <option value="all">{t('vac.allVaccinesOption')}</option>
                {vaccines.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredVaccinations.length === 0 ? (
            <div className="neu-inset rounded-2xl py-10 px-6 text-center space-y-2">
              <p className="text-sm font-semibold text-[var(--neu-ink)]">
                {vaccinations.length === 0
                  ? t('vac.emptyTitle', { name: displayPersonName })
                  : t('vac.emptySearchTitle')}
              </p>
              <p className="text-xs text-[var(--neu-ink-muted)] max-w-md mx-auto">
                {vaccinations.length === 0
                  ? t('vac.emptyBody')
                  : t('diag.emptySearchBody')}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--neu-divider)]">
              {filteredVaccinations.map((rec) => {
                const isEditing = editingId === rec.id;
                const isConfirming = confirmDeleteId === rec.id;
                const vName = resolveVaccineName(rec);
                const isDueUpcoming = Boolean(rec.nextDueDate && rec.nextDueDate >= todayKey);

                return (
                  <article
                    key={rec.id}
                    className={`py-4 first:pt-1 last:pb-1 space-y-2 ${isEditing ? 'opacity-95' : ''}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <h3 className="text-base font-bold text-[var(--neu-ink)]">
                            {vName}
                          </h3>
                          {rec.doseNumber && (
                            <>
                              <span aria-hidden="true" className="text-[var(--neu-ink-muted)]">·</span>
                              <span className="text-sm font-semibold text-[#0D7377] dark:text-teal-300">
                                {rec.doseNumber}
                              </span>
                            </>
                          )}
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
                          {rec.nextDueDate && (
                            <span
                              className={`inline-flex items-center gap-1 font-semibold ${
                                isDueUpcoming
                                  ? 'text-[#0D7377] dark:text-teal-300'
                                  : 'text-[#B45309] dark:text-amber-300'
                              }`}
                            >
                              <Bell className="w-3.5 h-3.5 shrink-0" />
                              <span>{t('vac.nextDuePrefix', { date: rec.nextDueDate })}</span>
                            </span>
                          )}
                        </div>

                        {(rec.batchNumber || rec.location) && (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--neu-ink-muted)] pt-0.5">
                            {rec.batchNumber && (
                              <span className="inline-flex items-center gap-1 font-mono-num">
                                <Hash className="w-3 h-3 shrink-0" />
                                <span>{rec.batchNumber}</span>
                              </span>
                            )}
                            {rec.location && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3 h-3 shrink-0" />
                                <span>{rec.location}</span>
                              </span>
                            )}
                          </div>
                        )}

                        {rec.notes && (
                          <p className="text-xs sm:text-sm text-[var(--neu-ink-muted)] leading-relaxed pt-1">
                            {rec.notes}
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
                            onClick={() => void handleConfirmDeleteRecord(rec)}
                            className="min-h-[38px] px-3 rounded-xl text-xs font-bold bg-[#BE123C] text-white cursor-pointer"
                          >
                            {t('common.confirmDelete')}
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleStartEdit(rec)}
                            className="neu-btn min-h-[38px] px-3 rounded-xl text-xs font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{t('common.edit')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(rec.id)}
                            aria-label={`${t('common.delete')} ${vName}`}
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

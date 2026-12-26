import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Dumbbell,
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
  Timer,
  BarChart3,
} from 'lucide-react';
import type {
  ExerciseRecord,
  ExerciseTypeItem,
  PersonProfile,
} from '../types/health';
import { getTodayKey } from '../data/catalog';
import { combineDateAndTime, getCurrentTimeHHMM } from '../data/vaccines';
import { formatDurationParts } from '../data/careAndExercise';
import { useI18n } from '../i18n/I18nContext';

type ChartRange = '14d' | '30d' | '90d' | 'all';

interface DailyBucket {
  dateKey: string;
  totalMinutes: number;
  sessionsCount: number;
  byType: { name: string; minutes: number }[];
}

const DURATION_PRESETS = [
  { hours: 0, minutes: 15 },
  { hours: 0, minutes: 30 },
  { hours: 0, minutes: 45 },
  { hours: 1, minutes: 0 },
  { hours: 1, minutes: 30 },
] as const;

function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map((n) => parseInt(n, 10));
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function formatShortDateAxis(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  return `${parts[1]}-${parts[2]}`;
}

interface ExerciseViewProps {
  persons: PersonProfile[];
  activePerson: PersonProfile;
  onSelectPerson: (personId: string) => void;
  exercises: ExerciseRecord[];
  allExercisesCountByType?: Record<string, number>;
  exerciseTypes: ExerciseTypeItem[];
  hiddenExerciseTypesCount: number;
  onSaveExercise: (record: ExerciseRecord) => Promise<void>;
  onDeleteExercise: (id: string) => Promise<void>;
  onAddExerciseType: (name: string, description?: string) => Promise<ExerciseTypeItem | null>;
  onUpdateExerciseType: (id: string, name: string, description?: string) => Promise<void>;
  onDeleteExerciseType: (id: string) => Promise<void>;
  onRestoreDefaultExerciseTypes: () => Promise<void>;
  onExportPDF: () => void;
}

export const ExerciseView: React.FC<ExerciseViewProps> = ({
  persons,
  activePerson,
  onSelectPerson,
  exercises,
  allExercisesCountByType = {},
  exerciseTypes,
  hiddenExerciseTypesCount,
  onSaveExercise,
  onDeleteExercise,
  onAddExerciseType,
  onUpdateExerciseType,
  onDeleteExerciseType,
  onRestoreDefaultExerciseTypes,
  onExportPDF,
}) => {
  const { t, personName } = useI18n();
  const displayPersonName = personName(activePerson.name, activePerson.id);
  const todayKey = getTodayKey();
  const hShort = t('ex.hourShort');
  const mShort = t('ex.minShort');

  const formRef = useRef<HTMLFormElement>(null);
  const catalogRef = useRef<HTMLElement>(null);

  // Exercise log form state
  const [targetPersonId, setTargetPersonId] = useState<string>(activePerson.id);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [exerciseTypeId, setExerciseTypeId] = useState<string>(() => exerciseTypes[0]?.id ?? '');
  const [dateKey, setDateKey] = useState<string>(todayKey);
  const [time, setTime] = useState<string>(() => getCurrentTimeHHMM());
  const [hoursInput, setHoursInput] = useState<string>('0');
  const [minutesInput, setMinutesInput] = useState<string>('30');
  const [notes, setNotes] = useState<string>('');

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Chart state
  const [chartRange, setChartRange] = useState<ChartRange>('30d');
  const [chartTypeFilter, setChartTypeFilter] = useState<string>('all');
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);

  // List filter/search/delete state
  const [filterTypeId, setFilterTypeId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Exercise Types Catalog CRUD state
  const [showCatalogManager, setShowCatalogManager] = useState(false);
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypeDesc, setNewTypeDesc] = useState('');
  const [editingTypeId, setEditingTypeId] = useState<string | null>(null);
  const [editTypeName, setEditTypeName] = useState('');
  const [editTypeDesc, setEditTypeDesc] = useState('');
  const [confirmDeleteTypeId, setConfirmDeleteTypeId] = useState<string | null>(null);
  const [catalogStatus, setCatalogStatus] = useState<string | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [savingCatalog, setSavingCatalog] = useState(false);

  const editingIdRef = useRef<string | null>(null);
  editingIdRef.current = editingId;

  useEffect(() => {
    setTargetPersonId(activePerson.id);
    setConfirmDeleteId(null);
    setSelectedDateKey(null);
    setErrorMsg(null);
    if (editingIdRef.current) {
      setEditingId(null);
      setDateKey(getTodayKey());
      setTime(getCurrentTimeHHMM());
      setHoursInput('0');
      setMinutesInput('30');
      setNotes('');
      setStatusMsg(null);
    }
  }, [activePerson.id]);

  // Keep selected exerciseTypeId valid when catalog updates
  useEffect(() => {
    if (exerciseTypes.length === 0) {
      if (!editingId) setExerciseTypeId('');
      return;
    }
    if (!exerciseTypeId || (!editingId && !exerciseTypes.some((et) => et.id === exerciseTypeId))) {
      setExerciseTypeId(exerciseTypes[0].id);
    }
  }, [exerciseTypes, exerciseTypeId, editingId]);

  const typeMap = useMemo(
    () => new Map(exerciseTypes.map((et) => [et.id, et])),
    [exerciseTypes]
  );

  const resolveTypeName = (rec: ExerciseRecord): string =>
    typeMap.get(rec.exerciseTypeId)?.name ?? rec.exerciseTypeName;

  const targetPerson = useMemo(
    () => persons.find((p) => p.id === targetPersonId) ?? activePerson,
    [persons, targetPersonId, activePerson]
  );
  const targetPersonDisplayName = personName(targetPerson.name, targetPerson.id);

  // Parsed form duration
  const parsedDuration = useMemo(() => {
    const rawH = Math.max(0, Math.min(24, Number.parseInt(hoursInput || '0', 10) || 0));
    const rawM = Math.max(0, Math.min(59, Number.parseInt(minutesInput || '0', 10) || 0));
    return {
      hours: rawH,
      minutes: rawM,
      totalMinutes: rawH * 60 + rawM,
    };
  }, [hoursInput, minutesInput]);

  // Overall person stats for header
  const overallStats = useMemo(() => {
    let totalMinutes = 0;
    const days = new Set<string>();
    for (const rec of exercises) {
      totalMinutes += rec.totalMinutes;
      if (rec.dateKey) days.add(rec.dateKey);
    }
    return {
      sessions: exercises.length,
      activeDays: days.size,
      totalMinutes,
    };
  }, [exercises]);

  // Daily chart data (Date vs. Sum of Minutes that day for the selected person)
  const chartData = useMemo(() => {
    const scoped =
      chartTypeFilter === 'all'
        ? exercises
        : exercises.filter((r) => r.exerciseTypeId === chartTypeFilter);

    const byDate = new Map<
      string,
      { totalMinutes: number; sessionsCount: number; typeTotals: Map<string, number> }
    >();

    for (const rec of scoped) {
      if (!rec.dateKey) continue;
      let entry = byDate.get(rec.dateKey);
      if (!entry) {
        entry = { totalMinutes: 0, sessionsCount: 0, typeTotals: new Map() };
        byDate.set(rec.dateKey, entry);
      }
      entry.totalMinutes += rec.totalMinutes;
      entry.sessionsCount += 1;
      const tName = resolveTypeName(rec);
      entry.typeTotals.set(tName, (entry.typeTotals.get(tName) ?? 0) + rec.totalMinutes);
    }

    const toBucket = (dk: string): DailyBucket => {
      const entry = byDate.get(dk);
      if (!entry) {
        return { dateKey: dk, totalMinutes: 0, sessionsCount: 0, byType: [] };
      }
      const byType = Array.from(entry.typeTotals.entries())
        .map(([name, minutes]) => ({ name, minutes }))
        .sort((a, b) => b.minutes - a.minutes);
      return {
        dateKey: dk,
        totalMinutes: entry.totalMinutes,
        sessionsCount: entry.sessionsCount,
        byType,
      };
    };

    let buckets: DailyBucket[] = [];
    if (chartRange === '14d' || chartRange === '30d') {
      const daysCount = chartRange === '14d' ? 14 : 30;
      for (let i = daysCount - 1; i >= 0; i -= 1) {
        buckets.push(toBucket(addDaysToDateKey(todayKey, -i)));
      }
    } else if (chartRange === '90d') {
      const cutoff = addDaysToDateKey(todayKey, -89);
      const sortedDates = Array.from(byDate.keys())
        .filter((dk) => dk >= cutoff)
        .sort((a, b) => a.localeCompare(b));
      buckets = sortedDates.map(toBucket);
    } else {
      const sortedDates = Array.from(byDate.keys()).sort((a, b) => a.localeCompare(b));
      buckets = sortedDates.map(toBucket);
    }

    const activeBuckets = buckets.filter((b) => b.totalMinutes > 0);
    const totalMinutes = activeBuckets.reduce((sum, b) => sum + b.totalMinutes, 0);
    const activeDays = activeBuckets.length;
    const avgPerActiveDay = activeDays > 0 ? Math.round(totalMinutes / activeDays) : 0;
    let bestBucket: DailyBucket | null = null;
    for (const b of activeBuckets) {
      if (!bestBucket || b.totalMinutes > bestBucket.totalMinutes) {
        bestBucket = b;
      }
    }

    const rawMax = bestBucket?.totalMinutes ?? 0;
    const niceStep = rawMax <= 30 ? 10 : rawMax <= 90 ? 15 : rawMax <= 180 ? 30 : 60;
    const yMax = Math.max(niceStep, Math.ceil(rawMax / niceStep) * niceStep);

    return {
      buckets,
      hasData: activeBuckets.length > 0,
      totalMinutes,
      activeDays,
      avgPerActiveDay,
      bestBucket,
      yMax,
    };
  }, [exercises, chartRange, chartTypeFilter, todayKey, typeMap]);

  const activeSelectedBucket = useMemo(() => {
    if (!selectedDateKey) return null;
    return chartData.buckets.find((b) => b.dateKey === selectedDateKey) ?? null;
  }, [chartData.buckets, selectedDateKey]);

  const filteredExercises = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return exercises.filter((rec) => {
      if (filterTypeId !== 'all' && rec.exerciseTypeId !== filterTypeId) return false;
      if (!q) return true;
      const typeName = resolveTypeName(rec).toLowerCase();
      return (
        typeName.includes(q) ||
        rec.dateKey.includes(q) ||
        rec.time.includes(q) ||
        rec.notes.toLowerCase().includes(q)
      );
    });
  }, [exercises, filterTypeId, searchQuery, typeMap]);

  const resetForm = () => {
    setEditingId(null);
    setExerciseTypeId(exerciseTypes[0]?.id ?? '');
    setDateKey(getTodayKey());
    setTime(getCurrentTimeHHMM());
    setHoursInput('0');
    setMinutesInput('30');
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

  const handleStartEdit = (rec: ExerciseRecord) => {
    setEditingId(rec.id);
    setTargetPersonId(rec.personId ?? activePerson.id);
    setExerciseTypeId(rec.exerciseTypeId);
    setDateKey(rec.dateKey || todayKey);
    setTime(rec.time || '09:00');
    setHoursInput(String(rec.hours));
    setMinutesInput(String(rec.minutes));
    setNotes(rec.notes ?? '');
    setConfirmDeleteId(null);
    setErrorMsg(null);
    setStatusMsg(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSubmitExercise = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    const existing = editingId ? exercises.find((ex) => ex.id === editingId) : null;
    const selectedType = typeMap.get(exerciseTypeId);
    const resolvedName = selectedType?.name ?? existing?.exerciseTypeName ?? '';
    if (!exerciseTypeId || !resolvedName) {
      setErrorMsg(t('ex.errType'));
      return;
    }

    const cleanedDate = dateKey.trim();
    if (!cleanedDate) {
      setErrorMsg(t('ex.errDate'));
      return;
    }

    if (parsedDuration.totalMinutes <= 0) {
      setErrorMsg(t('ex.errDuration'));
      return;
    }

    const cleanedTime = time.trim() || '09:00';
    const now = Date.now();
    const assignedPersonId = targetPersonId || activePerson.id;

    const record: ExerciseRecord = {
      id: existing ? existing.id : `exrec_${now}_${Math.random().toString(36).slice(2, 6)}`,
      personId: assignedPersonId,
      exerciseTypeId,
      exerciseTypeName: resolvedName.slice(0, 120),
      dateKey: cleanedDate,
      time: cleanedTime,
      timestamp: combineDateAndTime(cleanedDate, cleanedTime),
      hours: parsedDuration.hours,
      minutes: parsedDuration.minutes,
      totalMinutes: parsedDuration.totalMinutes,
      notes: notes.trim().slice(0, 600),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    setSaving(true);
    try {
      await onSaveExercise(record);
      if (assignedPersonId !== activePerson.id) {
        onSelectPerson(assignedPersonId);
      }
      setSelectedDateKey(record.dateKey);
      setStatusMsg(
        existing
          ? t('ex.fbUpdated', {
              type: record.exerciseTypeName,
              date: `${record.dateKey} ${record.time}`,
            })
          : t('ex.fbSaved', {
              type: record.exerciseTypeName,
              duration: formatDurationParts(record.totalMinutes, hShort, mShort),
              person: targetPersonDisplayName,
            })
      );
      resetForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('checkin.errSave'));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeleteRecord = async (rec: ExerciseRecord) => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await onDeleteExercise(rec.id);
      if (editingId === rec.id) resetForm();
      setConfirmDeleteId(null);
      setStatusMsg(t('ex.fbDeleted', { type: resolveTypeName(rec) }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('checkin.errSave'));
    }
  };

  // ---------- Exercise Types Catalog CRUD Handlers ----------

  const openCatalogManager = () => {
    setShowCatalogManager(true);
    setCatalogError(null);
    setCatalogStatus(null);
    requestAnimationFrame(() => {
      catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleCreateExerciseType = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatalogError(null);
    setCatalogStatus(null);
    const cleaned = newTypeName.trim();
    if (!cleaned) {
      setCatalogError(t('ex.errCatalogName'));
      return;
    }
    if (exerciseTypes.some((et) => et.name.trim().toLowerCase() === cleaned.toLowerCase())) {
      setCatalogError(t('ex.errCatalogDuplicate'));
      return;
    }
    setSavingCatalog(true);
    try {
      const created = await onAddExerciseType(cleaned, newTypeDesc.trim());
      if (created) {
        setExerciseTypeId(created.id);
        setNewTypeName('');
        setNewTypeDesc('');
        setCatalogStatus(t('ex.fbCatalogAdded', { name: created.name }));
      }
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : t('checkin.errSave'));
    } finally {
      setSavingCatalog(false);
    }
  };

  const handleStartEditType = (item: ExerciseTypeItem) => {
    setEditingTypeId(item.id);
    setEditTypeName(item.name);
    setEditTypeDesc(item.description ?? '');
    setConfirmDeleteTypeId(null);
    setCatalogError(null);
    setCatalogStatus(null);
  };

  const handleSaveEditType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTypeId) return;
    setCatalogError(null);
    setCatalogStatus(null);
    const cleaned = editTypeName.trim();
    if (!cleaned) {
      setCatalogError(t('ex.errCatalogName'));
      return;
    }
    if (
      exerciseTypes.some(
        (et) => et.id !== editingTypeId && et.name.trim().toLowerCase() === cleaned.toLowerCase()
      )
    ) {
      setCatalogError(t('ex.errCatalogDuplicate'));
      return;
    }
    setSavingCatalog(true);
    try {
      await onUpdateExerciseType(editingTypeId, cleaned, editTypeDesc.trim());
      setEditingTypeId(null);
      setEditTypeName('');
      setEditTypeDesc('');
      setCatalogStatus(t('ex.fbCatalogUpdated', { name: cleaned }));
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : t('checkin.errSave'));
    } finally {
      setSavingCatalog(false);
    }
  };

  const handleConfirmDeleteType = async (item: ExerciseTypeItem) => {
    setCatalogError(null);
    setCatalogStatus(null);
    setSavingCatalog(true);
    try {
      await onDeleteExerciseType(item.id);
      if (editingTypeId === item.id) {
        setEditingTypeId(null);
      }
      setConfirmDeleteTypeId(null);
      setCatalogStatus(t('ex.fbCatalogDeleted', { name: item.name }));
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
      await onRestoreDefaultExerciseTypes();
      setCatalogStatus(t('ex.fbCatalogRestored'));
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : t('checkin.errSave'));
    } finally {
      setSavingCatalog(false);
    }
  };

  const editingArchivedOption = useMemo(() => {
    if (!editingId || !exerciseTypeId || typeMap.has(exerciseTypeId)) return null;
    const rec = exercises.find((r) => r.id === editingId);
    return rec ? { id: rec.exerciseTypeId, name: rec.exerciseTypeName } : null;
  }, [editingId, exerciseTypeId, typeMap, exercises]);

  // SVG Chart dimensions
  const SVG_W = 760;
  const SVG_H = 250;
  const PAD_L = 54;
  const PAD_R = 16;
  const PAD_T = 18;
  const PAD_B = 42;
  const PLOT_W = SVG_W - PAD_L - PAD_R;
  const PLOT_H = SVG_H - PAD_T - PAD_B;

  const yTicks = useMemo(() => {
    const max = chartData.yMax;
    return [0, Math.round(max * 0.25), Math.round(max * 0.5), Math.round(max * 0.75), max];
  }, [chartData.yMax]);

  const xLabelInterval = useMemo(() => {
    const n = chartData.buckets.length;
    if (n <= 10) return 1;
    if (n <= 18) return 2;
    if (n <= 32) return 4;
    return Math.ceil(n / 8);
  }, [chartData.buckets.length]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="neu-raised rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {t('ex.title')}
          </h1>
          <p className="mt-1 text-sm text-[var(--neu-ink-muted)]">
            {t('ex.subtitle')}{' '}
            <strong className="text-[var(--neu-ink)]">{displayPersonName}</strong>
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-mono-num text-[var(--neu-ink-muted)]">
            <span>{t('ex.countsSessions', { count: overallStats.sessions })}</span>
            <span aria-hidden="true">·</span>
            <span>{t('ex.countsDays', { count: overallStats.activeDays })}</span>
            <span aria-hidden="true">·</span>
            <span>
              {t('ex.countsTotal', {
                duration: formatDurationParts(overallStats.totalMinutes, hShort, mShort),
              })}
            </span>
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
            <span>{t('ex.manageCatalogBtn', { count: exerciseTypes.length })}</span>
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

      {/* Collapsible Exercise Types Catalog CRUD Manager */}
      {showCatalogManager && (
        <section ref={catalogRef} className="neu-raised rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold flex items-center gap-2">
                <Dumbbell className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
                <span>{t('ex.catalogTitle')}</span>
              </h2>
              <p className="text-xs text-[var(--neu-ink-muted)] mt-0.5">
                {t('ex.catalogSub')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {hiddenExerciseTypesCount > 0 && (
                <button
                  type="button"
                  disabled={savingCatalog}
                  onClick={() => void handleRestoreDefaults()}
                  className="neu-btn min-h-[38px] px-3 rounded-xl text-xs font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('ex.restoreDefaults')}</span>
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

          <form
            onSubmit={(e) => void handleCreateExerciseType(e)}
            className="neu-inset rounded-2xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
          >
            <div className="md:col-span-4">
              <label
                htmlFor="new-ex-type-name"
                className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5"
              >
                {t('ex.catalogNameLabel')}
              </label>
              <input
                id="new-ex-type-name"
                type="text"
                value={newTypeName}
                onChange={(e) => setNewTypeName(e.target.value)}
                placeholder={t('ex.catalogNamePh')}
                maxLength={80}
                className="neu-raised-sm w-full min-h-[42px] px-3.5 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
              />
            </div>

            <div className="md:col-span-5">
              <label
                htmlFor="new-ex-type-desc"
                className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5"
              >
                {t('ex.catalogDescLabel')}
              </label>
              <input
                id="new-ex-type-desc"
                type="text"
                value={newTypeDesc}
                onChange={(e) => setNewTypeDesc(e.target.value)}
                placeholder={t('ex.catalogDescPh')}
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
                <span>{t('ex.catalogAddBtn')}</span>
              </button>
            </div>
          </form>

          {exerciseTypes.length === 0 ? (
            <div className="neu-inset rounded-2xl py-8 px-4 text-center text-xs text-[var(--neu-ink-muted)]">
              {t('ex.catalogEmpty')}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {exerciseTypes.map((item) => {
                const isEditingItem = editingTypeId === item.id;
                const isConfirmingDel = confirmDeleteTypeId === item.id;
                const usageCount = allExercisesCountByType[item.id] ?? 0;

                if (isEditingItem) {
                  return (
                    <form
                      key={item.id}
                      onSubmit={(e) => void handleSaveEditType(e)}
                      className="neu-inset rounded-2xl p-3.5 space-y-2.5"
                    >
                      <input
                        type="text"
                        value={editTypeName}
                        onChange={(e) => setEditTypeName(e.target.value)}
                        placeholder={t('ex.catalogNamePh')}
                        maxLength={80}
                        aria-label={t('ex.catalogNameLabel')}
                        className="neu-raised-sm w-full min-h-[40px] px-3 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
                      />
                      <input
                        type="text"
                        value={editTypeDesc}
                        onChange={(e) => setEditTypeDesc(e.target.value)}
                        placeholder={t('ex.catalogDescPh')}
                        maxLength={160}
                        aria-label={t('ex.catalogDescLabel')}
                        className="neu-raised-sm w-full min-h-[40px] px-3 rounded-xl text-xs bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingTypeId(null)}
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
                            · {t('ex.catalogUsedCount', { count: usageCount })}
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
                          onClick={() => setConfirmDeleteTypeId(null)}
                          className="neu-btn min-h-[34px] px-2.5 rounded-lg text-xs font-semibold cursor-pointer"
                        >
                          {t('common.cancel')}
                        </button>
                        <button
                          type="button"
                          disabled={savingCatalog}
                          onClick={() => void handleConfirmDeleteType(item)}
                          className="min-h-[34px] px-2.5 rounded-lg text-xs font-bold bg-[#BE123C] text-white cursor-pointer"
                        >
                          {t('common.confirmDelete')}
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEditType(item)}
                          aria-label={`${t('common.edit')} ${item.name}`}
                          className="neu-btn min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[#0D7377] dark:text-teal-300 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteTypeId(item.id)}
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

      {/* Daily Exercise Minutes Graph (Date vs. Sum of Minutes that day for Selected Person) */}
      <section className="neu-raised rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#0D7377] dark:text-teal-400 shrink-0" />
              <span>{t('ex.chartTitle', { name: displayPersonName })}</span>
            </h2>
            <p className="text-xs text-[var(--neu-ink-muted)] mt-0.5">
              {t('ex.chartSub')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label={t('ex.filterByType')}
              value={chartTypeFilter}
              onChange={(e) => {
                setChartTypeFilter(e.target.value);
                setSelectedDateKey(null);
              }}
              className="neu-inset min-h-[38px] px-3 rounded-xl text-xs font-semibold bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377] cursor-pointer"
            >
              <option value="all">{t('ex.allTypesOption')}</option>
              {exerciseTypes.map((et) => (
                <option key={et.id} value={et.id}>
                  {et.name}
                </option>
              ))}
            </select>

            <div className="neu-inset rounded-xl p-1 flex items-center gap-1">
              {(
                [
                  { key: '14d', label: t('ex.range14') },
                  { key: '30d', label: t('ex.range30') },
                  { key: '90d', label: t('ex.range90') },
                  { key: 'all', label: t('ex.rangeAll') },
                ] as const
              ).map((r) => (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => {
                    setChartRange(r.key);
                    setSelectedDateKey(null);
                  }}
                  className={`min-h-[32px] px-2.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                    chartRange === r.key
                      ? 'neu-cta text-white'
                      : 'text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)]'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="neu-inset rounded-2xl p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--neu-ink-muted)]">
              {t('ex.kpiTotal')}
            </p>
            <p className="mt-1 text-lg sm:text-xl font-bold font-mono-num text-[var(--neu-ink)]">
              {formatDurationParts(chartData.totalMinutes, hShort, mShort)}
            </p>
            <p className="text-[11px] font-mono-num text-[var(--neu-ink-muted)]">
              {t('ex.chartAxisMin', { n: chartData.totalMinutes })}
            </p>
          </div>

          <div className="neu-inset rounded-2xl p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--neu-ink-muted)]">
              {t('ex.kpiActiveDays')}
            </p>
            <p className="mt-1 text-lg sm:text-xl font-bold font-mono-num text-[var(--neu-ink)]">
              {chartData.activeDays}
            </p>
          </div>

          <div className="neu-inset rounded-2xl p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--neu-ink-muted)]">
              {t('ex.kpiAvgDay')}
            </p>
            <p className="mt-1 text-lg sm:text-xl font-bold font-mono-num text-[#0D7377] dark:text-teal-300">
              {chartData.activeDays > 0
                ? formatDurationParts(chartData.avgPerActiveDay, hShort, mShort)
                : '—'}
            </p>
            {chartData.activeDays > 0 && (
              <p className="text-[11px] font-mono-num text-[var(--neu-ink-muted)]">
                {t('ex.chartAxisMin', { n: chartData.avgPerActiveDay })}
              </p>
            )}
          </div>

          <div className="neu-inset rounded-2xl p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--neu-ink-muted)]">
              {t('ex.kpiBestDay')}
            </p>
            <p className="mt-1 text-lg sm:text-xl font-bold font-mono-num text-[var(--neu-ink)]">
              {chartData.bestBucket
                ? formatDurationParts(chartData.bestBucket.totalMinutes, hShort, mShort)
                : '—'}
            </p>
            {chartData.bestBucket && (
              <p className="text-[11px] font-mono-num text-[var(--neu-ink-muted)]">
                {chartData.bestBucket.dateKey}
              </p>
            )}
          </div>
        </div>

        {/* SVG Bar Chart */}
        {!chartData.hasData ? (
          <div className="neu-inset rounded-2xl py-10 px-6 text-center">
            <p className="text-sm font-semibold text-[var(--neu-ink-muted)]">
              {t('ex.chartEmpty')}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="neu-inset rounded-2xl p-3 sm:p-4 overflow-x-auto">
              <svg
                viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                className="w-full h-auto min-w-[460px] select-none"
                role="img"
                aria-label={t('ex.chartTitle', { name: displayPersonName })}
              >
                {/* Horizontal gridlines + Y labels */}
                {yTicks.map((tick) => {
                  const y = PAD_T + PLOT_H - (tick / chartData.yMax) * PLOT_H;
                  return (
                    <g key={tick}>
                      <line
                        x1={PAD_L}
                        x2={SVG_W - PAD_R}
                        y1={y}
                        y2={y}
                        stroke="var(--neu-divider)"
                        strokeDasharray={tick === 0 ? undefined : '3 4'}
                        strokeWidth={tick === 0 ? 1.25 : 1}
                      />
                      <text
                        x={PAD_L - 8}
                        y={y + 4}
                        textAnchor="end"
                        fontSize="10"
                        className="fill-[var(--neu-ink-muted)] font-mono-num"
                      >
                        {tick}m
                      </text>
                    </g>
                  );
                })}

                {/* Bars */}
                {chartData.buckets.map((bucket, idx) => {
                  const count = chartData.buckets.length;
                  const slotW = PLOT_W / Math.max(1, count);
                  const barW = Math.max(6, Math.min(34, slotW * 0.68));
                  const cx = PAD_L + slotW * idx + slotW / 2;
                  const x = cx - barW / 2;
                  const barH =
                    bucket.totalMinutes > 0
                      ? Math.max(4, (bucket.totalMinutes / chartData.yMax) * PLOT_H)
                      : 0;
                  const y = PAD_T + PLOT_H - barH;
                  const isSelected = activeSelectedBucket?.dateKey === bucket.dateKey;
                  const showXLabel =
                    idx % xLabelInterval === 0 || idx === count - 1;

                  return (
                    <g
                      key={bucket.dateKey}
                      onClick={() =>
                        setSelectedDateKey((prev) =>
                          prev === bucket.dateKey ? null : bucket.dateKey
                        )
                      }
                      className="cursor-pointer"
                    >
                      {/* Invisible full-height hit area for easy clicking/tapping */}
                      <rect
                        x={PAD_L + slotW * idx}
                        y={PAD_T}
                        width={slotW}
                        height={PLOT_H}
                        fill="transparent"
                      >
                        <title>
                          {`${bucket.dateKey}: ${formatDurationParts(
                            bucket.totalMinutes,
                            hShort,
                            mShort
                          )} (${bucket.totalMinutes} min)`}
                        </title>
                      </rect>

                      {barH > 0 ? (
                        <rect
                          x={x}
                          y={y}
                          width={barW}
                          height={barH}
                          rx={Math.min(5, barW / 2)}
                          fill={isSelected ? '#14B8A6' : '#0D7377'}
                          opacity={activeSelectedBucket && !isSelected ? 0.55 : 0.95}
                        />
                      ) : (
                        <circle
                          cx={cx}
                          cy={PAD_T + PLOT_H - 2}
                          r={1.75}
                          fill="var(--neu-divider)"
                        />
                      )}

                      {/* Value label on selected bar or when <= 14 bars */}
                      {barH > 0 && (isSelected || count <= 14) && (
                        <text
                          x={cx}
                          y={Math.max(PAD_T + 10, y - 5)}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="700"
                          className="fill-[var(--neu-ink)] font-mono-num"
                        >
                          {bucket.totalMinutes}
                        </text>
                      )}

                      {/* X-axis date labels */}
                      {showXLabel && (
                        <text
                          x={cx}
                          y={SVG_H - 14}
                          textAnchor="middle"
                          fontSize="10"
                          className={`font-mono-num ${
                            isSelected
                              ? 'fill-[#0D7377] dark:fill-teal-300 font-bold'
                              : 'fill-[var(--neu-ink-muted)]'
                          }`}
                        >
                          {formatShortDateAxis(bucket.dateKey)}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Selected Day Breakdown / Hint */}
            <div className="neu-inset rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              {activeSelectedBucket ? (
                <>
                  <span className="font-bold font-mono-num text-[#0D7377] dark:text-teal-300">
                    {t('ex.chartSelectedDay', {
                      date: activeSelectedBucket.dateKey,
                      duration: formatDurationParts(
                        activeSelectedBucket.totalMinutes,
                        hShort,
                        mShort
                      ),
                      minutes: activeSelectedBucket.totalMinutes,
                    })}
                  </span>
                  {activeSelectedBucket.byType.length > 0 && (
                    <span className="text-[var(--neu-ink-muted)]">
                      {activeSelectedBucket.byType
                        .map(
                          (bt) =>
                            `${bt.name}: ${formatDurationParts(bt.minutes, hShort, mShort)}`
                        )
                        .join(' · ')}
                    </span>
                  )}
                </>
              ) : (
                <span className="text-[var(--neu-ink-muted)]">{t('ex.chartHoverHint')}</span>
              )}
            </div>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 5 Cols: Log / Edit Exercise Form */}
        <form
          ref={formRef}
          onSubmit={(e) => void handleSubmitExercise(e)}
          className="lg:col-span-5 neu-raised rounded-3xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Dumbbell className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
              <span>{editingId ? t('ex.editTitle') : t('ex.registerTitle')}</span>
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

          {/* Person Selector */}
          <div>
            <label
              htmlFor="ex-person"
              className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5"
            >
              {t('meds.personLabel')}
            </label>
            <div className="neu-inset min-h-[44px] px-3 rounded-xl flex items-center gap-2">
              <User className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
              <select
                id="ex-person"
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

          {/* Exercise Type Selector */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="ex-type-select"
                className="text-xs font-semibold text-[var(--neu-ink-muted)]"
              >
                {t('ex.typeLabel')}
              </label>
              <button
                type="button"
                onClick={openCatalogManager}
                className="text-[11px] font-semibold text-[#0D7377] dark:text-teal-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>{t('ex.editTypesLink')}</span>
              </button>
            </div>

            {exerciseTypes.length === 0 && !editingArchivedOption ? (
              <button
                type="button"
                onClick={openCatalogManager}
                className="neu-btn w-full min-h-[44px] px-3.5 rounded-xl text-xs font-semibold text-[#0D7377] dark:text-teal-300 cursor-pointer"
              >
                {t('ex.addFirstTypeBtn')}
              </button>
            ) : (
              <div className="neu-inset min-h-[44px] px-3 rounded-xl flex items-center gap-2">
                <Dumbbell className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
                <select
                  id="ex-type-select"
                  required
                  value={exerciseTypeId}
                  onChange={(e) => setExerciseTypeId(e.target.value)}
                  className="w-full bg-transparent text-sm font-semibold text-[var(--neu-ink)] focus:outline-none cursor-pointer"
                >
                  {editingArchivedOption && (
                    <option value={editingArchivedOption.id}>
                      {editingArchivedOption.name}
                    </option>
                  )}
                  {exerciseTypes.map((et) => (
                    <option key={et.id} value={et.id}>
                      {et.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {typeMap.get(exerciseTypeId)?.description && (
              <p className="mt-1 text-[11px] text-[var(--neu-ink-muted)]">
                {typeMap.get(exerciseTypeId)?.description}
              </p>
            )}
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ex-date"
                className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5"
              >
                {t('ex.dateLabel')}
              </label>
              <div className="neu-inset min-h-[44px] px-3 rounded-xl flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
                <input
                  id="ex-date"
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
                  htmlFor="ex-time"
                  className="text-xs font-semibold text-[var(--neu-ink-muted)]"
                >
                  {t('ex.timeLabel')}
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
                  id="ex-time"
                  type="time"
                  required
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full bg-transparent text-sm font-mono-num text-[var(--neu-ink)] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Duration: Hours & Minutes + Quick Presets */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--neu-ink-muted)]">
                {t('ex.durationLabel')}
              </span>
              <span className="text-[11px] font-mono-num font-bold text-[#0D7377] dark:text-teal-300">
                {t('ex.totalReadout', {
                  duration: formatDurationParts(parsedDuration.totalMinutes, hShort, mShort),
                  minutes: parsedDuration.totalMinutes,
                })}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {DURATION_PRESETS.map((preset) => {
                const presetMins = preset.hours * 60 + preset.minutes;
                const selected = parsedDuration.totalMinutes === presetMins;
                const label = formatDurationParts(presetMins, hShort, mShort);
                return (
                  <button
                    key={presetMins}
                    type="button"
                    onClick={() => {
                      setHoursInput(String(preset.hours));
                      setMinutesInput(String(preset.minutes));
                    }}
                    aria-pressed={selected}
                    className={`min-h-[34px] px-2.5 rounded-xl text-xs font-mono-num font-semibold whitespace-nowrap cursor-pointer transition-all ${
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

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="ex-hours"
                  className="block text-[11px] font-semibold text-[var(--neu-ink-muted)] mb-1"
                >
                  {t('ex.hoursLabel')}
                </label>
                <div className="neu-inset min-h-[44px] px-3 rounded-xl flex items-center gap-2">
                  <Timer className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
                  <input
                    id="ex-hours"
                    type="number"
                    min={0}
                    max={24}
                    step={1}
                    value={hoursInput}
                    onChange={(e) => setHoursInput(e.target.value)}
                    className="w-full bg-transparent text-sm font-mono-num font-semibold text-[var(--neu-ink)] focus:outline-none"
                  />
                  <span className="text-xs font-mono-num text-[var(--neu-ink-muted)]">
                    {hShort}
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="ex-minutes"
                  className="block text-[11px] font-semibold text-[var(--neu-ink-muted)] mb-1"
                >
                  {t('ex.minutesLabel')}
                </label>
                <div className="neu-inset min-h-[44px] px-3 rounded-xl flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
                  <input
                    id="ex-minutes"
                    type="number"
                    min={0}
                    max={59}
                    step={1}
                    value={minutesInput}
                    onChange={(e) => setMinutesInput(e.target.value)}
                    className="w-full bg-transparent text-sm font-mono-num font-semibold text-[var(--neu-ink)] focus:outline-none"
                  />
                  <span className="text-xs font-mono-num text-[var(--neu-ink-muted)]">
                    {mShort}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label
              htmlFor="ex-notes"
              className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5"
            >
              {t('ex.notesLabel')}
            </label>
            <textarea
              id="ex-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t('ex.notesPh')}
              maxLength={600}
              className="neu-inset w-full rounded-2xl p-3.5 text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] resize-y focus:outline-2 focus:outline-[#0D7377]"
            />
          </div>

          <button
            type="submit"
            disabled={saving || (exerciseTypes.length === 0 && !editingArchivedOption)}
            className="neu-cta w-full min-h-[48px] px-5 rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>
              {saving
                ? t('common.encryptingSaving')
                : editingId
                  ? t('ex.updateBtn')
                  : t('ex.saveBtn')}
            </span>
          </button>

          <p className="text-[11px] text-[var(--neu-ink-muted)] leading-relaxed">
            {t('ex.storageNote', { name: targetPersonDisplayName })}
          </p>
        </form>

        {/* Right 7 Cols: Saved Exercise Log */}
        <section className="lg:col-span-7 neu-raised rounded-3xl p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-lg font-bold">
              {t('ex.savedTitle', { name: displayPersonName })}
            </h2>
            <p className="text-xs text-[var(--neu-ink-muted)] mt-0.5">
              {t('ex.savedSub')}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-7 relative">
              <Search className="w-4 h-4 text-[var(--neu-ink-muted)] absolute start-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('ex.searchPh')}
                className="neu-inset w-full min-h-[44px] ps-11 pe-4 rounded-2xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
              />
            </div>

            <div className="sm:col-span-5">
              <select
                aria-label={t('ex.filterByType')}
                value={filterTypeId}
                onChange={(e) => setFilterTypeId(e.target.value)}
                className="neu-inset w-full min-h-[44px] px-3.5 rounded-2xl text-xs font-semibold bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377] cursor-pointer"
              >
                <option value="all">{t('ex.allTypesOption')}</option>
                {exerciseTypes.map((et) => (
                  <option key={et.id} value={et.id}>
                    {et.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredExercises.length === 0 ? (
            <div className="neu-inset rounded-2xl py-10 px-6 text-center space-y-2">
              <p className="text-sm font-semibold text-[var(--neu-ink)]">
                {exercises.length === 0
                  ? t('ex.emptyTitle', { name: displayPersonName })
                  : t('ex.emptySearchTitle')}
              </p>
              <p className="text-xs text-[var(--neu-ink-muted)] max-w-md mx-auto">
                {exercises.length === 0
                  ? t('ex.emptyBody')
                  : t('diag.emptySearchBody')}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--neu-divider)]">
              {filteredExercises.map((rec) => {
                const isEditing = editingId === rec.id;
                const isConfirming = confirmDeleteId === rec.id;
                const typeName = resolveTypeName(rec);
                const durationStr = formatDurationParts(rec.totalMinutes, hShort, mShort);

                return (
                  <article
                    key={rec.id}
                    className={`py-4 first:pt-1 last:pb-1 space-y-2 ${isEditing ? 'opacity-95' : ''}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <h3 className="text-base font-bold text-[var(--neu-ink)]">
                            {typeName}
                          </h3>
                          <span aria-hidden="true" className="text-[var(--neu-ink-muted)]">
                            ·
                          </span>
                          <span className="text-sm font-bold font-mono-num text-[#0D7377] dark:text-teal-300">
                            {durationStr}
                          </span>
                          <span className="text-xs font-mono-num text-[var(--neu-ink-muted)]">
                            ({t('ex.chartAxisMin', { n: rec.totalMinutes })})
                          </span>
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
                            onClick={() => void handleConfirmDeleteRecord(rec)}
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
                            aria-label={`${t('common.edit')} ${typeName}`}
                            className="neu-btn min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[#0D7377] dark:text-teal-300 cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(rec.id)}
                            aria-label={`${t('common.delete')} ${typeName}`}
                            className="neu-btn min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[#BE123C] dark:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>

                    {rec.notes && (
                      <p className="text-xs text-[var(--neu-ink-muted)] leading-relaxed whitespace-pre-wrap">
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

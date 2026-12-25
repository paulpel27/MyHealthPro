import React, { useMemo, useRef, useState, useEffect } from 'react';
import {
  Check,
  Plus,
  Shield,
  Calendar,
  Clock,
  Sparkles,
  CheckCircle2,
  Moon,
  Flame,
  Pill,
  Edit3,
  Trash2,
  X,
  RotateCcw,
  AlertCircle,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  CatalogItem,
  CheckInEntry,
  LoggedRelief,
  LoggedSymptom,
  MedicationRecord,
  PersonProfile,
  ReliefOutcome,
  SymptomCategory,
  ContextCategory,
} from '../types/health';
import { getDateKey, getTodayKey } from '../data/catalog';
import { useI18n } from '../i18n/I18nContext';

interface CheckInViewProps {
  activePerson: PersonProfile;
  activeMedications?: MedicationRecord[];
  entries: CheckInEntry[];
  selectedDateKey: string;
  onSelectDateKey: (dateKey: string) => void;
  editingEntryId: string | null;
  onSelectEditEntry: (entryId: string | null) => void;
  symptomCatalog: CatalogItem[];
  triggerCatalog: CatalogItem[];
  reliefCatalog: CatalogItem[];
  hiddenCatalogCount: number;
  onSaveEntry: (entry: CheckInEntry) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
  onAddCustomSymptom: (label: string, category: SymptomCategory) => Promise<CatalogItem | null>;
  onAddCustomTrigger: (label: string, category: ContextCategory) => Promise<CatalogItem | null>;
  onAddCustomRelief: (label: string) => Promise<CatalogItem | null>;
  onEditCatalogItem: (
    kind: 'symptom' | 'trigger' | 'relief',
    id: string,
    newLabel: string,
    newCategory?: SymptomCategory | ContextCategory | 'Relief'
  ) => Promise<void>;
  onDeleteCatalogItem: (kind: 'symptom' | 'trigger' | 'relief', id: string) => Promise<void>;
  onRestoreDefaultCatalog: () => Promise<void>;
  onNavigateToAdvisor: () => void;
  onOpenMedications?: (medicineName?: string) => void;
}

const SYMPTOM_CATEGORIES: Array<'All' | SymptomCategory> = [
  'All',
  'Head & Neuro',
  'Respiratory & Allergy',
  'Digestive',
  'Energy & Body',
];

const SYMPTOM_EDIT_CATEGORIES: SymptomCategory[] = [
  'Head & Neuro',
  'Respiratory & Allergy',
  'Digestive',
  'Energy & Body',
];

const CONTEXT_CATEGORIES: ContextCategory[] = [
  'Sleep',
  'Food & Drink',
  'Environment',
  'Stress & Routine',
];

const SLEEP_PRESETS = [
  { label: '< 5h', hours: 4.5, triggerId: 'sleep_under_6h' },
  { label: '5–6h', hours: 5.5, triggerId: 'sleep_under_6h' },
  { label: '6–7h', hours: 6.5, triggerId: 'sleep_6_7h' },
  { label: '7–8h', hours: 7.5, triggerId: 'sleep_7_plus' },
  { label: '8+ h', hours: 8.5, triggerId: 'sleep_7_plus' },
];

function getCurrentTimeInputValue(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function timestampToTimeInputValue(ts: number): string {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return getCurrentTimeInputValue();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function combineDateKeyAndTime(dateKey: string, timeStr: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = (timeStr || '00:00').split(':').map(Number);
  if (!y || !m || !d) return Date.now();
  const dt = new Date(y, m - 1, d, Number.isFinite(hh) ? hh : 0, Number.isFinite(mm) ? mm : 0, 0, 0);
  return dt.getTime();
}

function formatEntryDateAndTime(entry: CheckInEntry, locale: string): { dateLabel: string; timeLabel: string } {
  const [y, m, d] = entry.dateKey.split('-').map(Number);
  const dateObj = y && m && d ? new Date(y, m - 1, d) : new Date(entry.timestamp);
  const dateLabel = Number.isNaN(dateObj.getTime())
    ? entry.dateKey
    : `${entry.dateKey} (${dateObj.toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric' })})`;
  const tsDate = new Date(entry.timestamp);
  const timeLabel = Number.isNaN(tsDate.getTime())
    ? '—'
    : tsDate.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  return { dateLabel, timeLabel };
}

export const CheckInView: React.FC<CheckInViewProps> = ({
  activePerson,
  activeMedications = [],
  entries,
  selectedDateKey,
  onSelectDateKey,
  editingEntryId,
  onSelectEditEntry,
  symptomCatalog,
  triggerCatalog,
  reliefCatalog,
  hiddenCatalogCount,
  onSaveEntry,
  onDeleteEntry,
  onAddCustomSymptom,
  onAddCustomTrigger,
  onAddCustomRelief,
  onEditCatalogItem,
  onDeleteCatalogItem,
  onRestoreDefaultCatalog,
  onNavigateToAdvisor,
  onOpenMedications,
}) => {
  const { t, locale, personName, categoryLabel, severityLabel, outcomeLabel, symptomLabel, triggerLabel, reliefLabel } = useI18n();
  const activePersonDisplayName = personName(activePerson.name, activePerson.id);
  const editingEntry = useMemo(
    () => (editingEntryId ? entries.find((e) => e.id === editingEntryId) ?? null : null),
    [entries, editingEntryId]
  );

  const [registrationTime, setRegistrationTime] = useState<string>(() => getCurrentTimeInputValue());
  const [symptoms, setSymptoms] = useState<LoggedSymptom[]>([]);
  const [triggers, setTriggers] = useState<string[]>([]);
  const [reliefs, setReliefs] = useState<LoggedRelief[]>([]);
  const [sleepHours, setSleepHours] = useState<number | null>(null);
  const [stressLevel, setStressLevel] = useState<1 | 2 | 3 | 4 | 5 | null>(null);
  const [notes, setNotes] = useState('');

  const [symptomFilter, setSymptomFilter] = useState<'All' | SymptomCategory>('All');
  const [customSymptomText, setCustomSymptomText] = useState('');
  const [customSymptomCategory, setCustomSymptomCategory] = useState<SymptomCategory>('Energy & Body');
  const [customTriggerText, setCustomTriggerText] = useState('');
  const [customTriggerCategory, setCustomTriggerCategory] = useState<ContextCategory>('Food & Drink');
  const [customReliefText, setCustomReliefText] = useState('');

  // Manage (edit/delete) catalog items state
  const [manageSection, setManageSection] = useState<'symptom' | 'trigger' | 'relief' | null>(null);
  const [editingItem, setEditingItem] = useState<{
    kind: 'symptom' | 'trigger' | 'relief';
    id: string;
    label: string;
    category: SymptomCategory | ContextCategory | 'Relief';
  } | null>(null);

  // Save / delete status & errors
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmDeleteEntryId, setConfirmDeleteEntryId] = useState<string | null>(null);
  const [savedListTab, setSavedListTab] = useState<'day' | 'all'>('all');

  const prevEditingIdRef = useRef<string | null>(editingEntry?.id ?? null);

  // Hydrate form when entering edit mode, and reset if an edited entry is cleared/deleted externally
  useEffect(() => {
    const currentId = editingEntry?.id ?? null;
    if (editingEntry) {
      setSymptoms(editingEntry.symptoms.map((s) => ({ ...s })));
      setTriggers([...editingEntry.triggers]);
      setReliefs((editingEntry.reliefs ?? []).map((r) => ({ ...r })));
      setSleepHours(editingEntry.sleepHours);
      setStressLevel(editingEntry.stressLevel);
      setNotes(editingEntry.notes);
      setRegistrationTime(timestampToTimeInputValue(editingEntry.timestamp));
      setSaveError(null);
    } else if (prevEditingIdRef.current !== null) {
      setSymptoms([]);
      setTriggers([]);
      setReliefs([]);
      setSleepHours(null);
      setStressLevel(null);
      setNotes('');
      setRegistrationTime(getCurrentTimeInputValue());
      setSaveError(null);
    }
    prevEditingIdRef.current = currentId;
  }, [editingEntry?.id]);

  // Keep custom symptom category synced with selected filter when not 'All'
  useEffect(() => {
    if (symptomFilter !== 'All') {
      setCustomSymptomCategory(symptomFilter);
    }
  }, [symptomFilter]);

  const resetDraftForm = () => {
    setSymptoms([]);
    setTriggers([]);
    setReliefs([]);
    setSleepHours(null);
    setStressLevel(null);
    setNotes('');
    setRegistrationTime(getCurrentTimeInputValue());
    setSaveError(null);
  };

  const handleStartNewRegistration = () => {
    onSelectEditEntry(null);
    resetDraftForm();
    setSaveFeedback(null);
  };

  const handleStartEditEntry = (entry: CheckInEntry) => {
    onSelectDateKey(entry.dateKey);
    onSelectEditEntry(entry.id);
    setSymptoms(entry.symptoms.map((s) => ({ ...s })));
    setTriggers([...entry.triggers]);
    setReliefs((entry.reliefs ?? []).map((r) => ({ ...r })));
    setSleepHours(entry.sleepHours);
    setStressLevel(entry.stressLevel);
    setNotes(entry.notes);
    setRegistrationTime(timestampToTimeInputValue(entry.timestamp));
    setSaveFeedback(null);
    setSaveError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDateChange = (nextDateKey: string) => {
    onSelectDateKey(nextDateKey);
    if (!editingEntry) {
      setRegistrationTime(getCurrentTimeInputValue());
    }
  };

  const recentDates = useMemo(() => {
    const today = new Date();
    const list: Array<{
      dateKey: string;
      weekday: string;
      dayNum: string;
      isToday: boolean;
      logCount: number;
    }> = [];
    const countMap = new Map<string, number>();
    for (const e of entries) {
      countMap.set(e.dateKey, (countMap.get(e.dateKey) ?? 0) + 1);
    }
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const dk = getDateKey(d);
      list.push({
        dateKey: dk,
        weekday: d.toLocaleDateString(locale, { weekday: 'short' }),
        dayNum: String(d.getDate()),
        isToday: i === 0,
        logCount: countMap.get(dk) ?? 0,
      });
    }
    return list;
  }, [entries, locale]);

  const filteredSymptoms = useMemo(() => {
    if (symptomFilter === 'All') return symptomCatalog;
    return symptomCatalog.filter((s) => s.category === symptomFilter);
  }, [symptomCatalog, symptomFilter]);

  const entriesForSelectedDay = useMemo(
    () =>
      entries
        .filter((e) => e.dateKey === selectedDateKey)
        .sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0)),
    [entries, selectedDateKey]
  );

  const displayedSavedEntries = useMemo(
    () => (savedListTab === 'day' ? entriesForSelectedDay : entries.slice(0, 25)),
    [savedListTab, entriesForSelectedDay, entries]
  );

  const uniqueLoggedDays = useMemo(() => new Set(entries.map((e) => e.dateKey)).size, [entries]);

  const toggleSymptom = (item: CatalogItem) => {
    setSaveFeedback(null);
    setSaveError(null);
    setSymptoms((prev) => {
      const exists = prev.find((s) => s.id === item.id);
      if (exists) return prev.filter((s) => s.id !== item.id);
      return [...prev, { id: item.id, label: item.label, severity: 3 }];
    });
  };

  const setSymptomSeverity = (id: string, severity: 1 | 2 | 3 | 4 | 5) => {
    setSaveFeedback(null);
    setSymptoms((prev) => prev.map((s) => (s.id === id ? { ...s, severity } : s)));
  };

  const toggleTrigger = (id: string) => {
    setSaveFeedback(null);
    setSaveError(null);
    setTriggers((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));
  };

  const toggleRelief = (item: CatalogItem) => {
    setSaveFeedback(null);
    setSaveError(null);
    setReliefs((prev) => {
      const exists = prev.find((r) => r.id === item.id);
      if (exists) return prev.filter((r) => r.id !== item.id);
      return [...prev, { id: item.id, label: item.label, outcome: 'helped' }];
    });
  };

  const setReliefOutcome = (id: string, outcome: ReliefOutcome) => {
    setSaveFeedback(null);
    setReliefs((prev) => prev.map((r) => (r.id === id ? { ...r, outcome } : r)));
  };

  const handleSleepSelect = (hours: number, linkedTriggerId: string) => {
    setSaveFeedback(null);
    if (sleepHours === hours) {
      setSleepHours(null);
      setTriggers((prev) =>
        prev.filter((t) => t !== 'sleep_under_6h' && t !== 'sleep_6_7h' && t !== 'sleep_7_plus')
      );
      return;
    }
    setSleepHours(hours);
    setTriggers((prev) => {
      const withoutSleep = prev.filter(
        (t) => t !== 'sleep_under_6h' && t !== 'sleep_6_7h' && t !== 'sleep_7_plus'
      );
      return [...withoutSleep, linkedTriggerId];
    });
  };

  const handleStressSelect = (level: 1 | 2 | 3 | 4 | 5) => {
    setSaveFeedback(null);
    if (stressLevel === level) {
      setStressLevel(null);
      setTriggers((prev) => prev.filter((t) => t !== 'high_stress'));
      return;
    }
    setStressLevel(level);
    setTriggers((prev) => {
      const withoutStress = prev.filter((t) => t !== 'high_stress');
      return level >= 4 ? [...withoutStress, 'high_stress'] : withoutStress;
    });
  };

  const handleAddSymptomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customSymptomText.trim();
    if (!cleaned) return;
    setSaveError(null);
    try {
      const created = await onAddCustomSymptom(cleaned, customSymptomCategory);
      if (created) {
        setSymptoms((prev) =>
          prev.some((s) => s.id === created.id)
            ? prev
            : [...prev, { id: created.id, label: created.label, severity: 3 }]
        );
      }
      setCustomSymptomText('');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : t('checkin.errSave'));
    }
  };

  const handleAddTriggerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customTriggerText.trim();
    if (!cleaned) return;
    setSaveError(null);
    try {
      const created = await onAddCustomTrigger(cleaned, customTriggerCategory);
      if (created) {
        setTriggers((prev) => (prev.includes(created.id) ? prev : [...prev, created.id]));
      }
      setCustomTriggerText('');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : t('checkin.errSave'));
    }
  };

  const handleAddReliefSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customReliefText.trim();
    if (!cleaned) return;
    setSaveError(null);
    try {
      const created = await onAddCustomRelief(cleaned);
      if (created) {
        setReliefs((prev) =>
          prev.some((r) => r.id === created.id)
            ? prev
            : [...prev, { id: created.id, label: created.label, outcome: 'helped' }]
        );
      }
      setCustomReliefText('');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : t('checkin.errSave'));
    }
  };

  const handleSaveCatalogEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    const cleaned = editingItem.label.trim();
    if (!cleaned) return;
    setSaveError(null);
    try {
      await onEditCatalogItem(editingItem.kind, editingItem.id, cleaned, editingItem.category);
      if (editingItem.kind === 'symptom') {
        setSymptoms((prev) =>
          prev.map((s) => (s.id === editingItem.id ? { ...s, label: cleaned } : s))
        );
      } else if (editingItem.kind === 'relief') {
        setReliefs((prev) =>
          prev.map((r) => (r.id === editingItem.id ? { ...r, label: cleaned } : r))
        );
      }
      setEditingItem(null);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : t('checkin.errSave'));
    }
  };

  const handleDeleteCatalog = async (kind: 'symptom' | 'trigger' | 'relief', id: string) => {
    setSaveError(null);
    try {
      await onDeleteCatalogItem(kind, id);
      if (kind === 'symptom') {
        setSymptoms((prev) => prev.filter((s) => s.id !== id));
      } else if (kind === 'trigger') {
        setTriggers((prev) => prev.filter((t) => t !== id));
      } else {
        setReliefs((prev) => prev.filter((r) => r.id !== id));
      }
      if (editingItem?.id === id) setEditingItem(null);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : t('checkin.errSave'));
    }
  };

  const handleSave = async (clearDay = false) => {
    setSaveError(null);
    setSaveFeedback(null);
    setSaving(true);
    try {
      const effectiveTime = registrationTime || getCurrentTimeInputValue();
      const entryTimestamp = combineDateKeyAndTime(selectedDateKey, effectiveTime);
      const isUpdating = Boolean(editingEntry);
      const entryId = editingEntry
        ? editingEntry.id
        : `entry_${selectedDateKey}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

      const entry: CheckInEntry = {
        id: entryId,
        dateKey: selectedDateKey,
        timestamp: entryTimestamp,
        symptoms: clearDay ? [] : symptoms,
        triggers,
        reliefs: clearDay ? [] : reliefs,
        sleepHours,
        stressLevel,
        notes: notes.trim(),
      };

      await onSaveEntry(entry);

      if (isUpdating) {
        onSelectEditEntry(null);
        resetDraftForm();
        setSaveFeedback(t('checkin.fbUpdated', { date: selectedDateKey, time: effectiveTime }));
      } else {
        resetDraftForm();
        setSaveFeedback(
          clearDay
            ? t('checkin.fbSavedClear', { date: selectedDateKey, time: effectiveTime })
            : t('checkin.fbSaved', { date: selectedDateKey, time: effectiveTime })
        );
      }
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : t('checkin.errSave')
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeleteEntry = async (id: string) => {
    setSaveError(null);
    try {
      await onDeleteEntry(id);
      if (editingEntryId === id) {
        onSelectEditEntry(null);
        resetDraftForm();
      }
      setConfirmDeleteEntryId(null);
      setSaveFeedback(t('checkin.fbDeleted'));
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : t('checkin.errSave'));
    }
  };

  const todayKey = getTodayKey();
  const isTodaySelected = selectedDateKey === todayKey;

  const symptomNameMap = useMemo(
    () => new Map(symptomCatalog.map((s) => [s.id, s.label])),
    [symptomCatalog]
  );

  const triggerNameMap = useMemo(
    () => new Map(triggerCatalog.map((tr) => [tr.id, tr.label])),
    [triggerCatalog]
  );

  const reliefNameMap = useMemo(
    () => new Map(reliefCatalog.map((r) => [r.id, r.label])),
    [reliefCatalog]
  );

  const resolveSym = (id: string, fallback: string) => symptomNameMap.get(id) ?? symptomLabel(id, fallback);
  const resolveTrig = (id: string) => triggerNameMap.get(id) ?? triggerLabel(id, id);
  const resolveRel = (id: string, fallback: string) => reliefNameMap.get(id) ?? reliefLabel(id, fallback);

  return (
    <div className="space-y-6">
      {/* Top Day Strip, Exact Date & Registration Time */}
      <section className="neu-raised rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {t('checkin.title')}
            </h1>
            <p className="mt-1 text-sm text-[var(--neu-ink-muted)]">
              {t('checkin.subtitle')}
            </p>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
            {recentDates.map((d) => {
              const active = d.dateKey === selectedDateKey;
              return (
                <button
                  key={d.dateKey}
                  type="button"
                  onClick={() => handleDateChange(d.dateKey)}
                  className={`min-w-[54px] min-h-[58px] px-2.5 py-2 rounded-2xl flex flex-col items-center justify-center shrink-0 cursor-pointer transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D7377] ${
                    active ? 'neu-cta text-white' : 'neu-btn text-[var(--neu-ink)]'
                  }`}
                >
                  <span className={`text-[11px] font-medium ${active ? 'text-teal-100' : 'text-[var(--neu-ink-muted)]'}`}>
                    {d.isToday ? t('common.today') : d.weekday}
                  </span>
                  <span className="text-base font-bold font-mono-num leading-tight mt-0.5">
                    {d.dayNum}
                  </span>
                  {d.logCount > 0 && (
                    <span
                      aria-label={`${d.logCount}`}
                      className={`mt-0.5 text-[9px] font-mono-num font-bold leading-none ${
                        active ? 'text-white' : 'text-[#0D7377] dark:text-teal-400'
                      }`}
                    >
                      ·{d.logCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Explicit Date + Time of Registration bar */}
        <div className="pt-3 border-t border-[var(--neu-divider)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="neu-inset min-h-[42px] px-3 rounded-xl inline-flex items-center gap-2 text-xs font-semibold text-[var(--neu-ink-muted)]">
              <Calendar className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
              <span>{t('common.date')}</span>
              <input
                type="date"
                max={todayKey}
                value={selectedDateKey}
                onChange={(e) => {
                  if (e.target.value) handleDateChange(e.target.value);
                }}
                aria-label={t('common.date')}
                className="bg-transparent font-mono-num font-bold text-[var(--neu-ink)] focus:outline-none cursor-pointer"
              />
            </label>

            <label className="neu-inset min-h-[42px] px-3 rounded-xl inline-flex items-center gap-2 text-xs font-semibold text-[var(--neu-ink-muted)]">
              <Clock className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
              <span>{t('common.time')}</span>
              <input
                type="time"
                value={registrationTime}
                onChange={(e) => setRegistrationTime(e.target.value)}
                aria-label={t('common.time')}
                className="bg-transparent font-mono-num font-bold text-[var(--neu-ink)] focus:outline-none cursor-pointer"
              />
            </label>

            <button
              type="button"
              onClick={() => {
                onSelectDateKey(getTodayKey());
                setRegistrationTime(getCurrentTimeInputValue());
              }}
              className="neu-btn min-h-[42px] px-3 rounded-xl text-xs font-semibold text-[#0D7377] dark:text-teal-300 cursor-pointer"
            >
              {t('common.setNow')}
            </button>
          </div>

          {editingEntry && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#B45309] dark:text-amber-300">
                {t('checkin.editingBanner', {
                  date: editingEntry.dateKey,
                  time: timestampToTimeInputValue(editingEntry.timestamp),
                })}
              </span>
              <button
                type="button"
                onClick={handleStartNewRegistration}
                className="neu-btn min-h-[38px] px-3 rounded-xl text-xs font-semibold text-[var(--neu-ink)] inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>{t('checkin.cancelEdit')}</span>
              </button>
            </div>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Columns: Symptoms + Context Triggers + Reliefs */}
        <div className="lg:col-span-7 space-y-6">
          {/* 1. Symptom Selector Card */}
          <section className="neu-raised rounded-3xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">{t('checkin.section1Title')}</h2>
                <p className="text-xs text-[var(--neu-ink-muted)] mt-0.5">
                  {t('checkin.section1Sub', { date: selectedDateKey, time: registrationTime })}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono-num text-[var(--neu-ink-muted)]">
                  {t('checkin.selectedCount', { count: symptoms.length })}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setManageSection((cur) => (cur === 'symptom' ? null : 'symptom'));
                    setEditingItem(null);
                  }}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    manageSection === 'symptom'
                      ? 'neu-btn-selected text-[#0D7377] dark:text-teal-300'
                      : 'neu-btn text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>{manageSection === 'symptom' ? t('checkin.doneEditing') : t('checkin.editDeleteItems')}</span>
                </button>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-1">
              {SYMPTOM_CATEGORIES.map((cat) => {
                const active = symptomFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSymptomFilter(cat)}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                      active
                        ? 'neu-btn-selected text-[#0D7377] dark:text-teal-300'
                        : 'neu-btn text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)]'
                    }`}
                  >
                    {categoryLabel(cat)}
                  </button>
                );
              })}
            </div>

            {editingItem?.kind === 'symptom' && (
              <form
                onSubmit={(e) => void handleSaveCatalogEdit(e)}
                className="mt-4 neu-inset rounded-2xl p-3.5 flex flex-col sm:flex-row gap-2"
              >
                <input
                  type="text"
                  value={editingItem.label}
                  onChange={(e) => setEditingItem({ ...editingItem, label: e.target.value })}
                  maxLength={48}
                  aria-label={t('common.edit')}
                  className="neu-raised-sm flex-1 min-h-[40px] px-3 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
                />
                <select
                  value={editingItem.category}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, category: e.target.value as SymptomCategory })
                  }
                  aria-label={t('vitals.category')}
                  className="neu-raised-sm min-h-[40px] px-2.5 rounded-xl text-xs font-semibold bg-transparent text-[var(--neu-ink)]"
                >
                  {SYMPTOM_EDIT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {categoryLabel(cat)}
                    </option>
                  ))}
                </select>
                <div className="flex gap-1.5">
                  <button type="submit" className="neu-cta min-h-[40px] px-3.5 rounded-xl text-xs font-bold cursor-pointer">
                    {t('common.save')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingItem(null)}
                    className="neu-btn min-h-[40px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    {t('common.cancel')}
                  </button>
                </div>
              </form>
            )}

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {filteredSymptoms.map((item) => {
                const selected = symptoms.find((s) => s.id === item.id);
                if (manageSection === 'symptom') {
                  return (
                    <div
                      key={item.id}
                      className="neu-inset min-h-[48px] px-3 py-2 rounded-2xl flex items-center justify-between gap-2"
                    >
                      <span className="text-sm font-medium text-[var(--neu-ink)] truncate">
                        {item.label}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setEditingItem({
                              kind: 'symptom',
                              id: item.id,
                              label: item.label,
                              category: item.category as SymptomCategory,
                            })
                          }
                          aria-label={`${t('common.edit')} ${item.label}`}
                          className="neu-btn min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[#0D7377] dark:text-teal-300 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteCatalog('symptom', item.id)}
                          aria-label={`${t('common.delete')} ${item.label}`}
                          className="neu-btn min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[#BE123C] dark:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleSymptom(item)}
                    aria-pressed={Boolean(selected)}
                    className={`min-h-[48px] px-3.5 py-2.5 rounded-2xl text-start flex items-center justify-between gap-2 cursor-pointer transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D7377] ${
                      selected
                        ? 'neu-btn-selected text-[#0D7377] dark:text-teal-300 font-semibold'
                        : 'neu-btn text-[var(--neu-ink)] font-medium'
                    }`}
                  >
                    <span className="text-sm truncate">{item.label}</span>
                    {selected && <Check className="w-4 h-4 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {symptoms.length > 0 && (
              <div className="mt-5 pt-5 border-t border-[var(--neu-divider)] space-y-3">
                <p className="text-xs font-semibold text-[var(--neu-ink-muted)]">
                  {t('checkin.adjustSeverity')}
                </p>
                {symptoms.map((sym) => {
                  const symDisplay = resolveSym(sym.id, sym.label);
                  return (
                  <div
                    key={sym.id}
                    className="neu-inset rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center justify-between sm:justify-start gap-2 text-sm">
                      <span className="font-semibold text-[var(--neu-ink)]">{symDisplay}</span>
                      <span className="text-xs text-[var(--neu-ink-muted)] font-mono-num">
                        · {sym.severity}/5 ({severityLabel(sym.severity)})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="grid grid-cols-5 gap-1.5 flex-1 sm:w-52">
                        {([1, 2, 3, 4, 5] as const).map((lvl) => {
                          const isLevel = sym.severity === lvl;
                          return (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() => setSymptomSeverity(sym.id, lvl)}
                              aria-label={`${symDisplay} ${lvl} ${severityLabel(lvl)}`}
                              className={`min-h-[40px] rounded-xl text-xs font-bold font-mono-num cursor-pointer transition-all ${
                                isLevel
                                  ? lvl >= 4
                                    ? 'bg-[#BE123C] text-white shadow-xs'
                                    : lvl === 3
                                      ? 'bg-[#B45309] text-white shadow-xs'
                                      : 'bg-[#0D7377] text-white shadow-xs'
                                  : 'neu-btn text-[var(--neu-ink-muted)]'
                              }`}
                            >
                              {lvl}
                            </button>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        onClick={() => setSymptoms((prev) => prev.filter((s) => s.id !== sym.id))}
                        aria-label={`${t('common.delete')} ${symDisplay}`}
                        className="neu-btn min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[var(--neu-ink-muted)] hover:text-[#BE123C] cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  );
                })}
              </div>
            )}

            <form
              onSubmit={(e) => void handleAddSymptomSubmit(e)}
              className="mt-5 pt-4 border-t border-[var(--neu-divider)] flex flex-col sm:flex-row gap-2.5"
            >
              <input
                type="text"
                value={customSymptomText}
                onChange={(e) => setCustomSymptomText(e.target.value)}
                placeholder={t('checkin.addSymptomPlaceholder')}
                maxLength={48}
                className="neu-inset flex-1 min-h-[44px] px-4 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
              />
              <select
                value={customSymptomCategory}
                onChange={(e) => setCustomSymptomCategory(e.target.value as SymptomCategory)}
                aria-label={t('vitals.category')}
                className="neu-inset min-h-[44px] px-3 rounded-xl text-xs font-semibold bg-transparent text-[var(--neu-ink)]"
              >
                {SYMPTOM_EDIT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {categoryLabel(cat)}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="neu-btn min-h-[44px] px-4 rounded-xl text-sm font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{t('common.add')}</span>
              </button>
            </form>
          </section>

          {/* 2. Quick Context Tags & Sleep/Stress Card */}
          <section className="neu-raised rounded-3xl p-5 sm:p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">{t('checkin.section2Title')}</h2>
                <p className="text-xs text-[var(--neu-ink-muted)] mt-0.5">
                  {t('checkin.section2Sub')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setManageSection((cur) => (cur === 'trigger' ? null : 'trigger'));
                  setEditingItem(null);
                }}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  manageSection === 'trigger'
                    ? 'neu-btn-selected text-[#0D7377] dark:text-teal-300'
                    : 'neu-btn text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{manageSection === 'trigger' ? t('checkin.doneEditing') : t('checkin.editDeleteItems')}</span>
              </button>
            </div>

            {editingItem?.kind === 'trigger' && (
              <form
                onSubmit={(e) => void handleSaveCatalogEdit(e)}
                className="neu-inset rounded-2xl p-3.5 flex flex-col sm:flex-row gap-2"
              >
                <input
                  type="text"
                  value={editingItem.label}
                  onChange={(e) => setEditingItem({ ...editingItem, label: e.target.value })}
                  maxLength={48}
                  aria-label={t('common.edit')}
                  className="neu-raised-sm flex-1 min-h-[40px] px-3 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
                />
                <select
                  value={editingItem.category}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, category: e.target.value as ContextCategory })
                  }
                  aria-label={t('vitals.category')}
                  className="neu-raised-sm min-h-[40px] px-2.5 rounded-xl text-xs font-semibold bg-transparent text-[var(--neu-ink)]"
                >
                  {CONTEXT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {categoryLabel(cat)}
                    </option>
                  ))}
                </select>
                <div className="flex gap-1.5">
                  <button type="submit" className="neu-cta min-h-[40px] px-3.5 rounded-xl text-xs font-bold cursor-pointer">
                    {t('common.save')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingItem(null)}
                    className="neu-btn min-h-[40px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    {t('common.cancel')}
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--neu-ink-muted)] mb-2.5">
                  <Moon className="w-3.5 h-3.5 text-[#0D7377] dark:text-teal-400" />
                  <span>{t('checkin.sleepLastNight')}</span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {SLEEP_PRESETS.map((preset) => {
                    const active = sleepHours === preset.hours;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => handleSleepSelect(preset.hours, preset.triggerId)}
                        className={`min-h-[44px] rounded-xl text-xs font-semibold font-mono-num cursor-pointer transition-all ${
                          active
                            ? 'neu-btn-selected text-[#0D7377] dark:text-teal-300'
                            : 'neu-btn text-[var(--neu-ink)]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--neu-ink-muted)] mb-2.5">
                  <Flame className="w-3.5 h-3.5 text-[#0D7377] dark:text-teal-400" />
                  <span>{t('checkin.stressLevel')}</span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {([1, 2, 3, 4, 5] as const).map((lvl) => {
                    const active = stressLevel === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => handleStressSelect(lvl)}
                        className={`min-h-[44px] rounded-xl text-xs font-bold font-mono-num cursor-pointer transition-all ${
                          active
                            ? 'neu-btn-selected text-[#0D7377] dark:text-teal-300'
                            : 'neu-btn text-[var(--neu-ink)]'
                        }`}
                      >
                        {lvl}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-5">
              {CONTEXT_CATEGORIES.map((category) => {
                const items = triggerCatalog.filter((tr) => tr.category === category);
                if (items.length === 0) return null;
                return (
                  <div key={category}>
                    <h3 className="text-xs font-semibold text-[var(--neu-ink-muted)] mb-2.5">
                      {categoryLabel(category)}
                    </h3>
                    <div className="flex flex-wrap gap-2.5">
                      {items.map((item) => {
                        const active = triggers.includes(item.id);
                        if (manageSection === 'trigger') {
                          return (
                            <div
                              key={item.id}
                              className="neu-inset min-h-[44px] ps-3 pe-2 py-1.5 rounded-xl inline-flex items-center gap-2"
                            >
                              <span className="text-sm font-medium text-[var(--neu-ink)]">{item.label}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingItem({
                                    kind: 'trigger',
                                    id: item.id,
                                    label: item.label,
                                    category: item.category as ContextCategory,
                                  })
                                }
                                aria-label={`${t('common.edit')} ${item.label}`}
                                className="neu-btn min-h-[30px] min-w-[30px] rounded-lg flex items-center justify-center text-[#0D7377] dark:text-teal-300 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteCatalog('trigger', item.id)}
                                aria-label={`${t('common.delete')} ${item.label}`}
                                className="neu-btn min-h-[30px] min-w-[30px] rounded-lg flex items-center justify-center text-[#BE123C] dark:text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          );
                        }

                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => toggleTrigger(item.id)}
                            aria-pressed={active}
                            className={`min-h-[44px] px-3.5 py-2 rounded-xl text-sm inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D7377] ${
                              active
                                ? 'neu-btn-selected text-[#0D7377] dark:text-teal-300 font-semibold'
                                : 'neu-btn text-[var(--neu-ink)] font-medium'
                            }`}
                          >
                            {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                            <span>{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={(e) => void handleAddTriggerSubmit(e)}
              className="pt-4 border-t border-[var(--neu-divider)] flex flex-col sm:flex-row gap-2.5"
            >
              <input
                type="text"
                value={customTriggerText}
                onChange={(e) => setCustomTriggerText(e.target.value)}
                placeholder={t('checkin.addTriggerPlaceholder')}
                maxLength={48}
                className="neu-inset flex-1 min-h-[44px] px-4 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
              />
              <select
                value={customTriggerCategory}
                onChange={(e) => setCustomTriggerCategory(e.target.value as ContextCategory)}
                aria-label={t('vitals.category')}
                className="neu-inset min-h-[44px] px-3 rounded-xl text-xs font-semibold bg-transparent text-[var(--neu-ink)]"
              >
                {CONTEXT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {categoryLabel(cat)}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="neu-btn min-h-[44px] px-4 rounded-xl text-sm font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{t('common.add')}</span>
              </button>
            </form>
          </section>

          {/* 3. Medication & Relief Taken */}
          <section className="neu-raised rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Pill className="w-4 h-4 text-[#0D7377] dark:text-teal-400" />
                  <span>{t('checkin.section3Title')}</span>
                </h2>
                <p className="text-xs text-[var(--neu-ink-muted)] mt-0.5">
                  {t('checkin.section3Sub')}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono-num text-[var(--neu-ink-muted)]">
                  {t('checkin.loggedCount', { count: reliefs.length })}
                </span>
                {onOpenMedications && (
                  <button
                    type="button"
                    onClick={() => onOpenMedications()}
                    className="neu-btn min-h-[36px] px-3 rounded-xl text-xs font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('meds.scheduleBtn')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setManageSection((cur) => (cur === 'relief' ? null : 'relief'));
                    setEditingItem(null);
                  }}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    manageSection === 'relief'
                      ? 'neu-btn-selected text-[#0D7377] dark:text-teal-300'
                      : 'neu-btn text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>{manageSection === 'relief' ? t('checkin.doneEditing') : t('checkin.editDeleteItems')}</span>
                </button>
              </div>
            </div>

            {activeMedications.length > 0 && (
              <div className="neu-inset rounded-2xl p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[var(--neu-ink)]">
                    {t('meds.activeForPerson', { name: activePersonDisplayName })}
                  </p>
                  {onOpenMedications && (
                    <button
                      type="button"
                      onClick={() => onOpenMedications()}
                      className="text-xs font-semibold text-[#0D7377] dark:text-teal-300 hover:underline cursor-pointer"
                    >
                      {t('common.edit')}
                    </button>
                  )}
                </div>
                <div className="divide-y divide-[var(--neu-divider)]">
                  {activeMedications.slice(0, 5).map((med) => {
                    const doseText = [med.dosage?.trim(), med.dailyDoses?.trim()].filter(Boolean).join(' · ');
                    return (
                      <div key={med.id} className="py-1.5 first:pt-0 last:pb-0 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs">
                        <div className="flex flex-wrap items-baseline gap-1.5">
                          <span className="font-bold text-[var(--neu-ink)]">{med.medicine}</span>
                          {doseText && (
                            <>
                              <span aria-hidden="true" className="text-[var(--neu-ink-muted)]">·</span>
                              <span className="font-semibold text-[#0D7377] dark:text-teal-300">{doseText}</span>
                            </>
                          )}
                        </div>
                        <span className="font-mono-num text-[11px] text-[var(--neu-ink-muted)]">
                          {med.startDate} → {med.endDate || t('common.ongoing')}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {editingItem?.kind === 'relief' && (
              <form
                onSubmit={(e) => void handleSaveCatalogEdit(e)}
                className="neu-inset rounded-2xl p-3.5 flex flex-col sm:flex-row gap-2"
              >
                <input
                  type="text"
                  value={editingItem.label}
                  onChange={(e) => setEditingItem({ ...editingItem, label: e.target.value })}
                  maxLength={48}
                  aria-label={t('common.edit')}
                  className="neu-raised-sm flex-1 min-h-[40px] px-3 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
                />
                <div className="flex gap-1.5">
                  <button type="submit" className="neu-cta min-h-[40px] px-3.5 rounded-xl text-xs font-bold cursor-pointer">
                    {t('common.save')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingItem(null)}
                    className="neu-btn min-h-[40px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    {t('common.cancel')}
                  </button>
                </div>
              </form>
            )}

            <div className="flex flex-wrap gap-2.5">
              {reliefCatalog.map((item) => {
                const active = reliefs.some((r) => r.id === item.id);
                if (manageSection === 'relief') {
                  return (
                    <div
                      key={item.id}
                      className="neu-inset min-h-[44px] ps-3 pe-2 py-1.5 rounded-xl inline-flex items-center gap-2"
                    >
                      <span className="text-sm font-medium text-[var(--neu-ink)]">{item.label}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingItem({
                            kind: 'relief',
                            id: item.id,
                            label: item.label,
                            category: 'Relief',
                          })
                        }
                        aria-label={`${t('common.edit')} ${item.label}`}
                        className="neu-btn min-h-[30px] min-w-[30px] rounded-lg flex items-center justify-center text-[#0D7377] dark:text-teal-300 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteCatalog('relief', item.id)}
                        aria-label={`${t('common.delete')} ${item.label}`}
                        className="neu-btn min-h-[30px] min-w-[30px] rounded-lg flex items-center justify-center text-[#BE123C] dark:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                }

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleRelief(item)}
                    aria-pressed={active}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl text-sm inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D7377] ${
                      active
                        ? 'neu-btn-selected text-[#0D7377] dark:text-teal-300 font-semibold'
                        : 'neu-btn text-[var(--neu-ink)] font-medium'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {reliefs.length > 0 && (
              <div className="pt-4 border-t border-[var(--neu-divider)] space-y-2.5">
                <p className="text-xs font-semibold text-[var(--neu-ink-muted)]">
                  {t('checkin.didItHelp')}
                </p>
                {reliefs.map((rel) => {
                  const relDisplay = resolveRel(rel.id, rel.label);
                  return (
                  <div
                    key={rel.id}
                    className="neu-inset rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <span className="text-sm font-semibold text-[var(--neu-ink)]">{relDisplay}</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="grid grid-cols-3 gap-1.5 flex-1 sm:w-60">
                        {(['helped', 'partial', 'no_effect'] as const).map((outcome) => {
                          const isOutcome = rel.outcome === outcome;
                          return (
                            <button
                              key={outcome}
                              type="button"
                              onClick={() => setReliefOutcome(rel.id, outcome)}
                              className={`min-h-[38px] px-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-all ${
                                isOutcome
                                  ? outcome === 'helped'
                                    ? 'bg-[#0D7377] text-white'
                                    : outcome === 'partial'
                                      ? 'bg-[#B45309] text-white'
                                      : 'bg-slate-600 text-white'
                                  : 'neu-btn text-[var(--neu-ink-muted)]'
                              }`}
                            >
                              {outcomeLabel(outcome)}
                            </button>
                          );
                        })}
                      </div>
                      {onOpenMedications && (
                        <button
                          type="button"
                          onClick={() => onOpenMedications(relDisplay)}
                          title={t('meds.scheduleBtn')}
                          className="neu-btn min-h-[38px] px-2.5 rounded-xl text-xs font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                        >
                          <Calendar className="w-3.5 h-3.5 shrink-0" />
                          <span>{t('meds.scheduleThis')}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setReliefs((prev) => prev.filter((r) => r.id !== rel.id))}
                        aria-label={`${t('common.delete')} ${relDisplay}`}
                        className="neu-btn min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[var(--neu-ink-muted)] hover:text-[#BE123C] cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  );
                })}
              </div>
            )}

            <form onSubmit={(e) => void handleAddReliefSubmit(e)} className="pt-3 border-t border-[var(--neu-divider)] flex gap-2.5">
              <input
                type="text"
                value={customReliefText}
                onChange={(e) => setCustomReliefText(e.target.value)}
                placeholder={t('checkin.addReliefPlaceholder')}
                maxLength={48}
                className="neu-inset flex-1 min-h-[44px] px-4 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
              />
              <button
                type="submit"
                className="neu-btn min-h-[44px] px-4 rounded-xl text-sm font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{t('common.add')}</span>
              </button>
            </form>

            {hiddenCatalogCount > 0 && (
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => void onRestoreDefaultCatalog()}
                  className="text-xs font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-1.5 hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>
                    {t('checkin.restoreHidden', {
                      count: hiddenCatalogCount,
                      items: hiddenCatalogCount === 1 ? t('checkin.itemSingular') : t('checkin.itemPlural'),
                    })}
                  </span>
                </button>
              </div>
            )}
          </section>
        </div>

        {/* Right 5 Columns: Active Registration Summary + Save + Saved Registrations List */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
          <section className="neu-raised rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold">
                  {editingEntry
                    ? t('checkin.editSavedTitle')
                    : isTodaySelected
                      ? t('checkin.newTodayTitle')
                      : t('checkin.newDateTitle', { date: selectedDateKey })}
                </h2>
                <p className="text-xs font-mono-num text-[var(--neu-ink-muted)] mt-0.5">
                  {selectedDateKey} · {registrationTime}
                </p>
              </div>
              <span className="text-xs font-mono-num font-semibold text-[#0D7377] dark:text-teal-300">
                {editingEntry ? t('common.editing') : t('common.new')}
              </span>
            </div>

            <div className="neu-inset rounded-2xl p-4 space-y-2.5 text-sm">
              <div className="flex items-start justify-between gap-3">
                <span className="text-[var(--neu-ink-muted)] shrink-0">{t('checkin.symptomsLabel')}</span>
                <span className="text-end font-medium text-[var(--neu-ink)]">
                  {symptoms.length > 0
                    ? symptoms.map((s) => `${resolveSym(s.id, s.label)} (${s.severity}/5)`).join(' · ')
                    : t('checkin.noneSelected')}
                </span>
              </div>
              <div className="border-t border-[var(--neu-divider)] pt-2.5 flex items-start justify-between gap-3">
                <span className="text-[var(--neu-ink-muted)] shrink-0">{t('checkin.contextLabel')}</span>
                <span className="text-end font-medium text-[var(--neu-ink)]">
                  {triggers.length > 0
                    ? triggers.map((id) => resolveTrig(id)).join(' · ')
                    : t('checkin.noneSelected')}
                </span>
              </div>
              <div className="border-t border-[var(--neu-divider)] pt-2.5 flex items-start justify-between gap-3">
                <span className="text-[var(--neu-ink-muted)] shrink-0">{t('checkin.reliefsLabel')}</span>
                <span className="text-end font-medium text-[var(--neu-ink)]">
                  {reliefs.length > 0
                    ? reliefs.map((r) => `${resolveRel(r.id, r.label)} (${outcomeLabel(r.outcome)})`).join(' · ')
                    : t('checkin.noneLogged')}
                </span>
              </div>
              <div className="border-t border-[var(--neu-divider)] pt-2.5 flex items-center justify-between gap-3 font-mono-num text-xs text-[var(--neu-ink-muted)]">
                <span>{t('checkin.sleepLabel')}: {sleepHours !== null ? `${sleepHours}h` : '—'}</span>
                <span>{t('checkin.stressLabel')}: {stressLevel !== null ? `${stressLevel}/5` : '—'}</span>
              </div>
            </div>

            <div>
              <label htmlFor="checkin-notes" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-2">
                {t('checkin.notesLabel')}
              </label>
              <textarea
                id="checkin-notes"
                rows={3}
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                  setSaveFeedback(null);
                }}
                placeholder={t('checkin.notesPlaceholder')}
                maxLength={600}
                className="neu-inset w-full rounded-2xl p-3.5 text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] resize-y focus:outline-2 focus:outline-[#0D7377]"
              />
            </div>

            {saveFeedback && (
              <div
                role="status"
                className="neu-inset rounded-2xl p-3 flex items-center gap-2 text-xs font-semibold text-[#0D7377] dark:text-teal-300"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{saveFeedback}</span>
              </div>
            )}

            {saveError && (
              <div
                role="alert"
                className="neu-inset rounded-2xl p-3 flex items-start gap-2 text-xs font-semibold text-[#BE123C] dark:text-rose-400"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{saveError}</span>
              </div>
            )}

            <div className="space-y-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave(false)}
                className="neu-cta w-full min-h-[50px] rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Shield className="w-4 h-4" />
                <span>
                  {saving
                    ? t('common.encryptingSaving')
                    : editingEntry
                      ? t('checkin.saveChangesVault')
                      : t('checkin.saveEncryptedReg')}
                </span>
              </button>

              {editingEntry ? (
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleStartNewRegistration}
                    className="neu-btn min-h-[44px] rounded-2xl text-xs font-semibold text-[var(--neu-ink)] cursor-pointer"
                  >
                    {t('checkin.cancelEdit')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteEntryId(editingEntry.id)}
                    className="neu-btn min-h-[44px] rounded-2xl text-xs font-semibold text-[#BE123C] dark:text-rose-400 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t('checkin.deleteEntry')}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave(true)}
                  className="neu-btn w-full min-h-[44px] rounded-2xl text-xs font-semibold text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)] cursor-pointer"
                >
                  {t('checkin.logSymptomFree')}
                </button>
              )}

              {editingEntry && confirmDeleteEntryId === editingEntry.id && (
                <div className="neu-inset rounded-2xl p-3 space-y-2.5">
                  <p className="text-xs font-semibold text-[#BE123C] dark:text-rose-400">
                    {t('checkin.deleteEntryConfirm', { date: editingEntry.dateKey })}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteEntryId(null)}
                      className="neu-btn min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      {t('common.cancel')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleConfirmDeleteEntry(editingEntry.id)}
                      className="min-h-[38px] rounded-xl text-xs font-bold bg-[#BE123C] text-white cursor-pointer"
                    >
                      {t('common.confirmDelete')}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[var(--neu-divider)] flex items-center justify-between gap-3">
              <div className="text-xs text-[var(--neu-ink-muted)]">
                {t('checkin.advisorPrompt')}
              </div>
              <button
                type="button"
                onClick={onNavigateToAdvisor}
                className="neu-btn min-h-[44px] px-3.5 rounded-xl text-xs font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t('nav.advisor')}</span>
              </button>
            </div>
          </section>

          <section className="neu-raised rounded-3xl p-5 grid grid-cols-2 gap-4">
            <div className="neu-inset rounded-2xl p-4">
              <p className="text-xs text-[var(--neu-ink-muted)]">{t('checkin.savedLogsCard')}</p>
              <p className="mt-1 text-2xl font-bold font-mono-num text-[var(--neu-ink)]">
                {entries.length}
              </p>
              <p className="mt-1 text-xs text-[var(--neu-ink-muted)]">
                {t('checkin.daysCovered', {
                  count: uniqueLoggedDays,
                  unit: uniqueLoggedDays === 1 ? t('common.day') : t('common.days'),
                })}
              </p>
            </div>
            <div className="neu-inset rounded-2xl p-4">
              <p className="text-xs text-[var(--neu-ink-muted)]">{t('checkin.localStorageCard')}</p>
              <p className="mt-1 text-lg font-bold text-[#0D7377] dark:text-teal-400">
                AES-256
              </p>
              <p className="mt-1 text-xs text-[var(--neu-ink-muted)]">
                {t('checkin.indexedDbOnly')}
              </p>
            </div>
          </section>
        </aside>
      </div>

      {/* Full Saved Registrations List with Date, Exact Time, Edit & Delete */}
      <section className="neu-raised rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">{t('checkin.savedListTitle')}</h2>
            <p className="text-xs text-[var(--neu-ink-muted)] mt-0.5">
              {t('checkin.savedListSub')}
            </p>
          </div>
          <div className="neu-inset rounded-xl p-1 flex items-center gap-1 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setSavedListTab('all')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                savedListTab === 'all'
                  ? 'neu-cta text-white'
                  : 'text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)]'
              }`}
            >
              {t('checkin.allSavedTab', { count: entries.length })}
            </button>
            <button
              type="button"
              onClick={() => setSavedListTab('day')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                savedListTab === 'day'
                  ? 'neu-cta text-white'
                  : 'text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)]'
              }`}
            >
              {selectedDateKey} ({entriesForSelectedDay.length})
            </button>
          </div>
        </div>

        {displayedSavedEntries.length === 0 ? (
          <div className="neu-inset rounded-2xl p-6 text-center text-sm text-[var(--neu-ink-muted)]">
            {savedListTab === 'day'
              ? t('checkin.emptyDay', { date: selectedDateKey })
              : t('checkin.emptyAll')}
          </div>
        ) : (
          <div className="divide-y divide-[var(--neu-divider)]">
            {displayedSavedEntries.map((entry) => {
              const { dateLabel, timeLabel } = formatEntryDateAndTime(entry, locale);
              const isBeingEdited = editingEntryId === entry.id;
              const isConfirmingDelete = confirmDeleteEntryId === entry.id;
              return (
                <article
                  key={entry.id}
                  className={`py-4 first:pt-1 last:pb-1 space-y-2 rounded-2xl ${
                    isBeingEdited ? 'px-3 -mx-3 neu-inset' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                      <span className="font-mono-num font-bold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        <span>{dateLabel}</span>
                      </span>
                      <span aria-hidden="true" className="text-[var(--neu-ink-muted)]">·</span>
                      <span className="font-mono-num font-semibold text-[var(--neu-ink)] inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#0D7377] dark:text-teal-400 shrink-0" />
                        <span>{timeLabel}</span>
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

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteEntryId(null)}
                          className="neu-btn min-h-[36px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
                        >
                          {t('common.cancel')}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleConfirmDeleteEntry(entry.id)}
                          className="min-h-[36px] px-3 rounded-xl text-xs font-bold bg-[#BE123C] text-white cursor-pointer"
                        >
                          {t('common.confirmDelete')}
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleStartEditEntry(entry)}
                          className="neu-btn min-h-[36px] px-3 rounded-xl text-xs font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>{t('common.edit')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteEntryId(entry.id)}
                          aria-label={`${t('common.delete')} ${entry.dateKey} ${timeLabel}`}
                          className="neu-btn min-h-[36px] px-3 rounded-xl text-xs font-semibold text-[#BE123C] dark:text-rose-400 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{t('common.delete')}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <p className="text-sm text-[var(--neu-ink)]">
                    <strong className="font-semibold">{t('checkin.symptomsLabel')}:</strong>{' '}
                    {entry.symptoms.length > 0
                      ? entry.symptoms.map((s) => `${resolveSym(s.id, s.label)} (${s.severity}/5)`).join(' · ')
                      : t('checkin.symptomFreeReg')}
                  </p>

                  {entry.triggers.length > 0 && (
                    <p className="text-xs text-[var(--neu-ink-muted)]">
                      <strong className="text-[var(--neu-ink)]">{t('checkin.contextTriggersLabel')}:</strong>{' '}
                      {entry.triggers.map((id) => resolveTrig(id)).join(' · ')}
                    </p>
                  )}

                  {entry.reliefs && entry.reliefs.length > 0 && (
                    <p className="text-xs text-[var(--neu-ink-muted)]">
                      <strong className="text-[var(--neu-ink)]">{t('checkin.medReliefsLabel')}:</strong>{' '}
                      {entry.reliefs
                        .map((r) => `${resolveRel(r.id, r.label)} (${outcomeLabel(r.outcome)})`)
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
      </section>
    </div>
  );
};

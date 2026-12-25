import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  Calendar,
  Clock,
  Plus,
  Edit3,
  Trash2,
  CheckCircle2,
  AlertCircle,
  X,
  TrendingUp,
  Search,
  Database,
  SlidersHorizontal,
  Info,
  FileText,
} from 'lucide-react';
import type {
  MeasurementParameter,
  MeasurementRecord,
  ParameterCategory,
  ParameterValueType,
  PersonProfile,
} from '../types/health';
import { getTodayKey } from '../data/catalog';
import { formatMeasurementValue } from '../data/parameters';
import { ParameterTrendChart } from './ParameterTrendChart';
import { useI18n } from '../i18n/I18nContext';

interface MeasurementsViewProps {
  activePerson: PersonProfile;
  measurements: MeasurementRecord[];
  parameters: MeasurementParameter[];
  onSaveMeasurement: (record: MeasurementRecord) => Promise<void>;
  onDeleteMeasurement: (id: string) => Promise<void>;
  onAddCustomParameter: (param: MeasurementParameter) => Promise<void>;
  onUpdateCustomParameter: (param: MeasurementParameter) => Promise<void>;
  onDeleteCustomParameter: (id: string) => Promise<void>;
  onLoadSampleMeasurements: () => Promise<void>;
}

type RangeOption = '7' | '30' | '90' | '365' | 'all';

function getCurrentTimeInput(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function tsToTimeInput(ts: number): string {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return getCurrentTimeInput();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function combineDateAndTime(dateKey: string, timeStr: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = (timeStr || '00:00').split(':').map(Number);
  if (!y || !m || !d) return Date.now();
  return new Date(y, m - 1, d, Number.isFinite(hh) ? hh : 0, Number.isFinite(mm) ? mm : 0, 0, 0).getTime();
}

function parseNumericInput(raw: string): number {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return Number.NaN;
  return Number(normalized);
}

function formatStatNum(n: number): string {
  if (!Number.isFinite(n)) return '—';
  if (Math.abs(n) >= 100) return String(Math.round(n));
  if (Math.abs(n) >= 10) return Number(n.toFixed(1)).toString();
  return Number(n.toFixed(2)).toString();
}

export const MeasurementsView: React.FC<MeasurementsViewProps> = ({
  activePerson,
  measurements,
  parameters,
  onSaveMeasurement,
  onDeleteMeasurement,
  onAddCustomParameter,
  onUpdateCustomParameter,
  onDeleteCustomParameter,
  onLoadSampleMeasurements,
}) => {
  const { t, locale, categoryLabel, parameterInfo, personName } = useI18n();
  const displayPersonName = personName(activePerson.name, activePerson.id);
  const valueInputRef = useRef<HTMLInputElement>(null);
  const customFormRef = useRef<HTMLFormElement>(null);

  const [selectedParamId, setSelectedParamId] = useState<string>(parameters[0]?.id ?? 'weight');
  const [editingId, setEditingId] = useState<string | null>(null);

  const selectedParam = useMemo(
    () => parameters.find((p) => p.id === selectedParamId) ?? parameters[0],
    [parameters, selectedParamId]
  );

  // Registration form fields
  const [primaryInput, setPrimaryInput] = useState('');
  const [secondaryInput, setSecondaryInput] = useState('');
  const [unit, setUnit] = useState<string>(selectedParam?.defaultUnit ?? 'kg');
  const [customUnitMode, setCustomUnitMode] = useState(false);
  const [dateKey, setDateKey] = useState<string>(() => getTodayKey());
  const [timeStr, setTimeStr] = useState<string>(() => getCurrentTimeInput());
  const [notes, setNotes] = useState('');

  // Status & confirmation
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Chart & history filters
  const [range, setRange] = useState<RangeOption>('90');
  const [chartUnitOverride, setChartUnitOverride] = useState<string | null>(null);
  const [historyScope, setHistoryScope] = useState<'selected' | 'all'>('selected');
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingSamples, setLoadingSamples] = useState(false);

  // Custom parameter creation / edit form (scoped to active person's dossier)
  const [showCustomParamForm, setShowCustomParamForm] = useState(false);
  const [editingCustomParamId, setEditingCustomParamId] = useState<string | null>(null);
  const [newParamLabel, setNewParamLabel] = useState('');
  const [newParamDescription, setNewParamDescription] = useState('');
  const [newParamUnit, setNewParamUnit] = useState('');
  const [newParamCategory, setNewParamCategory] = useState<ParameterCategory>('Blood & Labs');
  const [newParamType, setNewParamType] = useState<ParameterValueType>('single');
  const [newParamNormalText, setNewParamNormalText] = useState('');
  const [newParamNormalMin, setNewParamNormalMin] = useState('');
  const [newParamNormalMax, setNewParamNormalMax] = useState('');
  const [initPrimaryInput, setInitPrimaryInput] = useState('');
  const [initSecondaryInput, setInitSecondaryInput] = useState('');
  const [initDateKey, setInitDateKey] = useState<string>(() => getTodayKey());
  const [initTimeStr, setInitTimeStr] = useState<string>(() => getCurrentTimeInput());
  const [initNotes, setInitNotes] = useState('');
  const [customParamError, setCustomParamError] = useState<string | null>(null);
  const [savingCustomParam, setSavingCustomParam] = useState(false);

  const resetCustomParamForm = () => {
    setEditingCustomParamId(null);
    setNewParamLabel('');
    setNewParamDescription('');
    setNewParamUnit('');
    setNewParamCategory('Blood & Labs');
    setNewParamType('single');
    setNewParamNormalText('');
    setNewParamNormalMin('');
    setNewParamNormalMax('');
    setInitPrimaryInput('');
    setInitSecondaryInput('');
    setInitDateKey(getTodayKey());
    setInitTimeStr(getCurrentTimeInput());
    setInitNotes('');
    setCustomParamError(null);
  };

  const openNewCustomParamForm = () => {
    if (showCustomParamForm && !editingCustomParamId) {
      setShowCustomParamForm(false);
      resetCustomParamForm();
      return;
    }
    resetCustomParamForm();
    setShowCustomParamForm(true);
    setTimeout(() => customFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
  };

  const openEditCustomParamForm = (param: MeasurementParameter) => {
    setEditingCustomParamId(param.id);
    setNewParamLabel(param.label);
    setNewParamDescription(param.description ?? '');
    setNewParamUnit(param.defaultUnit);
    setNewParamCategory(param.category);
    setNewParamType(param.valueType);
    setNewParamNormalText(param.normalRangeText ?? '');
    setNewParamNormalMin(typeof param.normalMin === 'number' ? String(param.normalMin) : '');
    setNewParamNormalMax(typeof param.normalMax === 'number' ? String(param.normalMax) : '');
    setInitPrimaryInput('');
    setInitSecondaryInput('');
    setInitNotes('');
    setCustomParamError(null);
    setShowCustomParamForm(true);
    setTimeout(() => customFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
  };

  const handleSelectParameter = (param: MeasurementParameter) => {
    setSelectedParamId(param.id);
    setUnit(param.defaultUnit);
    setCustomUnitMode(false);
    setChartUnitOverride(null);
    setErrorMsg(null);
    setFeedback(null);
    if (editingId) {
      setEditingId(null);
      setPrimaryInput('');
      setSecondaryInput('');
      setNotes('');
    }
  };

  const resetFormAfterSave = () => {
    setEditingId(null);
    setPrimaryInput('');
    setSecondaryInput('');
    setNotes('');
    setDateKey(getTodayKey());
    setTimeStr(getCurrentTimeInput());
  };

  const handleStartEdit = (rec: MeasurementRecord) => {
    const param = parameters.find((p) => p.id === rec.parameterId);
    if (param) {
      setSelectedParamId(param.id);
      const isStandardUnit = param.allowedUnits.includes(rec.unit);
      setCustomUnitMode(!isStandardUnit);
    }
    setEditingId(rec.id);
    setPrimaryInput(String(rec.value));
    setSecondaryInput(typeof rec.secondaryValue === 'number' ? String(rec.secondaryValue) : '');
    setUnit(rec.unit);
    setDateKey(rec.dateKey);
    setTimeStr(tsToTimeInput(rec.timestamp));
    setNotes(rec.notes);
    setErrorMsg(null);
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitMeasurement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedParam) return;
    setErrorMsg(null);
    setFeedback(null);

    const val = parseNumericInput(primaryInput);
    if (!Number.isFinite(val) || val < 0) {
      setErrorMsg(
        selectedParam.valueType === 'blood_pressure'
          ? t('vitals.errSystolic')
          : t('vitals.errValue', { label: selectedParam.label })
      );
      return;
    }

    let secVal: number | undefined;
    if (selectedParam.valueType === 'blood_pressure') {
      const parsedSec = parseNumericInput(secondaryInput);
      if (!Number.isFinite(parsedSec) || parsedSec < 0) {
        setErrorMsg(t('vitals.errDiastolic'));
        return;
      }
      secVal = parsedSec;
    }

    const cleanedUnit = unit.trim() || selectedParam.defaultUnit;
    const effectiveTime = timeStr || getCurrentTimeInput();
    const timestamp = combineDateAndTime(dateKey, effectiveTime);

    const record: MeasurementRecord = {
      id:
        editingId ??
        `meas_${selectedParam.id}_${dateKey}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      parameterId: selectedParam.id,
      parameterLabel: selectedParam.label,
      valueType: selectedParam.valueType,
      value: val,
      secondaryValue: secVal,
      unit: cleanedUnit.slice(0, 20),
      dateKey,
      timestamp,
      notes: notes.trim().slice(0, 300),
    };

    setSaving(true);
    try {
      await onSaveMeasurement(record);
      const formattedVal = formatMeasurementValue(record);
      const wasEditing = Boolean(editingId);
      resetFormAfterSave();
      setChartUnitOverride(record.unit);
      setFeedback(
        wasEditing
          ? t('vitals.fbUpdated', {
              label: record.parameterLabel,
              val: formattedVal,
              date: record.dateKey,
              time: effectiveTime,
            })
          : t('vitals.fbSaved', {
              label: record.parameterLabel,
              val: formattedVal,
              date: record.dateKey,
              time: effectiveTime,
            })
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('checkin.errSave'));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async (rec: MeasurementRecord) => {
    setErrorMsg(null);
    setFeedback(null);
    try {
      await onDeleteMeasurement(rec.id);
      if (editingId === rec.id) {
        resetFormAfterSave();
      }
      setConfirmDeleteId(null);
      const dispLabel = parameterInfo(rec.parameterId, { label: rec.parameterLabel }).label;
      setFeedback(t('vitals.fbDeleted', { label: dispLabel, date: rec.dateKey }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('checkin.errSave'));
    }
  };

  const handleSaveCustomParam = async (e: React.FormEvent) => {
    e.preventDefault();
    setCustomParamError(null);
    setErrorMsg(null);
    setFeedback(null);

    const label = newParamLabel.trim();
    const defUnit = newParamUnit.trim();
    if (!label || !defUnit) {
      setCustomParamError(t('vitals.errCustomFields'));
      return;
    }

    const parsedMin = newParamNormalMin.trim() ? parseNumericInput(newParamNormalMin) : undefined;
    const parsedMax = newParamNormalMax.trim() ? parseNumericInput(newParamNormalMax) : undefined;
    if (
      (parsedMin !== undefined && !Number.isFinite(parsedMin)) ||
      (parsedMax !== undefined && !Number.isFinite(parsedMax))
    ) {
      setCustomParamError(t('vitals.errValue', { label }));
      return;
    }
    if (parsedMin !== undefined && parsedMax !== undefined && parsedMin >= parsedMax) {
      setCustomParamError(t('vitals.errNormalRange'));
      return;
    }

    // Validate optional initial reading when creating a new parameter
    const hasInitialInput =
      !editingCustomParamId &&
      (initPrimaryInput.trim().length > 0 || initSecondaryInput.trim().length > 0);
    let initPrimaryVal: number | undefined;
    let initSecondaryVal: number | undefined;
    if (hasInitialInput) {
      const parsedPrimary = parseNumericInput(initPrimaryInput);
      if (!Number.isFinite(parsedPrimary) || parsedPrimary < 0) {
        setCustomParamError(
          newParamType === 'blood_pressure'
            ? t('vitals.errSystolic')
            : t('vitals.errValue', { label })
        );
        return;
      }
      initPrimaryVal = parsedPrimary;
      if (newParamType === 'blood_pressure') {
        const parsedSec = parseNumericInput(initSecondaryInput);
        if (!Number.isFinite(parsedSec) || parsedSec < 0) {
          setCustomParamError(t('vitals.errDiastolic'));
          return;
        }
        initSecondaryVal = parsedSec;
      }
    }

    const existingParam = editingCustomParamId
      ? parameters.find((p) => p.id === editingCustomParamId)
      : null;

    const cleanedUnit = defUnit.slice(0, 20);
    const cleanedDesc = newParamDescription.trim().slice(0, 400) || undefined;
    const autoNormalText =
      newParamNormalText.trim().slice(0, 260) ||
      (newParamType === 'single' && parsedMin !== undefined && parsedMax !== undefined
        ? `${parsedMin}–${parsedMax} ${cleanedUnit}`
        : undefined);

    const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'param';
    const param: MeasurementParameter = {
      id: existingParam?.id ?? `custom_param_${slug}_${Date.now().toString(36)}`,
      personId: existingParam?.personId ?? activePerson.id,
      label: label.slice(0, 60),
      description: cleanedDesc,
      category: newParamCategory,
      valueType: newParamType,
      defaultUnit: cleanedUnit,
      allowedUnits: existingParam
        ? Array.from(new Set([cleanedUnit, ...existingParam.allowedUnits.filter((u) => u !== existingParam.defaultUnit)]))
        : [cleanedUnit],
      primaryLabel: newParamType === 'blood_pressure' ? parameterInfo('blood_pressure').primaryLabel : undefined,
      secondaryLabel: newParamType === 'blood_pressure' ? parameterInfo('blood_pressure').secondaryLabel : undefined,
      normalMin: newParamType === 'single' ? parsedMin : undefined,
      normalMax: newParamType === 'single' ? parsedMax : undefined,
      normalRangeText: autoNormalText,
      isCustom: true,
    };

    setSavingCustomParam(true);
    try {
      if (existingParam) {
        await onUpdateCustomParameter(param);
        if (selectedParam?.id === param.id) {
          setUnit(param.defaultUnit);
          setCustomUnitMode(false);
        }
        resetCustomParamForm();
        setShowCustomParamForm(false);
        setFeedback(t('vitals.fbCustomUpdated', { label: param.label, unit: param.defaultUnit }));
      } else {
        await onAddCustomParameter(param);
        setSelectedParamId(param.id);
        setUnit(param.defaultUnit);
        setCustomUnitMode(false);
        setChartUnitOverride(param.defaultUnit);

        if (hasInitialInput && typeof initPrimaryVal === 'number') {
          const effectiveDate = initDateKey || getTodayKey();
          const effectiveTime = initTimeStr || getCurrentTimeInput();
          const firstRecord: MeasurementRecord = {
            id: `meas_${param.id}_${effectiveDate}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            personId: activePerson.id,
            parameterId: param.id,
            parameterLabel: param.label,
            valueType: param.valueType,
            value: initPrimaryVal,
            secondaryValue: initSecondaryVal,
            unit: param.defaultUnit,
            dateKey: effectiveDate,
            timestamp: combineDateAndTime(effectiveDate, effectiveTime),
            notes: initNotes.trim().slice(0, 300),
          };
          await onSaveMeasurement(firstRecord);
          resetCustomParamForm();
          setShowCustomParamForm(false);
          setFeedback(
            t('vitals.fbSaved', {
              label: param.label,
              val: formatMeasurementValue(firstRecord),
              date: firstRecord.dateKey,
              time: effectiveTime,
            })
          );
        } else {
          resetCustomParamForm();
          setShowCustomParamForm(false);
          setFeedback(t('vitals.fbCustomAdded', { label: param.label, unit: param.defaultUnit }));
          setTimeout(() => {
            valueInputRef.current?.focus();
            valueInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 80);
        }
      }
    } catch (err) {
      setCustomParamError(err instanceof Error ? err.message : t('checkin.errSave'));
    } finally {
      setSavingCustomParam(false);
    }
  };

  // Records for selected parameter (all units)
  const paramRecordsAllUnits = useMemo(
    () => measurements.filter((m) => m.parameterId === selectedParam?.id),
    [measurements, selectedParam?.id]
  );

  // Distinct units logged for selected parameter
  const loggedUnitsForParam = useMemo(() => {
    const set = new Set<string>();
    for (const r of paramRecordsAllUnits) set.add(r.unit);
    if (set.size === 0 && selectedParam) set.add(selectedParam.defaultUnit);
    return Array.from(set);
  }, [paramRecordsAllUnits, selectedParam]);

  const activeChartUnit = useMemo(() => {
    if (chartUnitOverride && loggedUnitsForParam.includes(chartUnitOverride)) {
      return chartUnitOverride;
    }
    return loggedUnitsForParam[0] ?? selectedParam?.defaultUnit ?? '';
  }, [chartUnitOverride, loggedUnitsForParam, selectedParam]);

  // Range-filtered & unit-matched records for chart & KPI stats
  const chartRecords = useMemo(() => {
    let list = paramRecordsAllUnits.filter((m) => m.unit === activeChartUnit);
    if (range !== 'all') {
      const days = Number(range);
      const cutoffTs = Date.now() - days * 24 * 60 * 60 * 1000;
      list = list.filter((m) => m.timestamp >= cutoffTs);
    }
    return [...list].sort((a, b) => a.timestamp - b.timestamp);
  }, [paramRecordsAllUnits, activeChartUnit, range]);

  const stats = useMemo(() => {
    if (chartRecords.length === 0) return null;
    const latest = chartRecords[chartRecords.length - 1];
    const first = chartRecords[0];
    const vals = chartRecords.map((r) => r.value);
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const delta = latest.value - first.value;

    const isBP = selectedParam?.valueType === 'blood_pressure';
    const secVals = isBP
      ? chartRecords.map((r) => r.secondaryValue).filter((v): v is number => typeof v === 'number')
      : [];
    const avgSec = secVals.length > 0 ? secVals.reduce((a, b) => a + b, 0) / secVals.length : null;
    const minSec = secVals.length > 0 ? Math.min(...secVals) : null;
    const maxSec = secVals.length > 0 ? Math.max(...secVals) : null;
    const deltaSec =
      isBP && typeof latest.secondaryValue === 'number' && typeof first.secondaryValue === 'number'
        ? latest.secondaryValue - first.secondaryValue
        : null;

    return { latest, avg, min, max, delta, avgSec, minSec, maxSec, deltaSec };
  }, [chartRecords, selectedParam?.valueType]);

  // Count per parameter for badges/readouts
  const countByParam = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of measurements) {
      map.set(m.parameterId, (map.get(m.parameterId) ?? 0) + 1);
    }
    return map;
  }, [measurements]);

  // Filtered saved measurements table
  const filteredHistory = useMemo(() => {
    const base =
      historyScope === 'selected' && selectedParam
        ? measurements.filter((m) => m.parameterId === selectedParam.id)
        : measurements;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter((m) => {
      const dispLabel = parameterInfo(m.parameterId, { label: m.parameterLabel }).label;
      const timeText = new Date(m.timestamp)
        .toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
        .toLowerCase();
      return (
        dispLabel.toLowerCase().includes(q) ||
        m.parameterLabel.toLowerCase().includes(q) ||
        m.dateKey.includes(q) ||
        timeText.includes(q) ||
        m.unit.toLowerCase().includes(q) ||
        String(m.value).includes(q) ||
        (typeof m.secondaryValue === 'number' && String(m.secondaryValue).includes(q)) ||
        m.notes.toLowerCase().includes(q)
      );
    });
  }, [measurements, historyScope, selectedParam, searchQuery, locale, parameterInfo]);

  const categories: ParameterCategory[] = ['Body', 'Cardiovascular', 'Blood & Labs', 'Custom'];
  const todayKey = getTodayKey();

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="neu-raised rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {t('vitals.title')}
          </h1>
          <p className="mt-1 text-sm text-[var(--neu-ink-muted)]">
            {t('vitals.subtitle')} ·{' '}
            <strong className="text-[#0D7377] dark:text-teal-300 font-semibold">
              {t('vitals.dossierFor', { name: displayPersonName })}
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openNewCustomParamForm}
            className="neu-cta min-h-[44px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{showCustomParamForm && !editingCustomParamId ? t('vitals.closeCustom') : t('vitals.newParam')}</span>
          </button>

          {measurements.length === 0 && (
            <button
              type="button"
              disabled={loadingSamples}
              onClick={() => {
                setLoadingSamples(true);
                void onLoadSampleMeasurements()
                  .then(() => setFeedback(t('vitals.fbLoadedSamples')))
                  .finally(() => setLoadingSamples(false));
              }}
              className="neu-btn min-h-[44px] px-4 rounded-xl text-xs font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <Database className="w-4 h-4" />
              <span>{loadingSamples ? t('common.loading') : t('vitals.loadSamples')}</span>
            </button>
          )}
        </div>
      </section>

      {/* Add / Edit Custom Vital or Lab Measurement Parameter Panel */}
      {showCustomParamForm && (
        <form
          ref={customFormRef}
          onSubmit={(e) => void handleSaveCustomParam(e)}
          className="neu-raised rounded-3xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold">
                {editingCustomParamId ? t('vitals.editCustomTitle') : t('vitals.addCustomTitle')}
              </h2>
              <p className="text-xs text-[var(--neu-ink-muted)] mt-0.5">
                {t('vitals.customForPerson', { name: displayPersonName })}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowCustomParamForm(false);
                resetCustomParamForm();
              }}
              className="neu-btn min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center cursor-pointer"
              aria-label={t('common.close')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="custom-param-name" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1">
                {t('vitals.paramName')} *
              </label>
              <input
                id="custom-param-name"
                type="text"
                value={newParamLabel}
                onChange={(e) => setNewParamLabel(e.target.value)}
                placeholder={t('vitals.paramNamePh')}
                maxLength={60}
                className="neu-inset w-full min-h-[44px] px-3.5 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
              />
            </div>
            <div>
              <label htmlFor="custom-param-unit" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1">
                {t('vitals.unit')} *
              </label>
              <input
                id="custom-param-unit"
                type="text"
                value={newParamUnit}
                onChange={(e) => setNewParamUnit(e.target.value)}
                placeholder={t('vitals.unitPh')}
                maxLength={20}
                className="neu-inset w-full min-h-[44px] px-3.5 rounded-xl text-sm font-mono-num bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
              />
            </div>
            <div>
              <label htmlFor="custom-param-cat" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1">
                {t('vitals.category')}
              </label>
              <select
                id="custom-param-cat"
                value={newParamCategory}
                onChange={(e) => setNewParamCategory(e.target.value as ParameterCategory)}
                className="neu-inset w-full min-h-[44px] px-3 rounded-xl text-sm bg-transparent text-[var(--neu-ink)]"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {categoryLabel(c)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="custom-param-type" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1">
                {t('vitals.format')}
              </label>
              <select
                id="custom-param-type"
                value={newParamType}
                onChange={(e) => setNewParamType(e.target.value as ParameterValueType)}
                className="neu-inset w-full min-h-[44px] px-3 rounded-xl text-sm bg-transparent text-[var(--neu-ink)]"
              >
                <option value="single">{t('vitals.formatSingle')}</option>
                <option value="blood_pressure">{t('vitals.formatDual')}</option>
              </select>
            </div>
          </div>

          {/* Description Field */}
          <div>
            <label htmlFor="custom-param-desc" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1">
              {t('vitals.descLabel')}
            </label>
            <textarea
              id="custom-param-desc"
              rows={2}
              value={newParamDescription}
              onChange={(e) => setNewParamDescription(e.target.value)}
              placeholder={t('vitals.descPh')}
              maxLength={400}
              className="neu-inset w-full px-3.5 py-2.5 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377] resize-y"
            />
          </div>

          {/* Normal Values: Reference Text + Optional Numeric Min/Max */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className={newParamType === 'single' ? 'lg:col-span-8' : 'lg:col-span-12'}>
              <label htmlFor="custom-param-normal" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1">
                {t('vitals.normalTextLabel')}
              </label>
              <input
                id="custom-param-normal"
                type="text"
                value={newParamNormalText}
                onChange={(e) => setNewParamNormalText(e.target.value)}
                placeholder={t('vitals.normalTextPh')}
                maxLength={260}
                className="neu-inset w-full min-h-[44px] px-3.5 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
              />
            </div>

            {newParamType === 'single' && (
              <>
                <div className="lg:col-span-2">
                  <label htmlFor="custom-param-min" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1">
                    {t('vitals.normalMinLabel')}
                  </label>
                  <input
                    id="custom-param-min"
                    type="text"
                    inputMode="decimal"
                    value={newParamNormalMin}
                    onChange={(e) => setNewParamNormalMin(e.target.value)}
                    placeholder="e.g., 50"
                    className="neu-inset w-full min-h-[44px] px-3 rounded-xl text-sm font-mono-num bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
                  />
                </div>
                <div className="lg:col-span-2">
                  <label htmlFor="custom-param-max" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1">
                    {t('vitals.normalMaxLabel')}
                  </label>
                  <input
                    id="custom-param-max"
                    type="text"
                    inputMode="decimal"
                    value={newParamNormalMax}
                    onChange={(e) => setNewParamNormalMax(e.target.value)}
                    placeholder="e.g., 125"
                    className="neu-inset w-full min-h-[44px] px-3 rounded-xl text-sm font-mono-num bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
                  />
                </div>
              </>
            )}
          </div>

          {/* Optional Initial Reading with Value, Date & Time (Create mode only) */}
          {!editingCustomParamId && (
            <div className="neu-inset rounded-2xl p-4 space-y-3">
              <p className="text-xs font-bold text-[var(--neu-ink)] flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-[#0D7377] dark:text-teal-400" />
                <span>{t('vitals.initialReadingTitle')}</span>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {newParamType === 'blood_pressure' ? (
                  <>
                    <div>
                      <label htmlFor="custom-init-primary" className="block text-[11px] font-semibold text-[var(--neu-ink-muted)] mb-1">
                        {parameterInfo('blood_pressure').primaryLabel}
                      </label>
                      <input
                        id="custom-init-primary"
                        type="text"
                        inputMode="decimal"
                        value={initPrimaryInput}
                        onChange={(e) => setInitPrimaryInput(e.target.value)}
                        placeholder="120"
                        className="neu-raised-sm w-full min-h-[42px] px-3 rounded-xl text-sm font-mono-num font-bold bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
                      />
                    </div>
                    <div>
                      <label htmlFor="custom-init-secondary" className="block text-[11px] font-semibold text-[var(--neu-ink-muted)] mb-1">
                        {parameterInfo('blood_pressure').secondaryLabel}
                      </label>
                      <input
                        id="custom-init-secondary"
                        type="text"
                        inputMode="decimal"
                        value={initSecondaryInput}
                        onChange={(e) => setInitSecondaryInput(e.target.value)}
                        placeholder="80"
                        className="neu-raised-sm w-full min-h-[42px] px-3 rounded-xl text-sm font-mono-num font-bold bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
                      />
                    </div>
                  </>
                ) : (
                  <div>
                    <label htmlFor="custom-init-primary" className="block text-[11px] font-semibold text-[var(--neu-ink-muted)] mb-1">
                      {t('vitals.measuredValue')} {newParamUnit.trim() ? `(${newParamUnit.trim()})` : ''}
                    </label>
                    <input
                      id="custom-init-primary"
                      type="text"
                      inputMode="decimal"
                      value={initPrimaryInput}
                      onChange={(e) => setInitPrimaryInput(e.target.value)}
                      placeholder={t('vitals.measuredValuePh', { label: newParamLabel.trim() || t('vitals.paramName') })}
                      className="neu-raised-sm w-full min-h-[42px] px-3 rounded-xl text-sm font-mono-num font-bold bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="custom-init-date" className="block text-[11px] font-semibold text-[var(--neu-ink-muted)] mb-1">
                    {t('vitals.dateOfReg')}
                  </label>
                  <div className="neu-raised-sm min-h-[42px] px-3 rounded-xl flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-[#0D7377] dark:text-teal-400 shrink-0" />
                    <input
                      id="custom-init-date"
                      type="date"
                      max={todayKey}
                      value={initDateKey}
                      onChange={(e) => e.target.value && setInitDateKey(e.target.value)}
                      className="w-full bg-transparent text-xs font-mono-num font-semibold text-[var(--neu-ink)] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="custom-init-time" className="text-[11px] font-semibold text-[var(--neu-ink-muted)]">
                      {t('vitals.timeOfReg')}
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setInitDateKey(getTodayKey());
                        setInitTimeStr(getCurrentTimeInput());
                      }}
                      className="text-[11px] font-semibold text-[#0D7377] dark:text-teal-300 hover:underline cursor-pointer"
                    >
                      {t('common.now')}
                    </button>
                  </div>
                  <div className="neu-raised-sm min-h-[42px] px-3 rounded-xl flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-[#0D7377] dark:text-teal-400 shrink-0" />
                    <input
                      id="custom-init-time"
                      type="time"
                      value={initTimeStr}
                      onChange={(e) => setInitTimeStr(e.target.value)}
                      className="w-full bg-transparent text-xs font-mono-num font-semibold text-[var(--neu-ink)] focus:outline-none"
                    />
                  </div>
                </div>

                {newParamType === 'single' && (
                  <div>
                    <label htmlFor="custom-init-notes" className="block text-[11px] font-semibold text-[var(--neu-ink-muted)] mb-1">
                      {t('common.notes')}
                    </label>
                    <input
                      id="custom-init-notes"
                      type="text"
                      value={initNotes}
                      onChange={(e) => setInitNotes(e.target.value)}
                      placeholder={t('vitals.optionalNotePh')}
                      maxLength={300}
                      className="neu-raised-sm w-full min-h-[42px] px-3 rounded-xl text-xs bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {customParamError && (
            <div
              role="alert"
              className="neu-inset rounded-2xl p-3 flex items-start gap-2 text-xs font-semibold text-[#BE123C] dark:text-rose-400"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{customParamError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowCustomParamForm(false);
                resetCustomParamForm();
              }}
              className="neu-btn min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={savingCustomParam}
              className="neu-cta min-h-[44px] px-5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {savingCustomParam
                ? t('common.saving')
                : editingCustomParamId
                  ? t('vitals.updateCustomBtn')
                  : t('vitals.saveCustomBtn')}
            </button>
          </div>
        </form>
      )}

      {/* Parameter Quick Selector Strip */}
      <section className="neu-raised rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[var(--neu-ink)] flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#0D7377] dark:text-teal-400" />
              <span>{t('vitals.chooseParam')}</span>
            </h2>
          </div>
          <span className="text-xs font-mono-num text-[var(--neu-ink-muted)]">
            {t('vitals.totalReadings', { count: measurements.length })}
          </span>
        </div>

        <div className="space-y-3">
          {categories.map((cat) => {
            const catParams = parameters.filter((p) => p.category === cat);
            if (catParams.length === 0) return null;
            return (
              <div key={cat}>
                <p className="text-[11px] font-semibold text-[var(--neu-ink-muted)] mb-2">{categoryLabel(cat)}</p>
                <div className="flex flex-wrap gap-2">
                  {catParams.map((param) => {
                    const active = selectedParam?.id === param.id;
                    const count = countByParam.get(param.id) ?? 0;
                    return (
                      <div key={param.id} className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleSelectParameter(param)}
                          className={`min-h-[42px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer transition-all ${
                            active
                              ? 'neu-cta text-white font-bold'
                              : 'neu-btn text-[var(--neu-ink)] font-medium'
                          }`}
                        >
                          <span>{param.label}</span>
                          <span
                            className={`text-[11px] font-mono-num ${
                              active ? 'text-teal-100' : 'text-[var(--neu-ink-muted)]'
                            }`}
                          >
                            {count > 0 ? `(${count})` : param.defaultUnit}
                          </span>
                        </button>
                        {param.isCustom && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditCustomParamForm(param)}
                              aria-label={`${t('common.edit')} ${param.label}`}
                              className="neu-btn min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[var(--neu-ink-muted)] hover:text-[#0D7377] dark:hover:text-teal-300 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const fallback = parameters.find((p) => p.id !== param.id) ?? null;
                                void onDeleteCustomParameter(param.id).then(() => {
                                  if (editingCustomParamId === param.id) {
                                    setShowCustomParamForm(false);
                                    resetCustomParamForm();
                                  }
                                  if (selectedParam?.id === param.id && fallback) {
                                    handleSelectParameter(fallback);
                                  }
                                });
                              }}
                              aria-label={`${t('common.delete')} ${param.label}`}
                              className="neu-btn min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[var(--neu-ink-muted)] hover:text-[#BE123C] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 5 Columns: Add / Edit Measurement Form */}
        <section className="lg:col-span-5 neu-raised rounded-3xl p-5 sm:p-6">
          <form onSubmit={(e) => void handleSubmitMeasurement(e)} className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold">
                  {editingId
                    ? t('vitals.editParamTitle', { label: selectedParam?.label ?? '' })
                    : t('vitals.registerParamTitle', { label: selectedParam?.label ?? '' })}
                </h2>
                <p className="text-xs text-[var(--neu-ink-muted)] mt-0.5">
                  {t('vitals.encryptedHint')}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {selectedParam?.isCustom && !editingId && (
                  <button
                    type="button"
                    onClick={() => openEditCustomParamForm(selectedParam)}
                    className="neu-btn min-h-[36px] px-3 rounded-xl text-xs font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{t('common.edit')}</span>
                  </button>
                )}
                {editingId && (
                  <button
                    type="button"
                    onClick={resetFormAfterSave}
                    className="neu-btn min-h-[36px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>{t('common.cancel')}</span>
                  </button>
                )}
              </div>
            </div>

            {selectedParam?.description && (
              <div className="neu-inset rounded-2xl px-3.5 py-2.5 flex items-start gap-2.5 text-xs">
                <FileText className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5 leading-relaxed">
                  <p className="font-semibold text-[var(--neu-ink)]">
                    {t('vitals.descHeading')}
                  </p>
                  <p className="text-[var(--neu-ink-muted)]">{selectedParam.description}</p>
                </div>
              </div>
            )}

            {(selectedParam?.normalRangeText ||
              (typeof selectedParam?.normalMin === 'number' && typeof selectedParam?.normalMax === 'number')) && (
              <div className="neu-inset rounded-2xl px-3.5 py-2.5 flex items-start gap-2.5 text-xs">
                <Info className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5 leading-relaxed">
                  <p className="font-semibold text-[var(--neu-ink)]">
                    {t('vitals.normalRefHeading')}
                  </p>
                  <p className="text-[var(--neu-ink-muted)]">
                    {selectedParam.normalRangeText ||
                      `${selectedParam.normalMin}–${selectedParam.normalMax} ${selectedParam.defaultUnit}`}
                  </p>
                  <p className="text-[11px] text-[var(--neu-ink-muted)] opacity-85">
                    {t('vitals.normalRefDisclaimer')}
                  </p>
                </div>
              </div>
            )}

            {/* Numeric Value Input(s) + Unit */}
            {selectedParam?.valueType === 'blood_pressure' ? (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="meas-primary" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
                    {selectedParam.primaryLabel ?? parameterInfo('blood_pressure').primaryLabel}
                  </label>
                  <input
                    ref={valueInputRef}
                    id="meas-primary"
                    type="text"
                    inputMode="decimal"
                    value={primaryInput}
                    onChange={(e) => setPrimaryInput(e.target.value)}
                    placeholder="120"
                    className="neu-inset w-full min-h-[46px] px-3.5 rounded-xl text-base font-mono-num font-bold bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
                  />
                </div>
                <div>
                  <label htmlFor="meas-secondary" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
                    {selectedParam.secondaryLabel ?? parameterInfo('blood_pressure').secondaryLabel}
                  </label>
                  <input
                    id="meas-secondary"
                    type="text"
                    inputMode="decimal"
                    value={secondaryInput}
                    onChange={(e) => setSecondaryInput(e.target.value)}
                    placeholder="80"
                    className="neu-inset w-full min-h-[46px] px-3.5 rounded-xl text-base font-mono-num font-bold bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label htmlFor="meas-primary" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
                  {t('vitals.measuredValue')}
                </label>
                <input
                  ref={valueInputRef}
                  id="meas-primary"
                  type="text"
                  inputMode="decimal"
                  value={primaryInput}
                  onChange={(e) => setPrimaryInput(e.target.value)}
                  placeholder={t('vitals.measuredValuePh', { label: selectedParam?.label ?? '' })}
                  className="neu-inset w-full min-h-[46px] px-4 rounded-xl text-base font-mono-num font-bold bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
                />
              </div>
            )}

            {/* Unit Picker (preset units OR custom unit) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="meas-unit" className="text-xs font-semibold text-[var(--neu-ink-muted)]">
                  {t('vitals.unit')}
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setCustomUnitMode((prev) => !prev);
                    if (customUnitMode && selectedParam) {
                      setUnit(selectedParam.defaultUnit);
                    }
                  }}
                  className="text-[11px] font-semibold text-[#0D7377] dark:text-teal-300 hover:underline cursor-pointer"
                >
                  {customUnitMode ? t('vitals.useStandardUnits') : t('vitals.typeCustomUnit')}
                </button>
              </div>
              {customUnitMode ? (
                <input
                  id="meas-unit"
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder={t('vitals.customUnitPh')}
                  maxLength={20}
                  className="neu-inset w-full min-h-[44px] px-3.5 rounded-xl text-sm font-mono-num bg-transparent text-[var(--neu-ink)] focus:outline-2 focus:outline-[#0D7377]"
                />
              ) : (
                <div className="flex flex-wrap gap-2">
                  {(selectedParam?.allowedUnits ?? [unit]).map((u) => {
                    const active = unit === u;
                    return (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setUnit(u)}
                        className={`min-h-[42px] px-3.5 rounded-xl text-xs font-mono-num font-bold cursor-pointer ${
                          active
                            ? 'neu-btn-selected text-[#0D7377] dark:text-teal-300'
                            : 'neu-btn text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)]'
                        }`}
                      >
                        {u}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Date & Time of Registration */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="meas-date" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
                  {t('vitals.dateOfReg')}
                </label>
                <div className="neu-inset min-h-[44px] px-3 rounded-xl flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
                  <input
                    id="meas-date"
                    type="date"
                    max={todayKey}
                    value={dateKey}
                    onChange={(e) => e.target.value && setDateKey(e.target.value)}
                    className="w-full bg-transparent text-sm font-mono-num font-semibold text-[var(--neu-ink)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="meas-time" className="text-xs font-semibold text-[var(--neu-ink-muted)]">
                    {t('vitals.timeOfReg')}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setDateKey(getTodayKey());
                      setTimeStr(getCurrentTimeInput());
                    }}
                    className="text-[11px] font-semibold text-[#0D7377] dark:text-teal-300 hover:underline cursor-pointer"
                  >
                    {t('common.now')}
                  </button>
                </div>
                <div className="neu-inset min-h-[44px] px-3 rounded-xl flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#0D7377] dark:text-teal-400 shrink-0" />
                  <input
                    id="meas-time"
                    type="time"
                    value={timeStr}
                    onChange={(e) => setTimeStr(e.target.value)}
                    className="w-full bg-transparent text-sm font-mono-num font-semibold text-[var(--neu-ink)] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Optional Note */}
            <div>
              <label htmlFor="meas-notes" className="block text-xs font-semibold text-[var(--neu-ink-muted)] mb-1.5">
                {t('vitals.optionalNote')}
              </label>
              <input
                id="meas-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('vitals.optionalNotePh')}
                maxLength={300}
                className="neu-inset w-full min-h-[44px] px-3.5 rounded-xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
              />
            </div>

            {feedback && (
              <div
                role="status"
                className="neu-inset rounded-2xl p-3 flex items-center gap-2 text-xs font-semibold text-[#0D7377] dark:text-teal-300"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{feedback}</span>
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

            <button
              type="submit"
              disabled={saving}
              className="neu-cta w-full min-h-[50px] rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Activity className="w-4 h-4" />
              <span>
                {saving
                  ? t('common.saving')
                  : editingId
                    ? t('vitals.saveUpdated')
                    : t('vitals.saveParamBtn', { label: selectedParam?.label ?? '' })}
              </span>
            </button>
          </form>
        </section>

        {/* Right 7 Columns: Graph Over Time + Stats */}
        <section className="lg:col-span-7 neu-raised rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-[#0D7377] dark:text-teal-400" />
                <span>{t('vitals.overTime', { label: selectedParam?.label ?? '' })}</span>
              </h2>
              <p className="text-xs text-[var(--neu-ink-muted)] mt-0.5">
                {t('vitals.plottedSub', { unit: activeChartUnit })}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {loggedUnitsForParam.length > 1 && (
                <select
                  aria-label={t('vitals.unit')}
                  value={activeChartUnit}
                  onChange={(e) => setChartUnitOverride(e.target.value)}
                  className="neu-inset min-h-[38px] px-2.5 rounded-xl text-xs font-mono-num font-semibold bg-transparent text-[var(--neu-ink)]"
                >
                  {loggedUnitsForParam.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              )}

              <div className="neu-inset rounded-xl p-1 flex items-center gap-1">
                {([
                  { key: '7', label: t('vitals.range7d') },
                  { key: '30', label: t('vitals.range30d') },
                  { key: '90', label: t('vitals.range90d') },
                  { key: '365', label: t('vitals.range1y') },
                  { key: 'all', label: t('common.all') },
                ] as const).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setRange(opt.key)}
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      range === opt.key
                        ? 'neu-cta text-white'
                        : 'text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {(selectedParam?.description || selectedParam?.normalRangeText) && (
            <div className="space-y-1">
              {selectedParam.description && (
                <p className="text-xs text-[var(--neu-ink-muted)] leading-relaxed">
                  <strong className="text-[var(--neu-ink)]">{t('vitals.descHeading')}:</strong>{' '}
                  {selectedParam.description}
                </p>
              )}
              {selectedParam.normalRangeText && (
                <p className="text-xs text-[var(--neu-ink-muted)] leading-relaxed">
                  <strong className="text-[var(--neu-ink)]">{t('vitals.normalRefInline')}</strong>{' '}
                  {selectedParam.normalRangeText}
                </p>
              )}
            </div>
          )}

          {/* KPI Summary Row */}
          {stats && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="neu-inset rounded-2xl p-3">
                <p className="text-[11px] text-[var(--neu-ink-muted)]">{t('vitals.kpiLatest')}</p>
                <p className="mt-0.5 text-sm sm:text-base font-bold font-mono-num text-[#0D7377] dark:text-teal-300">
                  {formatMeasurementValue(stats.latest)}
                </p>
              </div>
              <div className="neu-inset rounded-2xl p-3">
                <p className="text-[11px] text-[var(--neu-ink-muted)]">{t('vitals.kpiAvg')}</p>
                <p className="mt-0.5 text-sm sm:text-base font-bold font-mono-num text-[var(--neu-ink)]">
                  {stats.avgSec !== null
                    ? `${formatStatNum(stats.avg)}/${formatStatNum(stats.avgSec)}`
                    : formatStatNum(stats.avg)}{' '}
                  <span className="text-[11px] font-normal text-[var(--neu-ink-muted)]">{activeChartUnit}</span>
                </p>
              </div>
              <div className="neu-inset rounded-2xl p-3">
                <p className="text-[11px] text-[var(--neu-ink-muted)]">{t('vitals.kpiMinMax')}</p>
                <p className="mt-0.5 text-sm sm:text-base font-bold font-mono-num text-[var(--neu-ink)]">
                  {stats.minSec !== null && stats.maxSec !== null
                    ? `${formatStatNum(stats.min)}–${formatStatNum(stats.max)} / ${formatStatNum(stats.minSec)}–${formatStatNum(stats.maxSec)}`
                    : `${formatStatNum(stats.min)} – ${formatStatNum(stats.max)}`}
                </p>
              </div>
              <div className="neu-inset rounded-2xl p-3">
                <p className="text-[11px] text-[var(--neu-ink-muted)]">{t('vitals.kpiChange')}</p>
                <p className="mt-0.5 text-sm sm:text-base font-bold font-mono-num text-[var(--neu-ink)]">
                  {stats.delta > 0 ? '+' : ''}
                  {formatStatNum(stats.delta)}
                  {stats.deltaSec !== null
                    ? ` / ${stats.deltaSec > 0 ? '+' : ''}${formatStatNum(stats.deltaSec)}`
                    : ''}{' '}
                  <span className="text-[11px] font-normal text-[var(--neu-ink-muted)]">{activeChartUnit}</span>
                </p>
              </div>
            </div>
          )}

          {selectedParam && (
            <ParameterTrendChart
              parameter={selectedParam}
              records={chartRecords}
              unit={activeChartUnit}
              onSelectRecord={handleStartEdit}
            />
          )}
        </section>
      </div>

      {/* Saved Measurements Log (Add, Edit, Delete with Exact Date & Time) */}
      <section className="neu-raised rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">{t('vitals.savedTitle')}</h2>
            <p className="text-xs text-[var(--neu-ink-muted)] mt-0.5">
              {t('vitals.savedSub')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="neu-inset rounded-xl p-1 flex items-center gap-1">
              <button
                type="button"
                onClick={() => setHistoryScope('selected')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  historyScope === 'selected'
                    ? 'neu-cta text-white'
                    : 'text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)]'
                }`}
              >
                {selectedParam?.label} ({paramRecordsAllUnits.length})
              </button>
              <button
                type="button"
                onClick={() => setHistoryScope('all')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  historyScope === 'all'
                    ? 'neu-cta text-white'
                    : 'text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)]'
                }`}
              >
                {t('vitals.allParamsTab', { count: measurements.length })}
              </button>
            </div>
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[var(--neu-ink-muted)] absolute start-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('vitals.searchPh')}
            className="neu-inset w-full min-h-[44px] ps-11 pe-4 rounded-2xl text-sm bg-transparent text-[var(--neu-ink)] placeholder:text-[var(--neu-ink-muted)] focus:outline-2 focus:outline-[#0D7377]"
          />
        </div>

        {filteredHistory.length === 0 ? (
          <div className="neu-inset rounded-2xl p-6 text-center text-sm text-[var(--neu-ink-muted)]">
            {measurements.length === 0 ? t('vitals.emptyAll') : t('vitals.emptySearch')}
          </div>
        ) : (
          <div className="divide-y divide-[var(--neu-divider)]">
            {filteredHistory.map((rec) => {
              const dispLabel = parameterInfo(rec.parameterId, { label: rec.parameterLabel }).label;
              const timeFormatted = new Date(rec.timestamp).toLocaleTimeString(locale, {
                hour: '2-digit',
                minute: '2-digit',
              });
              const isConfirming = confirmDeleteId === rec.id;
              const isEditingRow = editingId === rec.id;
              return (
                <article
                  key={rec.id}
                  className={`py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl ${
                    isEditingRow ? 'px-3 -mx-3 neu-inset' : ''
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[var(--neu-ink)]">
                        {dispLabel}
                      </span>
                      <span aria-hidden="true" className="text-[var(--neu-ink-muted)]">·</span>
                      <span className="font-mono-num text-sm font-extrabold text-[#0D7377] dark:text-teal-300">
                        {formatMeasurementValue(rec)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--neu-ink-muted)]">
                      <span className="font-mono-num inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        {rec.dateKey}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        {timeFormatted}
                      </span>
                      {rec.notes && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="italic truncate max-w-md">{rec.notes}</span>
                        </>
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
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(rec)}
                        className="neu-btn min-h-[36px] px-3 rounded-xl text-xs font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{t('common.edit')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(rec.id)}
                        aria-label={`${t('common.delete')} ${dispLabel} ${rec.dateKey}`}
                        className="neu-btn min-h-[36px] px-3 rounded-xl text-xs font-semibold text-[#BE123C] dark:text-rose-400 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t('common.delete')}</span>
                      </button>
                    </div>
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

import React, { useMemo, useState } from 'react';
import { FileDown, TrendingUp, Database, SlidersHorizontal, ArrowRight, Pill, CalendarDays } from 'lucide-react';
import type { CatalogItem, CatalogItemOverride, CheckInEntry } from '../types/health';
import { getDateKey } from '../data/catalog';
import {
  aggregateEntriesByDate,
  computeDayOfWeekPatterns,
  computeLocalCorrelations,
  computeReliefEffectiveness,
  computeSymptomSummaries,
} from '../lib/correlationEngine';
import { useI18n } from '../i18n/I18nContext';

interface PatternsViewProps {
  entries: CheckInEntry[];
  triggerCatalog: CatalogItem[];
  overrides?: Record<string, CatalogItemOverride>;
  onExportPDF: () => void;
  onLoadSampleData: () => Promise<void>;
  onNavigateToAdvisor: () => void;
}

type WindowOption = '14' | '30' | 'all';
type LagFilter = 'all' | 'same_day' | 'next_day' | 'two_days_later';

export const PatternsView: React.FC<PatternsViewProps> = ({
  entries,
  triggerCatalog,
  overrides,
  onExportPDF,
  onLoadSampleData,
  onNavigateToAdvisor,
}) => {
  const { language, locale, t, outcomeLabel, formatShortDate } = useI18n();
  const [windowDays, setWindowDays] = useState<WindowOption>('30');
  const [selectedSymptomFilter, setSelectedSymptomFilter] = useState<string>('all');
  const [lagFilter, setLagFilter] = useState<LagFilter>('all');
  const [loadingDemo, setLoadingDemo] = useState(false);

  const lagLabels: Record<'same_day' | 'next_day' | 'two_days_later', string> = {
    same_day: t('patterns.lagSameDay'),
    next_day: t('patterns.lagNextDay'),
    two_days_later: t('patterns.lagTwoDays'),
  };

  const confidenceLabel = (conf: 'Strong' | 'Moderate' | 'Emerging'): string => {
    if (conf === 'Strong') return t('patterns.confStrong');
    if (conf === 'Moderate') return t('patterns.confModerate');
    return t('patterns.confEmerging');
  };

  const filteredEntries = useMemo(() => {
    if (windowDays === 'all') return entries;
    const days = Number(windowDays);
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    const cutoffKey = getDateKey(cutoff);
    return entries.filter((e) => e.dateKey >= cutoffKey);
  }, [entries, windowDays]);

  const uniqueLoggedDays = useMemo(
    () => aggregateEntriesByDate(filteredEntries).length,
    [filteredEntries]
  );

  const summaries = useMemo(
    () => computeSymptomSummaries(filteredEntries, language, overrides),
    [filteredEntries, language, overrides]
  );

  const allCorrelations = useMemo(
    () => computeLocalCorrelations(filteredEntries, triggerCatalog, language, overrides),
    [filteredEntries, triggerCatalog, language, overrides]
  );

  const reliefStats = useMemo(
    () => computeReliefEffectiveness(filteredEntries, language, overrides),
    [filteredEntries, language, overrides]
  );

  const dayOfWeekStats = useMemo(
    () => computeDayOfWeekPatterns(filteredEntries, language),
    [filteredEntries, language]
  );

  const effectiveSymptomFilter =
    selectedSymptomFilter === 'all' || summaries.some((s) => s.symptomId === selectedSymptomFilter)
      ? selectedSymptomFilter
      : 'all';

  const visibleCorrelations = useMemo(() => {
    return allCorrelations.filter((c) => {
      if (effectiveSymptomFilter !== 'all' && c.symptomId !== effectiveSymptomFilter) return false;
      if (lagFilter !== 'all' && c.lagType !== lagFilter) return false;
      return true;
    });
  }, [allCorrelations, effectiveSymptomFilter, lagFilter]);

  const timelineDays = useMemo(() => {
    const dailyEntries = aggregateEntriesByDate(entries);
    const map = new Map(dailyEntries.map((e) => [e.dateKey, e]));
    const arr: Array<{ dateKey: string; label: string; maxSev: number; count: number; logged: boolean }> = [];
    const today = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const dk = getDateKey(d);
      const entry = map.get(dk);
      const maxSev = entry && entry.symptoms.length > 0 ? Math.max(...entry.symptoms.map((s) => s.severity)) : 0;
      arr.push({
        dateKey: dk,
        label: d.toLocaleDateString(locale, { month: 'numeric', day: 'numeric' }),
        maxSev,
        count: entry?.symptoms.length ?? 0,
        logged: Boolean(entry),
      });
    }
    return arr;
  }, [entries, locale]);

  const peakWeekday = useMemo(() => {
    const logged = dayOfWeekStats.filter((d) => d.loggedDays > 0);
    if (logged.length === 0) return null;
    return logged.reduce((best, cur) =>
      cur.symptomRate > best.symptomRate || (cur.symptomRate === best.symptomRate && cur.avgPeakSeverity > best.avgPeakSeverity)
        ? cur
        : best
    );
  }, [dayOfWeekStats]);

  const handleLoadSample = async () => {
    setLoadingDemo(true);
    await onLoadSampleData();
    setLoadingDemo(false);
  };

  return (
    <div className="space-y-6">
      <section className="neu-raised rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {t('patterns.title')}
          </h1>
          <p className="mt-1 text-sm text-[var(--neu-ink-muted)]">
            {t('patterns.subtitle', { count: filteredEntries.length })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="neu-inset rounded-xl p-1 flex items-center gap-1">
            {([
              { key: '14', label: t('patterns.win14') },
              { key: '30', label: t('patterns.win30') },
              { key: 'all', label: t('patterns.winAll') },
            ] as const).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setWindowDays(opt.key)}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-all ${
                  windowDays === opt.key
                    ? 'neu-cta text-white'
                    : 'text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onExportPDF}
            className="neu-btn min-h-[44px] px-4 rounded-xl text-xs font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <FileDown className="w-4 h-4 shrink-0" />
            <span>{t('app.exportGpPdf')}</span>
          </button>
        </div>
      </section>

      {uniqueLoggedDays < 3 ? (
        <section className="neu-raised rounded-3xl p-8 text-center max-w-2xl mx-auto">
          <div className="neu-inset w-14 h-14 rounded-2xl mx-auto flex items-center justify-center text-[#0D7377] dark:text-teal-400">
            <TrendingUp className="w-7 h-7" />
          </div>
          <h2 className="mt-4 text-xl font-bold">{t('patterns.unlockTitle')}</h2>
          <p className="mt-2 text-sm text-[var(--neu-ink-muted)] leading-relaxed">
            {t('patterns.unlockBody', {
              count: uniqueLoggedDays,
              unit: uniqueLoggedDays === 1 ? t('common.day') : t('common.days'),
            })}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={loadingDemo}
              onClick={() => void handleLoadSample()}
              className="neu-cta min-h-[46px] px-5 rounded-2xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Database className="w-4 h-4" />
              <span>{loadingDemo ? t('patterns.loadingDemo') : t('patterns.loadSample')}</span>
            </button>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 Cols: Trigger Correlations + Relief Effectiveness */}
          <div className="lg:col-span-7 space-y-6">
            <section className="neu-raised rounded-3xl p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">{t('patterns.highlightedTitle')}</h2>
                  <p className="text-xs text-[var(--neu-ink-muted)] mt-0.5">
                    {t('patterns.highlightedSub')}
                  </p>
                </div>

                {summaries.length > 0 && (
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="w-4 h-4 text-[var(--neu-ink-muted)] shrink-0" />
                    <select
                      aria-label={t('patterns.allSymptoms')}
                      value={effectiveSymptomFilter}
                      onChange={(e) => setSelectedSymptomFilter(e.target.value)}
                      className="neu-inset min-h-[40px] px-3 rounded-xl text-xs font-semibold text-[var(--neu-ink)] bg-transparent focus:outline-2 focus:outline-[#0D7377]"
                    >
                      <option value="all">{t('patterns.allSymptoms')}</option>
                      {summaries.map((s) => (
                        <option key={s.symptomId} value={s.symptomId}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Lag Filter Tabs */}
              <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-1">
                {([
                  { id: 'all', label: t('patterns.allDelays') },
                  { id: 'same_day', label: t('patterns.lagSameDay') },
                  { id: 'next_day', label: t('patterns.lagNextDay') },
                  { id: 'two_days_later', label: t('patterns.lagTwoDays') },
                ] as const).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setLagFilter(tab.id)}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                      lagFilter === tab.id
                        ? 'neu-btn-selected text-[#0D7377] dark:text-teal-300'
                        : 'neu-btn text-[var(--neu-ink-muted)] hover:text-[var(--neu-ink)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {visibleCorrelations.length === 0 ? (
                <div className="mt-5 neu-inset rounded-2xl p-5 text-sm text-[var(--neu-ink-muted)]">
                  {t('patterns.noMatches')}
                </div>
              ) : (
                <div className="mt-5 space-y-4">
                  {visibleCorrelations.map((insight) => (
                    <article
                      key={insight.id}
                      className="neu-inset rounded-2xl p-4 sm:p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--neu-ink-muted)]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#0D7377] dark:text-teal-300">
                            {t('patterns.patternSuffix', { conf: confidenceLabel(insight.confidence) })}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{lagLabels[insight.lagType]}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">
                            {t('patterns.baselineX', { lift: insight.lift })}
                          </span>
                          {insight.severityDelta >= 0.3 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-num font-semibold text-[#B45309] dark:text-amber-300">
                                {t('patterns.avgSevPlus', { delta: insight.severityDelta })}
                              </span>
                            </>
                          )}
                        </div>
                        <span className="font-mono-num font-bold text-sm text-[var(--neu-ink)]">
                          {insight.conditionalRate}%
                        </span>
                      </div>

                      <p className="text-sm sm:text-[15px] font-medium text-[var(--neu-ink)] leading-snug">
                        {insight.summaryText}
                      </p>

                      <div className="space-y-1.5 pt-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num text-[var(--neu-ink-muted)]">
                          <span>
                            {t('patterns.withTriggers', {
                              triggers: insight.triggerLabels.join(' + '),
                              rate: insight.conditionalRate,
                              sev: insight.avgSeverityWithTrigger,
                            })}
                          </span>
                          <span>
                            {t('patterns.baselineStat', {
                              rate: insight.baselineRate,
                              sev: insight.baselineAvgSeverity,
                            })}
                          </span>
                        </div>
                        <div className="relative h-2.5 rounded-full bg-slate-300/60 dark:bg-slate-700/60 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#0D7377] dark:bg-teal-400 transition-all"
                            style={{ width: `${Math.min(100, insight.conditionalRate)}%` }}
                          />
                          <div
                            title={`${t('patterns.baselineStat', { rate: insight.baselineRate, sev: insight.baselineAvgSeverity })}`}
                            className="absolute top-0 bottom-0 w-0.5 bg-slate-800 dark:bg-slate-100"
                            style={{ insetInlineStart: `${Math.min(98, insight.baselineRate)}%` }}
                          />
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              <div className="mt-5 pt-4 border-t border-[var(--neu-divider)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-[var(--neu-ink-muted)]">
                  {t('patterns.readyAdvisor')}
                </p>
                <button
                  type="button"
                  onClick={onNavigateToAdvisor}
                  className="neu-btn min-h-[44px] px-4 rounded-xl text-xs font-semibold text-[#0D7377] dark:text-teal-300 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <span>{t('patterns.askAdvisor')}</span>
                  <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
                </button>
              </div>
            </section>

            {/* What Actually Helped (Relief Effectiveness) */}
            <section className="neu-raised rounded-3xl p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Pill className="w-4 h-4 text-[#0D7377] dark:text-teal-400" />
                  <span>{t('patterns.reliefTitle')}</span>
                </h2>
                <p className="text-xs text-[var(--neu-ink-muted)] mt-0.5">
                  {t('patterns.reliefSub')}
                </p>
              </div>

              {reliefStats.length === 0 ? (
                <div className="neu-inset rounded-2xl p-5 text-sm text-[var(--neu-ink-muted)]">
                  {t('patterns.noReliefs')}
                </div>
              ) : (
                <div className="space-y-3.5">
                  {reliefStats.map((rel) => (
                    <article key={rel.reliefId} className="neu-inset rounded-2xl p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-[var(--neu-ink)]">{rel.label}</h3>
                          {rel.topSymptoms.length > 0 && (
                            <p className="text-xs text-[var(--neu-ink-muted)] mt-0.5">
                              {t('patterns.usedFor', { symptoms: rel.topSymptoms.join(' · ') })}
                            </p>
                          )}
                        </div>
                        <div className="text-end font-mono-num">
                          <span className="text-sm font-bold text-[#0D7377] dark:text-teal-300">
                            {t('patterns.helpedPct', { rate: rel.helpedRate })}
                          </span>
                          <p className="text-[11px] text-[var(--neu-ink-muted)]">
                            {t('patterns.anyBenefit', {
                              uses: rel.uses,
                              unit: rel.uses === 1 ? t('common.use') : t('common.uses'),
                              rate: rel.anyBenefitRate,
                            })}
                          </p>
                        </div>
                      </div>

                      <div className="h-2.5 rounded-full bg-slate-300/60 dark:bg-slate-700/60 overflow-hidden flex">
                        <div
                          className="h-full bg-[#0D7377] dark:bg-teal-400"
                          style={{ width: `${(rel.helpedCount / rel.uses) * 100}%` }}
                          title={`${outcomeLabel('helped')}: ${rel.helpedCount}`}
                        />
                        <div
                          className="h-full bg-[#B45309] dark:bg-amber-400"
                          style={{ width: `${(rel.partialCount / rel.uses) * 100}%` }}
                          title={`${outcomeLabel('partial')}: ${rel.partialCount}`}
                        />
                        <div
                          className="h-full bg-slate-500/70"
                          style={{ width: `${(rel.noEffectCount / rel.uses) * 100}%` }}
                          title={`${outcomeLabel('no_effect')}: ${rel.noEffectCount}`}
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono-num text-[var(--neu-ink-muted)]">
                        <span>{outcomeLabel('helped')}: {rel.helpedCount}</span>
                        <span>·</span>
                        <span>{outcomeLabel('partial')}: {rel.partialCount}</span>
                        <span>·</span>
                        <span>{outcomeLabel('no_effect')}: {rel.noEffectCount}</span>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right 5 Cols: 14-Day Intensity + Day-of-Week Cycle + Symptom Summary */}
          <div className="lg:col-span-5 space-y-6">
            <section className="neu-raised rounded-3xl p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold">{t('patterns.peak14Title')}</h2>
                <span className="text-xs font-mono-num text-[var(--neu-ink-muted)]">{t('patterns.scale05')}</span>
              </div>
              <div className="mt-5 neu-inset rounded-2xl p-4" dir="ltr">
                <div className="grid grid-cols-14 gap-1.5 items-end h-32">
                  {timelineDays.map((day) => {
                    const heightPct = day.maxSev > 0 ? (day.maxSev / 5) * 100 : day.logged ? 8 : 0;
                    const barColor =
                      day.maxSev >= 4
                        ? 'bg-[#BE123C]'
                        : day.maxSev === 3
                          ? 'bg-[#B45309]'
                          : day.maxSev > 0
                            ? 'bg-[#0D7377] dark:bg-teal-400'
                            : 'bg-slate-400/50';
                    const symUnit = day.count === 1 ? t('common.symptomSingular') : t('common.symptomPlural');
                    return (
                      <div key={day.dateKey} className="flex flex-col items-center justify-end h-full gap-1.5">
                        <div className="w-full flex-1 flex items-end justify-center">
                          <div
                            title={`${formatShortDate(day.dateKey)}: ${day.logged ? `${day.maxSev}/5 (${day.count} ${symUnit})` : '—'}`}
                            className={`w-full max-w-[14px] rounded-t-md transition-all ${barColor}`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span className="text-[9px] font-mono-num text-[var(--neu-ink-muted)] -rotate-45 origin-center">
                          {day.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-[var(--neu-ink-muted)]">
                <span>{t('patterns.legendMild')}</span>
                <span>·</span>
                <span>{t('patterns.legendModerate')}</span>
                <span>·</span>
                <span>{t('patterns.legendSevere')}</span>
              </div>
            </section>

            {/* Day-of-Week Flare-Up Cycle */}
            <section className="neu-raised rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-[#0D7377] dark:text-teal-400" />
                  <span>{t('patterns.dowTitle')}</span>
                </h2>
                {peakWeekday && peakWeekday.symptomRate > 0 && (
                  <span className="text-xs font-mono-num text-[var(--neu-ink-muted)]">
                    {t('patterns.dowPeak', { day: peakWeekday.shortName, rate: peakWeekday.symptomRate })}
                  </span>
                )}
              </div>

              <div className="neu-inset rounded-2xl p-4">
                <div className="grid grid-cols-7 gap-2 items-end h-28">
                  {dayOfWeekStats.map((day) => {
                    const barHeight = day.loggedDays > 0 ? Math.max(8, day.symptomRate) : 0;
                    const barClass =
                      day.symptomRate >= 70
                        ? 'bg-[#BE123C]'
                        : day.symptomRate >= 45
                          ? 'bg-[#B45309]'
                          : 'bg-[#0D7377] dark:bg-teal-400';
                    return (
                      <div key={day.dayIndex} className="flex flex-col items-center justify-end h-full gap-1.5">
                        <span className="text-[10px] font-mono-num text-[var(--neu-ink-muted)]">
                          {day.loggedDays > 0 ? `${day.symptomRate}%` : '—'}
                        </span>
                        <div className="w-full flex-1 flex items-end justify-center">
                          <div
                            title={`${day.dayName}: ${day.symptomDays}/${day.loggedDays} (${day.symptomRate}%), ${day.avgPeakSeverity}/5`}
                            className={`w-full max-w-[20px] rounded-t-md transition-all ${barClass}`}
                            style={{ height: `${barHeight}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-semibold text-[var(--neu-ink)]">
                          {day.shortName}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
              <p className="text-xs text-[var(--neu-ink-muted)]">
                {t('patterns.dowSub')}
              </p>
            </section>

            <section className="neu-raised rounded-3xl p-5 sm:p-6">
              <h2 className="text-base font-bold">{t('patterns.freqTitle')}</h2>
              {summaries.length === 0 ? (
                <p className="mt-3 text-sm text-[var(--neu-ink-muted)]">
                  {t('patterns.allSymptomFree')}
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-start border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[var(--neu-divider)] text-xs text-[var(--neu-ink-muted)]">
                        <th className="py-2 pe-2 font-semibold text-start">{t('patterns.colSymptom')}</th>
                        <th className="py-2 px-2 font-semibold text-end">{t('patterns.colDays')}</th>
                        <th className="py-2 px-2 font-semibold text-end">{t('patterns.colRate')}</th>
                        <th className="py-2 ps-2 font-semibold text-end">{t('patterns.colAvgSev')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--neu-divider)]">
                      {summaries.map((s) => (
                        <tr key={s.symptomId}>
                          <td className="py-2.5 pe-2 font-medium text-[var(--neu-ink)]">{s.label}</td>
                          <td className="py-2.5 px-2 text-end font-mono-num text-[var(--neu-ink)]">{s.count}</td>
                          <td className="py-2.5 px-2 text-end font-mono-num text-[var(--neu-ink-muted)]">{s.frequencyPct}%</td>
                          <td className="py-2.5 ps-2 text-end font-mono-num font-semibold text-[var(--neu-ink)]">
                            {s.avgSeverity}/5
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
};

import type {
  CatalogItem,
  CatalogItemOverride,
  CheckInEntry,
  CorrelationInsight,
  DayOfWeekStat,
  LanguageCode,
  ReliefEffectivenessStat,
  SymptomSummaryStat,
} from '../types/health';
import {
  getPack,
  getReliefLabel,
  getSymptomLabel,
  getTriggerLabel,
  translate,
} from '../i18n';

function addDays(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function getConfidence(coOccurrences: number, conditionalRate: number, lift: number): 'Strong' | 'Moderate' | 'Emerging' {
  if (coOccurrences >= 4 && conditionalRate >= 65 && lift >= 1.5) return 'Strong';
  if (coOccurrences >= 3 && conditionalRate >= 50 && lift >= 1.25) return 'Moderate';
  return 'Emerging';
}

/**
 * Combines multiple timestamped registrations on the same calendar date into one daily record
 * so daily rates, weekday patterns, and 24h/48h lag correlations remain accurate when users log multiple times a day.
 */
export function aggregateEntriesByDate(entries: CheckInEntry[]): CheckInEntry[] {
  const map = new Map<string, CheckInEntry>();

  const chronological = [...entries].sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0));
  for (const entry of chronological) {
    const existing = map.get(entry.dateKey);
    if (!existing) {
      map.set(entry.dateKey, {
        ...entry,
        symptoms: [...entry.symptoms],
        triggers: [...entry.triggers],
        reliefs: [...(entry.reliefs ?? [])],
      });
      continue;
    }

    const symMap = new Map(existing.symptoms.map((s) => [s.id, { ...s }]));
    for (const s of entry.symptoms) {
      const prev = symMap.get(s.id);
      if (!prev || s.severity > prev.severity) {
        symMap.set(s.id, { ...s });
      }
    }

    const mergedTriggers = Array.from(new Set([...existing.triggers, ...entry.triggers]));
    const mergedReliefs = [...(existing.reliefs ?? []), ...(entry.reliefs ?? [])];

    map.set(entry.dateKey, {
      ...existing,
      timestamp: Math.max(existing.timestamp, entry.timestamp),
      symptoms: Array.from(symMap.values()),
      triggers: mergedTriggers,
      reliefs: mergedReliefs,
      sleepHours: entry.sleepHours ?? existing.sleepHours,
      stressLevel:
        entry.stressLevel !== null && existing.stressLevel !== null
          ? (Math.max(entry.stressLevel, existing.stressLevel) as 1 | 2 | 3 | 4 | 5)
          : entry.stressLevel ?? existing.stressLevel,
      notes: [existing.notes, entry.notes].filter(Boolean).join(' · '),
    });
  }

  return Array.from(map.values()).sort((a, b) => a.dateKey.localeCompare(b.dateKey));
}

export function computeSymptomSummaries(
  entries: CheckInEntry[],
  lang: LanguageCode = 'en',
  overrides?: Record<string, CatalogItemOverride>
): SymptomSummaryStat[] {
  const daily = aggregateEntriesByDate(entries);
  const totalDays = daily.length;
  if (totalDays === 0) return [];

  const map = new Map<
    string,
    { label: string; count: number; severitySum: number; maxSeverity: number; lastSeenDate: string }
  >();

  for (const entry of daily) {
    for (const s of entry.symptoms) {
      const localizedLabel = getSymptomLabel(lang, s.id, s.label, overrides);
      const existing = map.get(s.id);
      if (existing) {
        existing.count += 1;
        existing.severitySum += s.severity;
        existing.maxSeverity = Math.max(existing.maxSeverity, s.severity);
        if (entry.dateKey > existing.lastSeenDate) {
          existing.lastSeenDate = entry.dateKey;
        }
      } else {
        map.set(s.id, {
          label: localizedLabel,
          count: 1,
          severitySum: s.severity,
          maxSeverity: s.severity,
          lastSeenDate: entry.dateKey,
        });
      }
    }
  }

  return Array.from(map.entries())
    .map(([symptomId, stat]) => ({
      symptomId,
      label: stat.label,
      count: stat.count,
      avgSeverity: Number((stat.severitySum / stat.count).toFixed(1)),
      maxSeverity: stat.maxSeverity,
      frequencyPct: Math.round((stat.count / totalDays) * 100),
      lastSeenDate: stat.lastSeenDate,
    }))
    .sort((a, b) => b.count - a.count || b.avgSeverity - a.avgSeverity);
}

/**
 * Computes day-of-week flare-up frequency and peak severity across Mon–Sun.
 */
export function computeDayOfWeekPatterns(
  entries: CheckInEntry[],
  lang: LanguageCode = 'en'
): DayOfWeekStat[] {
  const daily = aggregateEntriesByDate(entries);
  const pack = getPack(lang);
  const dayIndices = [1, 2, 3, 4, 5, 6, 0]; // Mon..Sun matching pack.weekdays

  const buckets = new Map<number, { logged: number; symDays: number; sevSum: number }>();
  for (const idx of dayIndices) {
    buckets.set(idx, { logged: 0, symDays: 0, sevSum: 0 });
  }

  for (const entry of daily) {
    const [y, m, d] = entry.dateKey.split('-').map(Number);
    if (!y || !m || !d) continue;
    const dow = new Date(y, m - 1, d).getDay();
    const bucket = buckets.get(dow);
    if (!bucket) continue;
    bucket.logged += 1;
    if (entry.symptoms.length > 0) {
      bucket.symDays += 1;
      bucket.sevSum += Math.max(...entry.symptoms.map((s) => s.severity));
    }
  }

  return dayIndices.map((idx, pos) => {
    const b = buckets.get(idx)!;
    return {
      dayIndex: idx,
      dayName: pack.weekdays.full[pos],
      shortName: pack.weekdays.short[pos],
      loggedDays: b.logged,
      symptomDays: b.symDays,
      symptomRate: b.logged > 0 ? Math.round((b.symDays / b.logged) * 100) : 0,
      avgPeakSeverity: b.symDays > 0 ? Number((b.sevSum / b.symDays).toFixed(1)) : 0,
    };
  });
}

/**
 * Computes local medication & relief effectiveness across all check-ins ("What actually helped?").
 */
export function computeReliefEffectiveness(
  entries: CheckInEntry[],
  lang: LanguageCode = 'en',
  overrides?: Record<string, CatalogItemOverride>
): ReliefEffectivenessStat[] {
  const map = new Map<
    string,
    {
      label: string;
      uses: number;
      helpedCount: number;
      partialCount: number;
      noEffectCount: number;
      symptomCounts: Map<string, number>;
    }
  >();

  for (const entry of entries) {
    const reliefs = entry.reliefs ?? [];
    for (const r of reliefs) {
      const localizedRelief = getReliefLabel(lang, r.id, r.label, overrides);
      let stat = map.get(r.id);
      if (!stat) {
        stat = {
          label: localizedRelief,
          uses: 0,
          helpedCount: 0,
          partialCount: 0,
          noEffectCount: 0,
          symptomCounts: new Map(),
        };
        map.set(r.id, stat);
      }
      stat.uses += 1;
      if (r.outcome === 'helped') stat.helpedCount += 1;
      else if (r.outcome === 'partial') stat.partialCount += 1;
      else stat.noEffectCount += 1;

      for (const s of entry.symptoms) {
        const localizedSym = getSymptomLabel(lang, s.id, s.label, overrides);
        stat.symptomCounts.set(localizedSym, (stat.symptomCounts.get(localizedSym) ?? 0) + 1);
      }
    }
  }

  return Array.from(map.entries())
    .map(([reliefId, stat]) => {
      const helpedRate = Math.round((stat.helpedCount / stat.uses) * 100);
      const anyBenefitRate = Math.round(((stat.helpedCount + stat.partialCount) / stat.uses) * 100);
      const topSymptoms = Array.from(stat.symptomCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([label]) => label);

      const symptomClause =
        topSymptoms.length > 0
          ? translate(lang, 'patterns.reliefWhenUsedFor', {
              symptoms: topSymptoms.slice(0, 2).join(' & '),
            })
          : '';
      const unit = stat.uses === 1 ? translate(lang, 'common.use') : translate(lang, 'common.uses');
      const summaryText = translate(lang, 'patterns.reliefSummary', {
        label: stat.label,
        rate: helpedRate,
        symptomClause,
        helped: stat.helpedCount,
        partial: stat.partialCount,
        noEffect: stat.noEffectCount,
        uses: stat.uses,
        unit,
      });

      return {
        reliefId,
        label: stat.label,
        uses: stat.uses,
        helpedCount: stat.helpedCount,
        partialCount: stat.partialCount,
        noEffectCount: stat.noEffectCount,
        helpedRate,
        anyBenefitRate,
        topSymptoms,
        summaryText,
      };
    })
    .sort((a, b) => b.helpedRate - a.helpedRate || b.uses - a.uses);
}

/**
 * Smarter local JavaScript correlation engine:
 * Evaluates same-day, next-day (24h), and delayed (48h) conditional probabilities,
 * relative risk lift, AND average symptom severity impact for single and two-factor triggers.
 */
export function computeLocalCorrelations(
  entries: CheckInEntry[],
  triggerCatalog: CatalogItem[],
  lang: LanguageCode = 'en',
  overrides?: Record<string, CatalogItemOverride>
): CorrelationInsight[] {
  const sorted = aggregateEntriesByDate(entries);
  if (sorted.length < 3) return [];

  const lagOffsets: Array<{ lagType: 'same_day' | 'next_day' | 'two_days_later'; offset: number; phrase: string }> = [
    { lagType: 'same_day', offset: 0, phrase: translate(lang, 'patterns.corrSameDayPhrase') },
    { lagType: 'next_day', offset: 1, phrase: translate(lang, 'patterns.corrNextDayPhrase') },
    { lagType: 'two_days_later', offset: 2, phrase: translate(lang, 'patterns.corrTwoDaysPhrase') },
  ];

  const byDate = new Map<string, CheckInEntry>();
  for (const e of sorted) {
    byDate.set(e.dateKey, e);
  }

  const triggerLabelMap = new Map<string, string>();
  for (const tr of triggerCatalog) {
    triggerLabelMap.set(tr.id, getTriggerLabel(lang, tr.id, tr.label, overrides));
  }

  const symptomLabels = new Map<string, string>();
  const triggerSet = new Set<string>();

  for (const e of sorted) {
    for (const s of e.symptoms) {
      symptomLabels.set(s.id, getSymptomLabel(lang, s.id, s.label, overrides));
    }
    for (const tr of e.triggers) {
      triggerSet.add(tr);
      if (!triggerLabelMap.has(tr)) {
        triggerLabelMap.set(tr, getTriggerLabel(lang, tr, tr, overrides));
      }
    }
  }

  const totalDays = sorted.length;
  const triggers = Array.from(triggerSet);
  const insights: CorrelationInsight[] = [];

  for (const [symptomId, symptomLabel] of symptomLabels.entries()) {
    const symptomOccurrences = sorted
      .map((e) => e.symptoms.find((s) => s.id === symptomId))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));

    const symptomDays = symptomOccurrences.length;
    if (symptomDays < 2) continue;

    const baselineRate = (symptomDays / totalDays) * 100;
    const baselineAvgSeverity = Number(
      (symptomOccurrences.reduce((acc, s) => acc + s.severity, 0) / symptomDays).toFixed(1)
    );
    const singleRates = new Map<string, number>();

    // 1. Evaluate Single Triggers across same-day, 24h lag, and 48h lag
    for (const triggerId of triggers) {
      for (const lag of lagOffsets) {
        let triggerDays = 0;
        let coOccurrences = 0;
        let sevSum = 0;

        for (const e of sorted) {
          if (!e.triggers.includes(triggerId)) continue;
          const targetEntry = lag.offset === 0 ? e : byDate.get(addDays(e.dateKey, lag.offset));
          if (!targetEntry) continue;

          triggerDays += 1;
          const matchedSym = targetEntry.symptoms.find((s) => s.id === symptomId);
          if (matchedSym) {
            coOccurrences += 1;
            sevSum += matchedSym.severity;
          }
        }

        if (triggerDays < 2 || coOccurrences < 2) continue;

        const conditionalRate = Math.round((coOccurrences / triggerDays) * 100);
        const lift = Number(((coOccurrences / triggerDays) / (symptomDays / totalDays)).toFixed(2));
        const avgSeverityWithTrigger = Number((sevSum / coOccurrences).toFixed(1));
        const severityDelta = Number((avgSeverityWithTrigger - baselineAvgSeverity).toFixed(1));
        singleRates.set(`${lag.lagType}:${triggerId}`, conditionalRate);

        const strongFrequency = conditionalRate >= 45 && lift >= 1.2;
        const severityEscalator = conditionalRate >= 40 && severityDelta >= 0.5 && coOccurrences >= 2;

        if (strongFrequency || severityEscalator) {
          const triggerLabel = triggerLabelMap.get(triggerId) ?? triggerId;
          const sevNote =
            severityDelta >= 0.4
              ? translate(lang, 'patterns.corrSevNote', {
                  sev: avgSeverityWithTrigger,
                  delta: severityDelta,
                })
              : '';
          const baseSummary = translate(lang, 'patterns.corrSummary', {
            symptom: symptomLabel,
            rate: conditionalRate,
            lagPhrase: lag.phrase,
            triggers: triggerLabel,
            co: coOccurrences,
            total: triggerDays,
            lift,
          });
          insights.push({
            id: `${symptomId}__${lag.lagType}__${triggerId}`,
            symptomId,
            symptomLabel,
            triggerIds: [triggerId],
            triggerLabels: [triggerLabel],
            lagType: lag.lagType,
            coOccurrences,
            triggerOccurrences: triggerDays,
            totalDays,
            conditionalRate,
            baselineRate: Math.round(baselineRate),
            lift,
            avgSeverityWithTrigger,
            baselineAvgSeverity,
            severityDelta,
            confidence: getConfidence(coOccurrences, conditionalRate, lift),
            summaryText: `${baseSummary}${sevNote}`,
          });
        }
      }
    }

    // 2. Evaluate Two-Factor Trigger Combinations (same-day, 24h lag, and 48h lag)
    for (let i = 0; i < triggers.length; i++) {
      for (let j = i + 1; j < triggers.length; j++) {
        const t1 = triggers[i];
        const t2 = triggers[j];
        for (const lag of lagOffsets) {
          let pairDays = 0;
          let coOccurrences = 0;
          let sevSum = 0;

          for (const e of sorted) {
            if (!e.triggers.includes(t1) || !e.triggers.includes(t2)) continue;
            const targetEntry = lag.offset === 0 ? e : byDate.get(addDays(e.dateKey, lag.offset));
            if (!targetEntry) continue;

            pairDays += 1;
            const matchedSym = targetEntry.symptoms.find((s) => s.id === symptomId);
            if (matchedSym) {
              coOccurrences += 1;
              sevSum += matchedSym.severity;
            }
          }

          if (pairDays < 2 || coOccurrences < 2) continue;

          const conditionalRate = Math.round((coOccurrences / pairDays) * 100);
          const lift = Number(((coOccurrences / pairDays) / (symptomDays / totalDays)).toFixed(2));
          const avgSeverityWithTrigger = Number((sevSum / coOccurrences).toFixed(1));
          const severityDelta = Number((avgSeverityWithTrigger - baselineAvgSeverity).toFixed(1));

          const r1 = singleRates.get(`${lag.lagType}:${t1}`) ?? 0;
          const r2 = singleRates.get(`${lag.lagType}:${t2}`) ?? 0;

          if (conditionalRate >= 60 && lift >= 1.35 && conditionalRate >= Math.max(r1, r2)) {
            const l1 = triggerLabelMap.get(t1) ?? t1;
            const l2 = triggerLabelMap.get(t2) ?? t2;
            const sevNote =
              severityDelta >= 0.4
                ? translate(lang, 'patterns.corrSevNote', {
                    sev: avgSeverityWithTrigger,
                    delta: severityDelta,
                  })
                : '';
            const baseSummary = translate(lang, 'patterns.corrSummary', {
              symptom: symptomLabel,
              rate: conditionalRate,
              lagPhrase: lag.phrase,
              triggers: `${l1} + ${l2}`,
              co: coOccurrences,
              total: pairDays,
              lift,
            });
            insights.push({
              id: `${symptomId}__${lag.lagType}__${t1}+${t2}`,
              symptomId,
              symptomLabel,
              triggerIds: [t1, t2],
              triggerLabels: [l1, l2],
              lagType: lag.lagType,
              coOccurrences,
              triggerOccurrences: pairDays,
              totalDays,
              conditionalRate,
              baselineRate: Math.round(baselineRate),
              lift,
              avgSeverityWithTrigger,
              baselineAvgSeverity,
              severityDelta,
              confidence: getConfidence(coOccurrences, conditionalRate, lift),
              summaryText: `${baseSummary}${sevNote}`,
            });
          }
        }
      }
    }
  }

  return insights
    .sort((a, b) => {
      const scoreA =
        a.conditionalRate * 0.5 +
        a.lift * 18 +
        Math.min(a.coOccurrences, 8) * 5 +
        Math.max(0, a.severityDelta) * 10 +
        (a.triggerIds.length > 1 ? 6 : 0);
      const scoreB =
        b.conditionalRate * 0.5 +
        b.lift * 18 +
        Math.min(b.coOccurrences, 8) * 5 +
        Math.max(0, b.severityDelta) * 10 +
        (b.triggerIds.length > 1 ? 6 : 0);
      return scoreB - scoreA;
    })
    .slice(0, 20);
}

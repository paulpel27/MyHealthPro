import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Clock } from 'lucide-react';
import type { MeasurementParameter, MeasurementRecord } from '../types/health';
import { formatMeasurementValue } from '../data/parameters';
import { useI18n } from '../i18n/I18nContext';

interface ParameterTrendChartProps {
  parameter: MeasurementParameter;
  records: MeasurementRecord[];
  unit: string;
  onSelectRecord?: (rec: MeasurementRecord) => void;
}

function formatTickNumber(n: number): string {
  if (Math.abs(n) >= 100) return String(Math.round(n));
  if (Math.abs(n) >= 10) return Number(n.toFixed(1)).toString();
  return Number(n.toFixed(2)).toString();
}

function formatAxisDate(ts: number, spanDays: number, locale: string): string {
  const d = new Date(ts);
  if (spanDays <= 1.5) {
    return d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
}

export const ParameterTrendChart: React.FC<ParameterTrendChartProps> = ({
  parameter,
  records,
  unit,
  onSelectRecord,
}) => {
  const { t, locale, parameterInfo } = useI18n();
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useEffect(() => {
    setHoveredId(null);
  }, [parameter.id, unit]);

  const sorted = useMemo(
    () => [...records].sort((a, b) => a.timestamp - b.timestamp),
    [records]
  );

  const activeRecord = useMemo(() => {
    if (sorted.length === 0) return null;
    if (hoveredId) {
      return sorted.find((r) => r.id === hoveredId) ?? sorted[sorted.length - 1];
    }
    return sorted[sorted.length - 1];
  }, [sorted, hoveredId]);

  const isBP = parameter.valueType === 'blood_pressure';

  const chartData = useMemo(() => {
    if (sorted.length === 0) return null;

    const allValues: number[] = [];
    for (const r of sorted) {
      allValues.push(r.value);
      if (isBP && typeof r.secondaryValue === 'number') {
        allValues.push(r.secondaryValue);
      }
    }

    const showRefBand =
      unit === parameter.defaultUnit &&
      typeof parameter.normalMin === 'number' &&
      typeof parameter.normalMax === 'number';

    if (showRefBand && !isBP) {
      allValues.push(parameter.normalMin!, parameter.normalMax!);
    }

    let minVal = Math.min(...allValues);
    let maxVal = Math.max(...allValues);
    if (minVal === maxVal) {
      const pad = Math.max(Math.abs(minVal) * 0.1, 1);
      minVal -= pad;
      maxVal += pad;
    } else {
      const pad = (maxVal - minVal) * 0.12;
      minVal = Math.max(0, minVal - pad);
      maxVal += pad;
    }

    const width = 640;
    const height = 250;
    const padLeft = 48;
    const padRight = 22;
    const padTop = 20;
    const padBottom = 34;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const minTs = sorted[0].timestamp;
    const maxTs = sorted[sorted.length - 1].timestamp;
    const tsSpan = Math.max(1, maxTs - minTs);
    const spanDays = tsSpan / (1000 * 60 * 60 * 24);

    const getX = (ts: number, idx: number) => {
      if (sorted.length === 1) return padLeft + plotW / 2;
      if (maxTs === minTs) return padLeft + (idx / (sorted.length - 1)) * plotW;
      return padLeft + ((ts - minTs) / tsSpan) * plotW;
    };

    const getY = (val: number) => {
      const ratio = (val - minVal) / (maxVal - minVal);
      return padTop + plotH - ratio * plotH;
    };

    const points = sorted.map((rec, idx) => ({
      rec,
      x: getX(rec.timestamp, idx),
      y1: getY(rec.value),
      y2: isBP && typeof rec.secondaryValue === 'number' ? getY(rec.secondaryValue) : null,
    }));

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((frac) => {
      const val = minVal + frac * (maxVal - minVal);
      return { val, y: getY(val), label: formatTickNumber(val) };
    });

    const xTickIndices =
      sorted.length <= 5
        ? sorted.map((_, i) => i)
        : Array.from(
            new Set([
              0,
              Math.round((sorted.length - 1) * 0.25),
              Math.round((sorted.length - 1) * 0.5),
              Math.round((sorted.length - 1) * 0.75),
              sorted.length - 1,
            ])
          );

    const xTicks = xTickIndices.map((idx) => ({
      x: points[idx].x,
      label: formatAxisDate(points[idx].rec.timestamp, spanDays, locale),
    }));

    const linePath1 = points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y1.toFixed(1)}`)
      .join(' ');

    const areaPath1 =
      !isBP && points.length > 1
        ? `${linePath1} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
        : '';

    const bpSecondaryPoints = points.filter((p) => p.y2 !== null);
    const linePath2 = bpSecondaryPoints
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${(p.y2 as number).toFixed(1)}`)
      .join(' ');

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      plotW,
      plotH,
      points,
      yTicks,
      xTicks,
      linePath1,
      areaPath1,
      linePath2,
      showRefBand,
      refYTop: showRefBand ? getY(parameter.normalMax!) : 0,
      refYBottom: showRefBand ? getY(parameter.normalMin!) : 0,
    };
  }, [sorted, isBP, parameter, unit, locale]);

  if (!chartData || sorted.length === 0) {
    return (
      <div className="neu-inset rounded-2xl p-8 text-center text-sm text-[var(--neu-ink-muted)]">
        {t('vitals.chartEmpty', { label: parameter.label, unit })}
      </div>
    );
  }

  const gradId = `mhp-area-${parameter.id.replace(/[^a-z0-9]/gi, '')}`;

  return (
    <div className="space-y-3">
      {/* Active / Selected Reading Readout */}
      {activeRecord && (
        <div className="neu-inset rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-num font-bold text-sm text-[#0D7377] dark:text-teal-300">
              {formatMeasurementValue(activeRecord)}
            </span>
            <span aria-hidden="true" className="text-[var(--neu-ink-muted)]">·</span>
            <span className="font-mono-num text-[var(--neu-ink)] inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[var(--neu-ink-muted)]" />
              {activeRecord.dateKey}
            </span>
            <span className="font-mono-num text-[var(--neu-ink)] inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[var(--neu-ink-muted)]" />
              {new Date(activeRecord.timestamp).toLocaleTimeString(locale, {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
            {activeRecord.notes && (
              <>
                <span aria-hidden="true" className="text-[var(--neu-ink-muted)]">·</span>
                <span className="text-[var(--neu-ink-muted)] italic truncate max-w-[220px]">
                  {activeRecord.notes}
                </span>
              </>
            )}
          </div>
          {onSelectRecord && (
            <button
              type="button"
              onClick={() => onSelectRecord(activeRecord)}
              className="text-xs font-semibold text-[#0D7377] dark:text-teal-300 hover:underline cursor-pointer"
            >
              {t('vitals.chartEditReading')}
            </button>
          )}
        </div>
      )}

      {/* Responsive SVG Time-Series Chart */}
      <div className="neu-inset rounded-2xl p-3 sm:p-4 overflow-x-auto">
        <svg
          viewBox={`0 0 ${chartData.width} ${chartData.height}`}
          role="img"
          aria-label={`${parameter.label} (${unit})`}
          className="w-full h-auto min-w-[320px] select-none"
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0D7377" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#0D7377" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Optional Normal Reference Range Band (single-value only) */}
          {chartData.showRefBand && !isBP && (
            <rect
              x={chartData.padLeft}
              y={chartData.refYTop}
              width={chartData.plotW}
              height={Math.max(2, chartData.refYBottom - chartData.refYTop)}
              fill="#0D7377"
              fillOpacity="0.08"
            />
          )}

          {/* Horizontal Grid Lines & Y Labels */}
          {chartData.yTicks.map((tick, idx) => (
            <g key={idx}>
              <line
                x1={chartData.padLeft}
                y1={tick.y}
                x2={chartData.width - chartData.padRight}
                y2={tick.y}
                stroke="currentColor"
                strokeOpacity="0.12"
                strokeDasharray="3 4"
              />
              <text
                x={chartData.padLeft - 8}
                y={tick.y + 3.5}
                textAnchor="end"
                fontSize="10"
                fill="currentColor"
                fillOpacity="0.65"
                className="font-mono-num"
              >
                {tick.label}
              </text>
            </g>
          ))}

          {/* X-Axis Labels */}
          {chartData.xTicks.map((tick, idx) => (
            <text
              key={idx}
              x={tick.x}
              y={chartData.height - 10}
              textAnchor="middle"
              fontSize="10"
              fill="currentColor"
              fillOpacity="0.65"
              className="font-mono-num"
            >
              {tick.label}
            </text>
          ))}

          {/* Area Fill for Single Value */}
          {chartData.areaPath1 && <path d={chartData.areaPath1} fill={`url(#${gradId})`} />}

          {/* Blood Pressure Vertical High-Low Stems */}
          {isBP &&
            chartData.points.map((pt) =>
              pt.y2 !== null ? (
                <line
                  key={`stem-${pt.rec.id}`}
                  x1={pt.x}
                  y1={pt.y1}
                  x2={pt.x}
                  y2={pt.y2}
                  stroke="#64748B"
                  strokeOpacity="0.4"
                  strokeWidth="2"
                />
              ) : null
            )}

          {/* Primary Line (Teal for single metric, Coral-Crimson for BP Systolic High) */}
          {chartData.points.length > 1 && (
            <path
              d={chartData.linePath1}
              fill="none"
              stroke={isBP ? '#BE123C' : '#0D7377'}
              strokeWidth="2.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Secondary Line (Teal for BP Diastolic Low) */}
          {isBP && chartData.linePath2 && (
            <path
              d={chartData.linePath2}
              fill="none"
              stroke="#0D7377"
              strokeWidth="2.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Interactive Data Points */}
          {chartData.points.map((pt) => {
            const isSelected = activeRecord?.id === pt.rec.id;
            return (
              <g
                key={pt.rec.id}
                onMouseEnter={() => setHoveredId(pt.rec.id)}
                onClick={() => setHoveredId(pt.rec.id)}
                className="cursor-pointer"
              >
                {/* Invisible generous hit target */}
                <circle cx={pt.x} cy={pt.y1} r="14" fill="transparent" />
                <circle
                  cx={pt.x}
                  cy={pt.y1}
                  r={isSelected ? 6 : 4.2}
                  fill={isBP ? '#BE123C' : '#0D7377'}
                  stroke="var(--neu-bg)"
                  strokeWidth="2"
                />
                {pt.y2 !== null && (
                  <>
                    <circle cx={pt.x} cy={pt.y2} r="14" fill="transparent" />
                    <circle
                      cx={pt.x}
                      cy={pt.y2}
                      r={isSelected ? 6 : 4.2}
                      fill="#0D7377"
                      stroke="var(--neu-bg)"
                      strokeWidth="2"
                    />
                  </>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--neu-ink-muted)]">
        <div className="flex flex-wrap items-center gap-4">
          {isBP ? (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#BE123C]" />
                <span>{parameter.primaryLabel ?? parameterInfo('blood_pressure').primaryLabel}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#0D7377]" />
                <span>{parameter.secondaryLabel ?? parameterInfo('blood_pressure').secondaryLabel}</span>
              </span>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0D7377]" />
              <span>{parameter.label} ({unit})</span>
            </span>
          )}
          {chartData.showRefBand && !isBP && (
            <span>
              {t('vitals.chartShadedRef', {
                min: parameter.normalMin!,
                max: parameter.normalMax!,
                unit: parameter.defaultUnit,
              })}
            </span>
          )}
        </div>
        <span className="font-mono-num">
          {t('vitals.chartPlotted', {
            count: sorted.length,
            unit: sorted.length === 1 ? t('common.reading') : t('common.readings'),
          })}
        </span>
      </div>
    </div>
  );
};

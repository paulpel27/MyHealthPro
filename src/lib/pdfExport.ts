import { jsPDF } from 'jspdf';
import type {
  AdvisorReport,
  CareVisitRecord,
  CatalogItem,
  CatalogItemOverride,
  CheckInEntry,
  CorrelationInsight,
  DiagnosisRecord,
  ExerciseRecord,
  ExerciseTypeItem,
  LanguageCode,
  MeasurementParameter,
  MeasurementRecord,
  MedicationRecord,
  PersonProfile,
  ReliefEffectivenessStat,
  SymptomSummaryStat,
  VaccinationRecord,
  VaccineCatalogItem,
} from '../types/health';
import { getTodayKey } from '../data/catalog';
import { formatMeasurementValue } from '../data/parameters';
import { formatDurationParts } from '../data/careAndExercise';
import {
  formatDateTimeLocalized,
  formatTimeLocalized,
  getDiagnosisStatusLabel,
  getGenderLabel,
  getLanguageOption,
  getLocalizedPersonName,
  getParameterInfo,
  getReliefLabel,
  getReliefOutcomeLabel,
  getSpecialtyLabel,
  getSymptomLabel,
  getTriggerLabel,
  translate,
} from '../i18n';

function computeAgeLabel(birthdate: string, lang: LanguageCode): string | null {
  if (!birthdate) return null;
  const [y, m, d] = birthdate.split('-').map(Number);
  if (!y || !m || !d) return null;
  const today = new Date();
  let age = today.getFullYear() - y;
  const monthDiff = today.getMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < d)) age -= 1;
  return age >= 0 && age < 140 ? `${age} ${translate(lang, 'common.yrs')}` : null;
}

type RGB = [number, number, number];

interface PdfBackend {
  pageWidth: number;
  pageHeight: number;
  margin: number;
  maxWidth: number;
  isRtl: boolean;
  addPage(): void;
  setFillColor(rgb: RGB): void;
  setDrawColor(rgb: RGB): void;
  setTextColor(rgb: RGB): void;
  setFont(weight: 'normal' | 'bold', sizePt: number): void;
  fillRoundedRect(x: number, y: number, w: number, h: number, r: number): void;
  drawLine(x1: number, y1: number, x2: number, y2: number): void;
  splitText(text: string, width: number): string[];
  drawText(lines: string | string[], xOffsetFromStart: number, yBaseline: number, lineHeightPt?: number): void;
  drawTableCells(
    cells: Array<{ text: string; offsetFromStart: number; maxW: number }>,
    yBaseline: number
  ): void;
  finalizeAndSave(
    filename: string,
    drawFooter: (pageNum: number, totalPages: number) => void
  ): void;
}

function createVectorBackend(): PdfBackend {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;

  return {
    pageWidth,
    pageHeight,
    margin,
    maxWidth,
    isRtl: false,
    addPage() {
      doc.addPage();
    },
    setFillColor([r, g, b]) {
      doc.setFillColor(r, g, b);
    },
    setDrawColor([r, g, b]) {
      doc.setDrawColor(r, g, b);
    },
    setTextColor([r, g, b]) {
      doc.setTextColor(r, g, b);
    },
    setFont(weight, sizePt) {
      doc.setFont('helvetica', weight);
      doc.setFontSize(sizePt);
    },
    fillRoundedRect(x, y, w, h, r) {
      doc.roundedRect(x, y, w, h, r, r, 'F');
    },
    drawLine(x1, y1, x2, y2) {
      doc.line(x1, y1, x2, y2);
    },
    splitText(text, width) {
      return doc.splitTextToSize(text, width) as string[];
    },
    drawText(lines, xOffsetFromStart, yBaseline, lineHeightPt) {
      const arr = Array.isArray(lines) ? lines : [lines];
      const lh = lineHeightPt ?? doc.getFontSize() * 1.3;
      arr.forEach((line, idx) => {
        doc.text(line, margin + xOffsetFromStart, yBaseline + idx * lh);
      });
    },
    drawTableCells(cells, yBaseline) {
      for (const cell of cells) {
        let text = cell.text;
        if (doc.getTextWidth(text) > cell.maxW) {
          let out = '';
          for (const ch of Array.from(text)) {
            if (doc.getTextWidth(out + ch + '...') > cell.maxW) break;
            out += ch;
          }
          text = out + '...';
        }
        doc.text(text, margin + cell.offsetFromStart, yBaseline);
      }
    },
    finalizeAndSave(filename, drawFooter) {
      const total = doc.getNumberOfPages();
      for (let p = 1; p <= total; p++) {
        doc.setPage(p);
        drawFooter(p, total);
      }
      doc.save(filename);
    },
  };
}

function createUnicodeCanvasBackend(isRtl: boolean): PdfBackend {
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  const scale = 2; // 2x DPI (~144 DPI) for crisp print & screen clarity

  const pages: Array<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }> = [];
  let fillColor = 'rgb(255,255,255)';
  let drawColor = 'rgb(203,213,225)';
  let textColor = 'rgb(15,23,42)';
  let fontWeight: 'normal' | 'bold' = 'normal';
  let fontSize = 10;

  const fontStack =
    '"Noto Sans", "Noto Sans Arabic", "Noto Sans CJK SC", "Noto Sans JP", "Noto Sans KR", "PingFang SC", "Hiragino Sans", "Malgun Gothic", "Segoe UI", system-ui, -apple-system, sans-serif';

  const applyFont = (ctx: CanvasRenderingContext2D) => {
    ctx.font = `${fontWeight} ${fontSize}px ${fontStack}`;
    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.textAlign = isRtl ? 'right' : 'left';
    ctx.textBaseline = 'alphabetic';
  };

  const makePage = () => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(pageWidth * scale);
    canvas.height = Math.round(pageHeight * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.scale(scale, scale);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pageWidth, pageHeight);
    applyFont(ctx);
    pages.push({ canvas, ctx });
  };

  makePage();

  const currentCtx = () => pages[pages.length - 1].ctx;

  const wrapParagraph = (ctx: CanvasRenderingContext2D, para: string, width: number): string[] => {
    if (!para) return [''];
    if (ctx.measureText(para).width <= width) return [para];

    // Check if paragraph contains spaces; if mostly CJK without spaces, wrap by character
    const hasSpaces = /\s/.test(para);
    const lines: string[] = [];

    if (hasSpaces) {
      const words = para.split(/(\s+)/);
      let current = '';
      for (const token of words) {
        const test = current + token;
        if (ctx.measureText(test).width <= width) {
          current = test;
        } else {
          if (current.trim()) lines.push(current.trimEnd());
          if (ctx.measureText(token).width > width) {
            // Break overly long token (e.g. long CJK run or URL)
            let chunk = '';
            for (const ch of Array.from(token.trimStart())) {
              if (ctx.measureText(chunk + ch).width <= width) {
                chunk += ch;
              } else {
                if (chunk) lines.push(chunk);
                chunk = ch;
              }
            }
            current = chunk;
          } else {
            current = token.trimStart();
          }
        }
      }
      if (current.trim()) lines.push(current.trimEnd());
    } else {
      let current = '';
      for (const ch of Array.from(para)) {
        if (ctx.measureText(current + ch).width <= width) {
          current += ch;
        } else {
          if (current) lines.push(current);
          current = ch;
        }
      }
      if (current) lines.push(current);
    }

    return lines.length > 0 ? lines : [''];
  };

  const truncateToWidth = (ctx: CanvasRenderingContext2D, text: string, width: number): string => {
    if (ctx.measureText(text).width <= width) return text;
    let out = '';
    for (const ch of Array.from(text)) {
      if (ctx.measureText(out + ch + '…').width > width) break;
      out += ch;
    }
    return out + '…';
  };

  const startX = (offsetFromStart: number) =>
    isRtl ? pageWidth - margin - offsetFromStart : margin + offsetFromStart;

  return {
    pageWidth,
    pageHeight,
    margin,
    maxWidth,
    isRtl,
    addPage() {
      makePage();
    },
    setFillColor([r, g, b]) {
      fillColor = `rgb(${r},${g},${b})`;
    },
    setDrawColor([r, g, b]) {
      drawColor = `rgb(${r},${g},${b})`;
    },
    setTextColor([r, g, b]) {
      textColor = `rgb(${r},${g},${b})`;
    },
    setFont(weight, sizePt) {
      fontWeight = weight;
      fontSize = sizePt;
      applyFont(currentCtx());
    },
    fillRoundedRect(x, y, w, h, r) {
      const ctx = currentCtx();
      ctx.save();
      ctx.fillStyle = fillColor;
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    },
    drawLine(x1, y1, x2, y2) {
      const ctx = currentCtx();
      ctx.save();
      ctx.strokeStyle = drawColor;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    },
    splitText(text, width) {
      const ctx = currentCtx();
      applyFont(ctx);
      const paragraphs = text.split('\n');
      const allLines: string[] = [];
      for (const p of paragraphs) {
        allLines.push(...wrapParagraph(ctx, p, width));
      }
      return allLines;
    },
    drawText(lines, xOffsetFromStart, yBaseline, lineHeightPt) {
      const ctx = currentCtx();
      applyFont(ctx);
      ctx.fillStyle = textColor;
      const arr = Array.isArray(lines) ? lines : [lines];
      const lh = lineHeightPt ?? fontSize * 1.32;
      const x = startX(xOffsetFromStart);
      arr.forEach((line, idx) => {
        ctx.fillText(line, x, yBaseline + idx * lh);
      });
    },
    drawTableCells(cells, yBaseline) {
      const ctx = currentCtx();
      applyFont(ctx);
      ctx.fillStyle = textColor;
      for (const cell of cells) {
        const fitted = truncateToWidth(ctx, cell.text, cell.maxW);
        ctx.fillText(fitted, startX(cell.offsetFromStart), yBaseline);
      }
    },
    finalizeAndSave(filename, drawFooter) {
      const total = pages.length;
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const activeSnapshot = [...pages];

      for (let i = 0; i < total; i++) {
        // Point currentCtx() to page i temporarily for footer drawing
        pages.length = 0;
        pages.push(activeSnapshot[i]);
        drawFooter(i + 1, total);

        if (i > 0) doc.addPage();
        const dataUrl = activeSnapshot[i].canvas.toDataURL('image/png');
        doc.addImage(dataUrl, 'PNG', 0, 0, pageWidth, pageHeight, undefined, 'FAST');
      }

      doc.save(filename);
    },
  };
}

function hasNonWinAnsiChars(strings: Array<string | undefined | null>): boolean {
  for (const s of strings) {
    if (!s) continue;
    for (let i = 0; i < s.length; i++) {
      const code = s.charCodeAt(i);
      // Allow standard ASCII, Latin-1 Supplement (0xA0-0xFF), and common punctuation (en-dash, em-dash, quotes, bullet, multiplication sign)
      if (
        code > 0xff &&
        code !== 0x2013 &&
        code !== 0x2014 &&
        code !== 0x2018 &&
        code !== 0x2019 &&
        code !== 0x201c &&
        code !== 0x201d &&
        code !== 0x2022 &&
        code !== 0x2026
      ) {
        return true;
      }
    }
  }
  return false;
}

export function exportGPVisitPDF(params: {
  person?: PersonProfile | null;
  entries: CheckInEntry[];
  measurements?: MeasurementRecord[];
  parameters?: MeasurementParameter[];
  diagnoses?: DiagnosisRecord[];
  medications?: MedicationRecord[];
  vaccinations?: VaccinationRecord[];
  vaccines?: VaccineCatalogItem[];
  careVisits?: CareVisitRecord[];
  exercises?: ExerciseRecord[];
  exerciseTypes?: ExerciseTypeItem[];
  summaries: SymptomSummaryStat[];
  correlations: CorrelationInsight[];
  reliefStats?: ReliefEffectivenessStat[];
  dayOfWeekStats?: Array<{ dayName: string; shortName?: string; loggedDays: number; symptomRate: number; avgPeakSeverity: number }>;
  latestReport?: AdvisorReport | null;
  triggerCatalog: CatalogItem[];
  language?: LanguageCode;
  overrides?: Record<string, CatalogItemOverride>;
}): void {
  const {
    person,
    entries,
    measurements = [],
    parameters = [],
    diagnoses = [],
    medications = [],
    vaccinations = [],
    vaccines = [],
    careVisits = [],
    exercises = [],
    exerciseTypes = [],
    summaries,
    correlations,
    reliefStats = [],
    dayOfWeekStats = [],
    latestReport,
    triggerCatalog,
    language = 'en',
    overrides,
  } = params;

  const langMeta = getLanguageOption(language);
  const t = (key: string, vars?: Record<string, string | number>) => translate(language, key, vars);
  const paramMap = new Map(parameters.map((p) => [p.id, p]));
  const vaccineMap = new Map(vaccines.map((v) => [v.id, v.name]));
  const exerciseTypeMap = new Map(exerciseTypes.map((et) => [et.id, et.name]));

  const personDisplayName = person ? getLocalizedPersonName(language, person.name, person.id) : '';
  const needsUnicodeCanvas =
    typeof document !== 'undefined' &&
    (Boolean(langMeta.pdfUnicodeCanvas) ||
      hasNonWinAnsiChars([
        personDisplayName,
        person?.notes,
        latestReport?.summary,
        ...(latestReport?.possibleCauses ?? []).map((c) => `${c.name} ${c.explanation}`),
        ...(latestReport?.redFlags ?? []),
        ...(latestReport?.gpQuestions ?? []),
        ...(latestReport?.lifestyleNotes ?? []),
        ...(latestReport?.followUps ?? []).map((f) => `${f.question} ${f.answer}`),
        ...summaries.map((s) => getSymptomLabel(language, s.symptomId, s.label, overrides)),
        ...correlations.map((c) => c.summaryText),
        ...reliefStats.map((r) => r.summaryText),
        ...measurements.map((m) => `${m.parameterLabel} ${m.unit} ${m.notes}`),
        ...parameters.map((p) => `${p.label} ${p.description ?? ''} ${p.normalRangeText ?? ''}`),
        ...diagnoses.map((d) => `${d.condition} ${d.clinicianName} ${d.notes}`),
        ...medications.map((m) => `${m.medicine} ${m.dosage} ${m.dailyDoses ?? ''} ${m.notes}`),
        ...vaccinations.map((v) => `${vaccineMap.get(v.vaccineId) ?? v.vaccineName} ${v.doseNumber ?? ''} ${v.batchNumber ?? ''} ${v.location ?? ''} ${v.notes}`),
        ...careVisits.map((c) => `${c.treatmentType} ${c.description} ${c.providerName ?? ''} ${c.notes}`),
        ...exercises.map((ex) => `${exerciseTypeMap.get(ex.exerciseTypeId) ?? ex.exerciseTypeName} ${ex.notes}`),
        ...entries.map((e) => e.notes),
      ]));

  const pdf: PdfBackend = needsUnicodeCanvas
    ? createUnicodeCanvasBackend(langMeta.dir === 'rtl')
    : createVectorBackend();

  const { pageWidth, pageHeight, margin, maxWidth } = pdf;
  let y = 52;
  let sectionNum = 1;

  const triggerMap = new Map(
    triggerCatalog.map((tr) => [tr.id, getTriggerLabel(language, tr.id, tr.label, overrides)])
  );

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - 64) {
      pdf.addPage();
      y = 52;
    }
  };

  const confidenceLabel = (conf: 'Strong' | 'Moderate' | 'Emerging'): string => {
    if (conf === 'Strong') return t('patterns.confStrong');
    if (conf === 'Moderate') return t('patterns.confModerate');
    return t('patterns.confEmerging');
  };

  const matchStrengthLabel = (strength: 'High' | 'Moderate' | 'Low'): string => {
    if (strength === 'High') return t('advisor.matchHigh');
    if (strength === 'Moderate') return t('advisor.matchModerate');
    return t('advisor.matchLow');
  };

  // Header Banner
  const ageStr = person?.birthdate ? computeAgeLabel(person.birthdate, language) : null;
  const personParts = [
    personDisplayName ? t('pdf.personLabel', { name: personDisplayName }) : null,
    person?.birthdate
      ? `${t('person.dobShort')}: ${person.birthdate}${ageStr ? ` (${ageStr})` : ''}`
      : null,
    person?.gender ? t('pdf.genderLabel', { gender: getGenderLabel(language, person.gender) }) : null,
  ].filter(Boolean) as string[];
  const hasPersonMeta = personParts.length > 0;

  pdf.setFillColor([13, 115, 119]);
  pdf.fillRoundedRect(margin, y - 18, maxWidth, hasPersonMeta ? 92 : 76, 6);
  pdf.setTextColor([255, 255, 255]);
  pdf.setFont('bold', 16);
  pdf.drawText(t('pdf.title'), 16, y + 6);

  pdf.setFont('normal', 9.2);
  const sortedDates = [...entries].map((e) => e.dateKey).sort();
  const dateRange =
    sortedDates.length > 0
      ? `${sortedDates[0]} ${t('pdf.to')} ${sortedDates[sortedDates.length - 1]}`
      : t('pdf.noCheckins');

  let generatedDateStr = new Date().toLocaleDateString();
  try {
    generatedDateStr = new Date().toLocaleDateString(langMeta.locale);
  } catch {
    // fallback
  }

  pdf.drawText(
    t('pdf.generatedOn', { date: generatedDateStr, range: dateRange }),
    16,
    y + 24
  );
  pdf.setFont('normal', 8.8);
  pdf.drawText(
    t('pdf.recordsIncluded', {
      diagnoses: diagnoses.length,
      medications: medications.length,
      measurements: measurements.length,
      entries: entries.length,
    }),
    16,
    y + 40
  );
  if (hasPersonMeta) {
    pdf.setFont('bold', 9.2);
    pdf.drawText(personParts.join('  ·  '), 16, y + 58);
  }
  y += hasPersonMeta ? 94 : 78;

  if (person?.notes?.trim()) {
    pdf.setFont('normal', 8.8);
    const noteLines = pdf.splitText(
      t('pdf.profileNotes', { notes: person.notes.trim() }),
      maxWidth - 20
    );
    pdf.setFillColor([240, 253, 250]);
    pdf.fillRoundedRect(margin, y, maxWidth, noteLines.length * 12 + 16, 4);
    pdf.setTextColor([15, 23, 42]);
    pdf.drawText(noteLines, 10, y + 14, 12);
    y += noteLines.length * 12 + 24;
  }

  // Notice block
  pdf.setFont('normal', 8.4);
  const disclaimerLines = pdf.splitText(t('pdf.notice'), maxWidth - 20);
  const noticeHeight = Math.max(36, disclaimerLines.length * 11.5 + 16);
  pdf.setFillColor([241, 245, 249]);
  pdf.fillRoundedRect(margin, y, maxWidth, noticeHeight, 4);
  pdf.setTextColor([51, 65, 85]);
  pdf.drawText(disclaimerLines, 10, y + 14, 11.5);
  y += noticeHeight + 16;

  // Section: Official Medical Diagnoses (GP & Specialists)
  if (diagnoses.length > 0) {
    ensureSpace(64);
    pdf.setTextColor([15, 23, 42]);
    pdf.setFont('bold', 12.5);
    pdf.drawText(`${sectionNum++}. ${t('pdf.secDiagnoses')}`, 0, y);
    y += 18;

    for (const d of diagnoses.slice(0, 20)) {
      const byLabel =
        d.clinicianType === 'Specialist'
          ? `${t('diag.specialistShort')} — ${getSpecialtyLabel(language, d.specialty || 'Specialist')}`
          : t('diag.gpLabel');
      const statusText = getDiagnosisStatusLabel(language, d.status);
      const headerLine = `${d.diagnosedDate}  ·  ${d.condition}  [${statusText}]`;
      const metaParts = [
        byLabel,
        d.clinicianName || null,
        d.icdCode ? t('diag.codePrefix', { code: d.icdCode }) : null,
      ].filter(Boolean);
      const bodyParts = [metaParts.join(' · ')];
      if (d.notes) bodyParts.push(`${t('common.notes')}: ${d.notes}`);

      pdf.setFont('bold', 9.5);
      const headerLines = pdf.splitText(headerLine, maxWidth);
      pdf.setFont('normal', 8.8);
      const bodyLines = pdf.splitText(bodyParts.join('\n'), maxWidth - 12);
      ensureSpace(headerLines.length * 12.5 + bodyLines.length * 11.5 + 12);

      pdf.setFont('bold', 9.5);
      pdf.setTextColor([13, 115, 119]);
      pdf.drawText(headerLines, 0, y, 12.5);
      y += headerLines.length * 12.5 + 1;

      pdf.setFont('normal', 8.8);
      pdf.setTextColor([51, 65, 85]);
      pdf.drawText(bodyLines, 8, y, 11.5);
      y += bodyLines.length * 11.5 + 8;
    }
    y += 8;
  }

  // Section: Registered Medicine Usage (Active & Past)
  if (medications.length > 0) {
    const todayKey = getTodayKey();
    const arrowGlyph = needsUnicodeCanvas ? '→' : '->';
    ensureSpace(64);
    pdf.setTextColor([15, 23, 42]);
    pdf.setFont('bold', 12.5);
    pdf.drawText(`${sectionNum++}. ${t('pdf.secMedications')}`, 0, y);
    y += 18;

    for (const m of medications.slice(0, 24)) {
      const isOngoing = !m.endDate || m.endDate >= todayKey;
      const statusText = isOngoing
        ? m.endDate
          ? t('meds.statusScheduled')
          : t('meds.statusOngoing')
        : t('common.completed');
      const doseStr = [m.dosage?.trim(), m.dailyDoses?.trim()].filter(Boolean).join(' · ');
      const headerLine = doseStr
        ? `${m.medicine}  ·  ${doseStr}  [${statusText}]`
        : `${m.medicine}  [${statusText}]`;
      const periodLine = `${t('meds.startPrefix', { date: m.startDate })}  ${arrowGlyph}  ${t('meds.endPrefix', { date: m.endDate || t('common.ongoing') })}`;
      const bodyText = m.notes ? `${periodLine}\n${t('common.notes')}: ${m.notes}` : periodLine;

      pdf.setFont('bold', 9.5);
      const headerLines = pdf.splitText(headerLine, maxWidth);
      pdf.setFont('normal', 8.8);
      const bodyLines = pdf.splitText(bodyText, maxWidth - 12);
      ensureSpace(headerLines.length * 12.5 + bodyLines.length * 11.5 + 12);

      pdf.setFont('bold', 9.5);
      pdf.setTextColor([13, 115, 119]);
      pdf.drawText(headerLines, 0, y, 12.5);
      y += headerLines.length * 12.5 + 1;

      pdf.setFont('normal', 8.8);
      pdf.setTextColor([51, 65, 85]);
      pdf.drawText(bodyLines, 8, y, 11.5);
      y += bodyLines.length * 11.5 + 8;
    }
    y += 8;
  }

  // Section: Registered Vaccinations
  if (vaccinations.length > 0) {
    ensureSpace(64);
    pdf.setTextColor([15, 23, 42]);
    pdf.setFont('bold', 12.5);
    pdf.drawText(`${sectionNum++}. ${t('pdf.secVaccinations')}`, 0, y);
    y += 18;

    for (const v of vaccinations.slice(0, 30)) {
      const vName = vaccineMap.get(v.vaccineId) ?? v.vaccineName;
      const headerLine = `${v.dateKey} ${v.time}  ·  ${vName}${v.doseNumber ? `  [${v.doseNumber}]` : ''}`;
      const metaParts = [
        v.batchNumber ? `${t('vac.batchShort')}: ${v.batchNumber}` : null,
        v.location || null,
        v.nextDueDate ? t('vac.nextDuePrefix', { date: v.nextDueDate }) : null,
      ].filter(Boolean);
      const bodyParts: string[] = [];
      if (metaParts.length > 0) bodyParts.push(metaParts.join(' · '));
      if (v.notes) bodyParts.push(`${t('common.notes')}: ${v.notes}`);

      pdf.setFont('bold', 9.5);
      const headerLines = pdf.splitText(headerLine, maxWidth);
      pdf.setFont('normal', 8.8);
      const bodyLines = bodyParts.length > 0 ? pdf.splitText(bodyParts.join('\n'), maxWidth - 12) : [];
      ensureSpace(headerLines.length * 12.5 + bodyLines.length * 11.5 + 12);

      pdf.setFont('bold', 9.5);
      pdf.setTextColor([13, 115, 119]);
      pdf.drawText(headerLines, 0, y, 12.5);
      y += headerLines.length * 12.5 + 1;

      if (bodyLines.length > 0) {
        pdf.setFont('normal', 8.8);
        pdf.setTextColor([51, 65, 85]);
        pdf.drawText(bodyLines, 8, y, 11.5);
        y += bodyLines.length * 11.5 + 7;
      } else {
        y += 6;
      }
    }
    y += 8;
  }

  // Section: Dental Care & Physiotherapy Treatments
  if (careVisits.length > 0) {
    ensureSpace(64);
    pdf.setTextColor([15, 23, 42]);
    pdf.setFont('bold', 12.5);
    pdf.drawText(`${sectionNum++}. ${t('pdf.secCareVisits')}`, 0, y);
    y += 18;

    for (const c of careVisits.slice(0, 24)) {
      const discLabel = c.discipline === 'dental' ? t('care.dental') : t('care.physio');
      const headerLine = `${c.dateKey} ${c.time}  ·  [${discLabel}]  ${c.treatmentType}`;
      const metaParts = [
        c.providerName || null,
        c.nextVisitDate ? t('care.nextVisitShort', { date: c.nextVisitDate }) : null,
      ].filter(Boolean);
      const bodyParts: string[] = [];
      if (metaParts.length > 0) bodyParts.push(metaParts.join(' · '));
      if (c.description) bodyParts.push(c.description);
      if (c.notes) bodyParts.push(`${t('common.notes')}: ${c.notes}`);

      pdf.setFont('bold', 9.5);
      const headerLines = pdf.splitText(headerLine, maxWidth);
      pdf.setFont('normal', 8.8);
      const bodyLines = bodyParts.length > 0 ? pdf.splitText(bodyParts.join('\n'), maxWidth - 12) : [];
      ensureSpace(headerLines.length * 12.5 + bodyLines.length * 11.5 + 12);

      pdf.setFont('bold', 9.5);
      pdf.setTextColor([13, 115, 119]);
      pdf.drawText(headerLines, 0, y, 12.5);
      y += headerLines.length * 12.5 + 1;

      if (bodyLines.length > 0) {
        pdf.setFont('normal', 8.8);
        pdf.setTextColor([51, 65, 85]);
        pdf.drawText(bodyLines, 8, y, 11.5);
        y += bodyLines.length * 11.5 + 7;
      } else {
        y += 6;
      }
    }
    y += 8;
  }

  // Section: Daily Exercise Summary & Log
  if (exercises.length > 0) {
    ensureSpace(72);
    pdf.setTextColor([15, 23, 42]);
    pdf.setFont('bold', 12.5);
    pdf.drawText(`${sectionNum++}. ${t('pdf.secExercise')}`, 0, y);
    y += 18;

    const hShort = t('ex.hourShort');
    const mShort = t('ex.minShort');
    const dailyTotals = new Map<string, number>();
    let totalMinutesAll = 0;
    for (const ex of exercises) {
      totalMinutesAll += ex.totalMinutes;
      dailyTotals.set(ex.dateKey, (dailyTotals.get(ex.dateKey) ?? 0) + ex.totalMinutes);
    }
    const activeDaysCount = dailyTotals.size;
    const avgMinutes = activeDaysCount > 0 ? Math.round(totalMinutesAll / activeDaysCount) : 0;

    pdf.setFont('normal', 9.0);
    pdf.setTextColor([30, 41, 59]);
    const summaryLine = `${t('ex.countsSessions', { count: exercises.length })}  ·  ${t('ex.countsDays', { count: activeDaysCount })}  ·  ${t('ex.countsTotal', { duration: formatDurationParts(totalMinutesAll, hShort, mShort) })} (${totalMinutesAll} min)  ·  ${t('ex.kpiAvgDay')}: ${formatDurationParts(avgMinutes, hShort, mShort)}`;
    const wrappedSummary = pdf.splitText(summaryLine, maxWidth);
    ensureSpace(wrappedSummary.length * 12 + 12);
    pdf.drawText(wrappedSummary, 0, y, 12);
    y += wrappedSummary.length * 12 + 8;

    for (const ex of exercises.slice(0, 24)) {
      const typeName = exerciseTypeMap.get(ex.exerciseTypeId) ?? ex.exerciseTypeName;
      const dur = formatDurationParts(ex.totalMinutes, hShort, mShort);
      const lineText = `• ${ex.dateKey} ${ex.time}  ·  ${typeName}: ${dur} (${ex.totalMinutes} min)${ex.notes ? ` — ${ex.notes}` : ''}`;
      pdf.setFont('normal', 8.6);
      const wrapped = pdf.splitText(lineText, maxWidth - 8);
      ensureSpace(wrapped.length * 11.5 + 4);
      pdf.setTextColor([51, 65, 85]);
      pdf.drawText(wrapped, 4, y, 11.5);
      y += wrapped.length * 11.5 + 4;
    }
    y += 8;
  }

  // Section: Symptom Frequency Summary
  ensureSpace(60);
  pdf.setTextColor([15, 23, 42]);
  pdf.setFont('bold', 12.5);
  pdf.drawText(`${sectionNum++}. ${t('pdf.secSymptoms')}`, 0, y);
  y += 18;

  if (summaries.length === 0) {
    pdf.setFont('normal', 9.5);
    pdf.setTextColor([100, 116, 139]);
    pdf.drawText(t('pdf.noSymptomsRecorded'), 0, y);
    y += 22;
  } else {
    pdf.setFont('bold', 8.8);
    pdf.setTextColor([71, 85, 105]);
    pdf.drawTableCells(
      [
        { text: t('pdf.colSymptom'), offsetFromStart: 0, maxW: 180 },
        { text: t('pdf.colDaysLogged'), offsetFromStart: 188, maxW: 76 },
        { text: t('pdf.colFrequency'), offsetFromStart: 268, maxW: 76 },
        { text: t('pdf.colAvgSeverity'), offsetFromStart: 348, maxW: 84 },
        { text: t('pdf.colLastSeen'), offsetFromStart: 436, maxW: 72 },
      ],
      y
    );
    y += 8;
    pdf.setDrawColor([203, 213, 225]);
    pdf.drawLine(margin, y, pageWidth - margin, y);
    y += 14;

    pdf.setFont('normal', 9.2);
    pdf.setTextColor([30, 41, 59]);
    for (const s of summaries.slice(0, 14)) {
      ensureSpace(18);
      const label = getSymptomLabel(language, s.symptomId, s.label, overrides);
      pdf.drawTableCells(
        [
          { text: label, offsetFromStart: 0, maxW: 180 },
          { text: String(s.count), offsetFromStart: 188, maxW: 76 },
          { text: `${s.frequencyPct}%`, offsetFromStart: 268, maxW: 76 },
          { text: `${s.avgSeverity}/5 (${t('pdf.maxShort')} ${s.maxSeverity})`, offsetFromStart: 348, maxW: 84 },
          { text: s.lastSeenDate, offsetFromStart: 436, maxW: 72 },
        ],
        y
      );
      y += 16;
    }
    y += 12;
  }

  // Section: Local Statistical Trigger Correlations
  ensureSpace(60);
  pdf.setTextColor([15, 23, 42]);
  pdf.setFont('bold', 12.5);
  pdf.drawText(`${sectionNum++}. ${t('pdf.secCorrelations')}`, 0, y);
  y += 18;

  if (correlations.length === 0) {
    pdf.setFont('normal', 9.5);
    pdf.setTextColor([100, 116, 139]);
    const emptyLines = pdf.splitText(t('pdf.noCorrelations'), maxWidth);
    pdf.drawText(emptyLines, 0, y, 13);
    y += emptyLines.length * 13 + 12;
  } else {
    for (const c of correlations.slice(0, 10)) {
      pdf.setFont('normal', 9.2);
      const lines = pdf.splitText(`• [${confidenceLabel(c.confidence)}] ${c.summaryText}`, maxWidth - 8);
      ensureSpace(lines.length * 13 + 6);
      pdf.setTextColor([30, 41, 59]);
      pdf.drawText(lines, 4, y, 13);
      y += lines.length * 13 + 6;
    }
    y += 10;
  }

  // Day-of-Week Flare-Up Pattern Summary
  const activeWeekdays = dayOfWeekStats.filter((d) => d.loggedDays > 0);
  if (activeWeekdays.length >= 3) {
    ensureSpace(50);
    pdf.setFont('bold', 9.8);
    pdf.setTextColor([15, 23, 42]);
    pdf.drawText(t('pdf.dowHeading'), 0, y);
    y += 14;
    pdf.setFont('normal', 8.8);
    pdf.setTextColor([51, 65, 85]);
    const dowSummary = activeWeekdays
      .map(
        (d) =>
          `${d.shortName || d.dayName.slice(0, 3)}: ${d.symptomRate}%${
            d.avgPeakSeverity > 0 ? ` (${t('pdf.sevShort')} ${d.avgPeakSeverity})` : ''
          }`
      )
      .join('  ·  ');
    const dowLines = pdf.splitText(dowSummary, maxWidth);
    pdf.drawText(dowLines, 4, y, 12);
    y += dowLines.length * 12 + 12;
  }

  // Section: Medication & Relief Effectiveness
  if (reliefStats.length > 0) {
    ensureSpace(60);
    pdf.setTextColor([15, 23, 42]);
    pdf.setFont('bold', 12.5);
    pdf.drawText(`${sectionNum++}. ${t('pdf.secReliefs')}`, 0, y);
    y += 18;

    for (const r of reliefStats.slice(0, 10)) {
      pdf.setFont('normal', 9.2);
      const lines = pdf.splitText(`• ${r.summaryText}`, maxWidth - 8);
      ensureSpace(lines.length * 12.5 + 6);
      pdf.setTextColor([30, 41, 59]);
      pdf.drawText(lines, 4, y, 12.5);
      y += lines.length * 12.5 + 6;
    }
    y += 10;
  }

  // Section: Vitals & Lab Measurements Summary
  if (measurements.length > 0) {
    ensureSpace(70);
    pdf.setTextColor([15, 23, 42]);
    pdf.setFont('bold', 12.5);
    pdf.drawText(`${sectionNum++}. ${t('pdf.secVitals')}`, 0, y);
    y += 18;

    const grouped = new Map<string, MeasurementRecord[]>();
    for (const m of [...measurements].sort((a, b) => b.timestamp - a.timestamp)) {
      const key = `${m.parameterId}__${m.unit}`;
      const arr = grouped.get(key) ?? [];
      arr.push(m);
      grouped.set(key, arr);
    }

    pdf.setFont('bold', 8.8);
    pdf.setTextColor([71, 85, 105]);
    pdf.drawTableCells(
      [
        { text: t('pdf.colParameter'), offsetFromStart: 0, maxW: 162 },
        { text: t('pdf.colLatestReading'), offsetFromStart: 168, maxW: 114 },
        { text: t('pdf.colRecorded'), offsetFromStart: 288, maxW: 110 },
        { text: t('pdf.colRange'), offsetFromStart: 404, maxW: 104 },
      ],
      y
    );
    y += 8;
    pdf.setDrawColor([203, 213, 225]);
    pdf.drawLine(margin, y, pageWidth - margin, y);
    y += 14;

    pdf.setFont('normal', 8.8);
    pdf.setTextColor([30, 41, 59]);

    for (const list of Array.from(grouped.values()).slice(0, 14)) {
      const latest = list[0];
      const paramDef = paramMap.get(latest.parameterId);
      const info = getParameterInfo(language, latest.parameterId, paramDef ?? { label: latest.parameterLabel });
      const minV = Math.min(...list.map((r) => r.value));
      const maxV = Math.max(...list.map((r) => r.value));
      const timeStr = formatTimeLocalized(latest.timestamp, language);
      const secValues = list
        .map((r) => r.secondaryValue)
        .filter((v): v is number => typeof v === 'number' && !Number.isNaN(v));
      const rangeStr =
        latest.valueType === 'blood_pressure' && secValues.length > 0
          ? `${minV}–${maxV} / ${Math.min(...secValues)}–${Math.max(...secValues)}`
          : `${minV}–${maxV} ${latest.unit}`;

      const detailParts: string[] = [];
      if (paramDef?.description) {
        detailParts.push(`${t('vitals.descHeading')}: ${paramDef.description}`);
      }
      if (info.normalRangeText) {
        detailParts.push(`${t('vitals.normalRefInline')} ${info.normalRangeText}`);
      }
      pdf.setFont('normal', 7.8);
      const detailLines = detailParts.length > 0 ? pdf.splitText(detailParts.join('  ·  '), maxWidth - 10) : [];

      ensureSpace(16 + (detailLines.length > 0 ? detailLines.length * 10 + 4 : 0));
      pdf.setFont('normal', 8.8);
      pdf.setTextColor([30, 41, 59]);
      pdf.drawTableCells(
        [
          { text: info.label.slice(0, 28), offsetFromStart: 0, maxW: 162 },
          { text: formatMeasurementValue(latest), offsetFromStart: 168, maxW: 114 },
          { text: `${latest.dateKey} ${timeStr}`, offsetFromStart: 288, maxW: 110 },
          { text: `${rangeStr} (${list.length})`, offsetFromStart: 404, maxW: 104 },
        ],
        y
      );
      y += 14;

      if (detailLines.length > 0) {
        pdf.setFont('normal', 7.8);
        pdf.setTextColor([100, 116, 139]);
        pdf.drawText(detailLines, 6, y, 10);
        y += detailLines.length * 10 + 4;
      } else {
        y += 2;
      }
    }

    const recentVitals = [...measurements]
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 15);
    if (recentVitals.length > 0) {
      y += 6;
      ensureSpace(28);
      pdf.setFont('bold', 9.3);
      pdf.setTextColor([15, 23, 42]);
      pdf.drawText(t('pdf.recentVitalsHeading'), 0, y);
      y += 14;
      pdf.setFont('normal', 8.4);
      pdf.setTextColor([51, 65, 85]);
      for (const m of recentVitals) {
        const paramDef = paramMap.get(m.parameterId);
        const info = getParameterInfo(language, m.parameterId, paramDef ?? { label: m.parameterLabel });
        const tStr = formatTimeLocalized(m.timestamp, language);
        const lineText = `• ${m.dateKey} ${tStr}  ·  ${info.label}: ${formatMeasurementValue(m)}${m.notes ? ` — ${m.notes}` : ''}`;
        const wrapped = pdf.splitText(lineText, maxWidth - 8);
        ensureSpace(wrapped.length * 11 + 4);
        pdf.drawText(wrapped, 4, y, 11);
        y += wrapped.length * 11 + 4;
      }
    }
    y += 10;
  }

  // Section: Optional AI Personal Advisory Summary
  if (latestReport) {
    ensureSpace(80);
    pdf.setTextColor([15, 23, 42]);
    pdf.setFont('bold', 12.5);
    pdf.drawText(`${sectionNum++}. ${t('pdf.secAi')}`, 0, y);
    y += 16;

    pdf.setFont('normal', 8.4);
    pdf.setTextColor([100, 116, 139]);
    pdf.drawText(
      t('pdf.aiGeneratedMeta', {
        date: formatDateTimeLocalized(latestReport.createdAt, language),
        provider: latestReport.provider,
        model: latestReport.model,
      }),
      0,
      y
    );
    y += 14;

    pdf.setFont('normal', 9.2);
    pdf.setTextColor([30, 41, 59]);
    const summaryLines = pdf.splitText(latestReport.summary, maxWidth);
    ensureSpace(summaryLines.length * 13 + 10);
    pdf.drawText(summaryLines, 0, y, 13);
    y += summaryLines.length * 13 + 10;

    if (latestReport.possibleCauses.length > 0) {
      ensureSpace(24);
      pdf.setFont('bold', 9.8);
      pdf.drawText(t('pdf.aiPossibleCauses'), 0, y);
      y += 14;
      pdf.setFont('normal', 8.8);
      for (const cause of latestReport.possibleCauses.slice(0, 5)) {
        const text = `• ${cause.name} (${matchStrengthLabel(cause.matchStrength)} ${t('pdf.aiMatch')}) — ${cause.explanation}`;
        const lines = pdf.splitText(text, maxWidth - 8);
        ensureSpace(lines.length * 12 + 5);
        pdf.drawText(lines, 4, y, 12);
        y += lines.length * 12 + 5;
      }
      y += 6;
    }

    if (latestReport.redFlags && latestReport.redFlags.length > 0) {
      ensureSpace(24);
      pdf.setFont('bold', 9.8);
      pdf.setTextColor([190, 18, 60]);
      pdf.drawText(t('pdf.aiRedFlags'), 0, y);
      y += 14;
      pdf.setFont('normal', 8.8);
      pdf.setTextColor([30, 41, 59]);
      for (const flag of latestReport.redFlags.slice(0, 5)) {
        const lines = pdf.splitText(`• ${flag}`, maxWidth - 8);
        ensureSpace(lines.length * 12 + 4);
        pdf.drawText(lines, 4, y, 12);
        y += lines.length * 12 + 4;
      }
      y += 6;
    }

    if (latestReport.gpQuestions.length > 0) {
      ensureSpace(24);
      pdf.setFont('bold', 9.8);
      pdf.setTextColor([15, 23, 42]);
      pdf.drawText(t('pdf.aiGpQuestions'), 0, y);
      y += 14;
      pdf.setFont('normal', 8.8);
      for (const q of latestReport.gpQuestions.slice(0, 5)) {
        const lines = pdf.splitText(`• ${q}`, maxWidth - 8);
        ensureSpace(lines.length * 12 + 4);
        pdf.drawText(lines, 4, y, 12);
        y += lines.length * 12 + 4;
      }
      y += 8;
    }

    if (latestReport.lifestyleNotes && latestReport.lifestyleNotes.length > 0) {
      ensureSpace(24);
      pdf.setFont('bold', 9.8);
      pdf.setTextColor([15, 23, 42]);
      pdf.drawText(t('pdf.aiLifestyle'), 0, y);
      y += 14;
      pdf.setFont('normal', 8.8);
      for (const note of latestReport.lifestyleNotes.slice(0, 5)) {
        const lines = pdf.splitText(`• ${note}`, maxWidth - 8);
        ensureSpace(lines.length * 12 + 4);
        pdf.drawText(lines, 4, y, 12);
        y += lines.length * 12 + 4;
      }
      y += 8;
    }

    if (latestReport.followUps && latestReport.followUps.length > 0) {
      ensureSpace(24);
      pdf.setFont('bold', 9.8);
      pdf.drawText(t('pdf.aiFollowUps'), 0, y);
      y += 14;
      pdf.setFont('normal', 8.6);
      for (const f of latestReport.followUps.slice(0, 4)) {
        const lines = pdf.splitText(`Q: ${f.question}\nA: ${f.answer}`, maxWidth - 8);
        ensureSpace(lines.length * 11.5 + 8);
        pdf.drawText(lines, 4, y, 11.5);
        y += lines.length * 11.5 + 8;
      }
    }
    y += 8;
  }

  // Section: Chronological Recent Daily Log
  ensureSpace(60);
  pdf.setTextColor([15, 23, 42]);
  pdf.setFont('bold', 12.5);
  pdf.drawText(`${sectionNum++}. ${t('pdf.secRecentLog')}`, 0, y);
  y += 18;

  const recentEntries = [...entries]
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey) || (b.timestamp ?? 0) - (a.timestamp ?? 0))
    .slice(0, 25);

  for (const entry of recentEntries) {
    const symStr =
      entry.symptoms.length > 0
        ? entry.symptoms
            .map((s) => `${getSymptomLabel(language, s.id, s.label, overrides)} (${s.severity}/5)`)
            .join(', ')
        : t('pdf.noSymptomsReported');
    const trigStr =
      entry.triggers.length > 0
        ? entry.triggers
            .map((tr) => triggerMap.get(tr) ?? getTriggerLabel(language, tr, tr, overrides))
            .join(', ')
        : t('common.none');
    const reliefStr =
      entry.reliefs && entry.reliefs.length > 0
        ? `\n${t('checkin.reliefsLabel')}: ${entry.reliefs
            .map(
              (r) =>
                `${getReliefLabel(language, r.id, r.label, overrides)} (${getReliefOutcomeLabel(language, r.outcome)})`
            )
            .join(', ')}`
        : '';
    const metaParts: string[] = [];
    if (entry.sleepHours !== null) metaParts.push(`${t('checkin.sleepLabel')}: ${entry.sleepHours}h`);
    if (entry.stressLevel !== null) metaParts.push(`${t('checkin.stressLabel')}: ${entry.stressLevel}/5`);
    const metaLine = metaParts.length > 0 ? ` · ${metaParts.join(' · ')}` : '';

    const timeLabel = entry.timestamp ? formatTimeLocalized(entry.timestamp, language) : '';

    pdf.setFont('normal', 8.8);
    const detailLines = pdf.splitText(
      `${t('checkin.symptomsLabel')}: ${symStr}\n${t('checkin.contextLabel')}: ${trigStr}${metaLine}${reliefStr}${
        entry.notes ? `\n${t('common.notes')}: ${entry.notes}` : ''
      }`,
      maxWidth - 10
    );
    ensureSpace(detailLines.length * 12 + 22);

    pdf.setFont('bold', 9.5);
    pdf.setTextColor([13, 115, 119]);
    pdf.drawText(timeLabel ? `${entry.dateKey} · ${timeLabel}` : entry.dateKey, 0, y);
    y += 12;

    pdf.setFont('normal', 8.8);
    pdf.setTextColor([51, 65, 85]);
    pdf.drawText(detailLines, 8, y, 11.5);
    y += detailLines.length * 11.5 + 10;
  }

  // Finalize with localized footer on every page
  const footerPerson = personDisplayName ? `${personDisplayName} · ` : '';
  const stamp = getTodayKey();
  const cleanedSlug = personDisplayName
    ? personDisplayName.trim().replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 28)
    : '';
  const safePersonSlug = cleanedSlug ? `-${cleanedSlug}` : '';
  const filename = `MyHealthPro-GP-Summary${safePersonSlug}-${stamp}.pdf`;

  pdf.finalizeAndSave(filename, (pageNum, totalPages) => {
    pdf.setDrawColor([226, 232, 240]);
    pdf.drawLine(margin, pageHeight - 36, pageWidth - margin, pageHeight - 36);
    pdf.setFont('normal', 7.8);
    pdf.setTextColor([100, 116, 139]);
    pdf.drawTableCells(
      [
        {
          text: `${footerPerson}${t('pdf.footerText')}`,
          offsetFromStart: 0,
          maxW: maxWidth - 78,
        },
        {
          text: t('pdf.pageOf', { page: pageNum, total: totalPages }),
          offsetFromStart: maxWidth - 68,
          maxW: 68,
        },
      ],
      pageHeight - 22
    );
  });
}

import type { MeasurementParameter, MeasurementRecord } from '../types/health';
import { getDateKey } from './catalog';

export const DEFAULT_PARAMETERS: MeasurementParameter[] = [
  {
    id: 'weight',
    label: 'Weight',
    category: 'Body',
    valueType: 'single',
    defaultUnit: 'kg',
    allowedUnits: ['kg', 'lb'],
    normalRangeText:
      'Healthy adult range depends on height (BMI 18.5–24.9 kg/m²). Example: 57–76 kg (126–168 lb) at 175 cm.',
  },
  {
    id: 'length',
    label: 'Length / Height',
    category: 'Body',
    valueType: 'single',
    defaultUnit: 'cm',
    allowedUnits: ['cm', 'm', 'in'],
    normalRangeText:
      'Varies by age, sex, and genetics. Used together with weight to evaluate healthy BMI (18.5–24.9 kg/m²).',
  },
  {
    id: 'blood_pressure',
    label: 'Blood Pressure (High / Low)',
    category: 'Cardiovascular',
    valueType: 'blood_pressure',
    defaultUnit: 'mmHg',
    allowedUnits: ['mmHg'],
    primaryLabel: 'Systolic (High)',
    secondaryLabel: 'Diastolic (Low)',
    normalMin: 90,
    normalMax: 120,
    secondaryNormalMin: 60,
    secondaryNormalMax: 80,
    normalRangeText:
      'Normal adult: < 120 / < 80 mmHg · Elevated: 120–129 / < 80 mmHg · High: ≥ 130 / ≥ 80 mmHg (EU guideline: ≥ 140 / ≥ 90 mmHg).',
  },
  {
    id: 'heart_rate',
    label: 'Heart Rate / Pulse',
    category: 'Cardiovascular',
    valueType: 'single',
    defaultUnit: 'bpm',
    allowedUnits: ['bpm'],
    normalMin: 60,
    normalMax: 100,
    normalRangeText:
      'Normal resting adult: 60–100 bpm (well-trained athletes may normally be 40–60 bpm).',
  },
  {
    id: 'blood_sugar',
    label: 'Blood Sugar (Glucose)',
    category: 'Blood & Labs',
    valueType: 'single',
    defaultUnit: 'mmol/L',
    allowedUnits: ['mmol/L', 'mg/dL'],
    normalMin: 3.9,
    normalMax: 5.6,
    normalRangeText:
      'Fasting normal: 3.9–5.5 mmol/L (70–99 mg/dL) · 2 hours after a meal: < 7.8 mmol/L (< 140 mg/dL).',
  },
  {
    id: 'hb',
    label: 'Hemoglobin (Hb)',
    category: 'Blood & Labs',
    valueType: 'single',
    defaultUnit: 'mmol/L',
    allowedUnits: ['mmol/L', 'g/dL', 'g/L'],
    normalMin: 7.5,
    normalMax: 10.5,
    normalRangeText:
      'Adult women: 7.5–10.0 mmol/L (12.0–16.0 g/dL · 120–160 g/L) · Adult men: 8.5–11.0 mmol/L (13.5–17.5 g/dL · 135–175 g/L).',
  },
  {
    id: 'uric_acid',
    label: 'Uric Acid',
    category: 'Blood & Labs',
    valueType: 'single',
    defaultUnit: 'mmol/L',
    allowedUnits: ['mmol/L', 'µmol/L', 'mg/dL'],
    normalMin: 0.15,
    normalMax: 0.42,
    normalRangeText:
      'Adult women: 0.15–0.36 mmol/L (150–360 µmol/L · 2.5–6.0 mg/dL) · Adult men: 0.21–0.42 mmol/L (210–420 µmol/L · 3.5–7.0 mg/dL).',
  },
  {
    id: 'cholesterol',
    label: 'Cholesterol (Total)',
    category: 'Blood & Labs',
    valueType: 'single',
    defaultUnit: 'mmol/L',
    allowedUnits: ['mmol/L', 'mg/dL'],
    normalMin: 3.0,
    normalMax: 5.0,
    normalRangeText:
      'Desirable adult: < 5.0 mmol/L (< 200 mg/dL) · Borderline high: 5.0–6.2 mmol/L (200–239 mg/dL).',
  },
  {
    id: 'ldl_cholesterol',
    label: 'LDL Cholesterol',
    category: 'Blood & Labs',
    valueType: 'single',
    defaultUnit: 'mmol/L',
    allowedUnits: ['mmol/L', 'mg/dL'],
    normalMin: 0,
    normalMax: 3.0,
    normalRangeText:
      'Optimal adult: < 2.6 mmol/L (< 100 mg/dL) · General target: < 3.0 mmol/L (< 116 mg/dL); lower targets may apply for higher cardiovascular risk.',
  },
  {
    id: 'hdl_cholesterol',
    label: 'HDL Cholesterol',
    category: 'Blood & Labs',
    valueType: 'single',
    defaultUnit: 'mmol/L',
    allowedUnits: ['mmol/L', 'mg/dL'],
    normalRangeText:
      'Desirable adult: > 1.0 mmol/L (> 40 mg/dL) for men · > 1.2 mmol/L (> 50 mg/dL) for women (higher values are protective).',
  },
  {
    id: 'hba1c',
    label: 'HbA1c',
    category: 'Blood & Labs',
    valueType: 'single',
    defaultUnit: 'mmol/mol',
    allowedUnits: ['mmol/mol', '%'],
    normalMin: 20,
    normalMax: 42,
    normalRangeText:
      'Normal: < 42 mmol/mol (< 5.7%) · Prediabetes: 42–47 mmol/mol (5.7–6.4%) · Diabetes threshold: ≥ 48 mmol/mol (≥ 6.5%).',
  },
  {
    id: 'temperature',
    label: 'Body Temperature',
    category: 'Body',
    valueType: 'single',
    defaultUnit: '°C',
    allowedUnits: ['°C', '°F'],
    normalMin: 36.1,
    normalMax: 37.5,
    normalRangeText:
      'Normal adult: 36.1–37.5 °C (97.0–99.5 °F) · Fever is typically ≥ 38.0 °C (≥ 100.4 °F).',
  },
  {
    id: 'spo2',
    label: 'Blood Oxygen (SpO2)',
    category: 'Cardiovascular',
    valueType: 'single',
    defaultUnit: '%',
    allowedUnits: ['%'],
    normalMin: 95,
    normalMax: 100,
    normalRangeText:
      'Normal resting adult: 95–100% · Seek medical advice if persistently < 94% (urgent care if < 90%).',
  },
];

export function formatMeasurementValue(rec: MeasurementRecord): string {
  if (rec.valueType === 'blood_pressure' && typeof rec.secondaryValue === 'number') {
    return `${rec.value} / ${rec.secondaryValue} ${rec.unit}`;
  }
  return `${rec.value} ${rec.unit}`;
}

/**
 * Optional realistic sample vitals/labs generator strictly when requested by the user.
 */
export function generateSampleMeasurements(): MeasurementRecord[] {
  const now = new Date();
  const makeRec = (
    daysAgo: number,
    hour: number,
    minute: number,
    parameterId: string,
    parameterLabel: string,
    valueType: 'single' | 'blood_pressure',
    value: number,
    unit: string,
    notes: string,
    secondaryValue?: number
  ): MeasurementRecord => {
    const d = new Date(now);
    d.setDate(now.getDate() - daysAgo);
    d.setHours(hour, minute, 0, 0);
    const dateKey = getDateKey(d);
    return {
      id: `meas_sample_${parameterId}_${daysAgo}_${hour}${minute}`,
      parameterId,
      parameterLabel,
      valueType,
      value,
      secondaryValue,
      unit,
      dateKey,
      timestamp: d.getTime(),
      notes,
    };
  };

  return [
    // Blood pressure series
    makeRec(20, 8, 15, 'blood_pressure', 'Blood Pressure (High / Low)', 'blood_pressure', 128, 'mmHg', 'Morning seated reading', 84),
    makeRec(16, 8, 30, 'blood_pressure', 'Blood Pressure (High / Low)', 'blood_pressure', 124, 'mmHg', 'Before coffee', 81),
    makeRec(12, 19, 10, 'blood_pressure', 'Blood Pressure (High / Low)', 'blood_pressure', 132, 'mmHg', 'After stressful workday', 86),
    makeRec(8, 8, 20, 'blood_pressure', 'Blood Pressure (High / Low)', 'blood_pressure', 121, 'mmHg', 'Rested morning', 79),
    makeRec(4, 8, 10, 'blood_pressure', 'Blood Pressure (High / Low)', 'blood_pressure', 119, 'mmHg', 'Calm morning', 77),
    makeRec(1, 8, 25, 'blood_pressure', 'Blood Pressure (High / Low)', 'blood_pressure', 118, 'mmHg', 'Left arm seated', 76),

    // Weight series
    makeRec(21, 7, 45, 'weight', 'Weight', 'single', 78.4, 'kg', 'Morning fasted'),
    makeRec(14, 7, 40, 'weight', 'Weight', 'single', 77.9, 'kg', 'Morning fasted'),
    makeRec(7, 7, 50, 'weight', 'Weight', 'single', 77.3, 'kg', 'Morning fasted'),
    makeRec(1, 7, 35, 'weight', 'Weight', 'single', 76.9, 'kg', 'Morning fasted'),

    // Blood Sugar series
    makeRec(18, 7, 55, 'blood_sugar', 'Blood Sugar (Glucose)', 'single', 5.6, 'mmol/L', 'Fasting morning'),
    makeRec(11, 8, 5, 'blood_sugar', 'Blood Sugar (Glucose)', 'single', 5.3, 'mmol/L', 'Fasting morning'),
    makeRec(5, 13, 30, 'blood_sugar', 'Blood Sugar (Glucose)', 'single', 6.4, 'mmol/L', '2h after lunch'),
    makeRec(1, 8, 0, 'blood_sugar', 'Blood Sugar (Glucose)', 'single', 5.1, 'mmol/L', 'Fasting morning'),

    // Lab panels (Hb, Uric Acid, Cholesterol)
    makeRec(19, 9, 0, 'hb', 'Hemoglobin (Hb)', 'single', 9.1, 'mmol/L', 'GP blood panel'),
    makeRec(2, 9, 15, 'hb', 'Hemoglobin (Hb)', 'single', 9.3, 'mmol/L', 'Follow-up lab'),
    makeRec(19, 9, 0, 'uric_acid', 'Uric Acid', 'single', 0.39, 'mmol/L', 'GP blood panel'),
    makeRec(2, 9, 15, 'uric_acid', 'Uric Acid', 'single', 0.35, 'mmol/L', 'Follow-up lab'),
    makeRec(19, 9, 0, 'cholesterol', 'Cholesterol (Total)', 'single', 5.2, 'mmol/L', 'Fasting lipid panel'),
    makeRec(2, 9, 15, 'cholesterol', 'Cholesterol (Total)', 'single', 4.8, 'mmol/L', 'Follow-up lipid panel'),
  ];
}

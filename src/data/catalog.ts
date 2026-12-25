import type { CatalogItem, CheckInEntry, LoggedRelief, ReliefOutcome } from '../types/health';

export const DEFAULT_SYMPTOMS: CatalogItem[] = [
  { id: 'headache', label: 'Headache', category: 'Head & Neuro' },
  { id: 'migraine', label: 'Migraine', category: 'Head & Neuro' },
  { id: 'brain_fog', label: 'Brain Fog', category: 'Head & Neuro' },
  { id: 'dizziness', label: 'Dizziness', category: 'Head & Neuro' },
  { id: 'sinus_pressure', label: 'Sinus Pressure', category: 'Respiratory & Allergy' },
  { id: 'allergy_flare', label: 'Allergy Flare', category: 'Respiratory & Allergy' },
  { id: 'congestion', label: 'Nasal Congestion', category: 'Respiratory & Allergy' },
  { id: 'bloating', label: 'Bloating', category: 'Digestive' },
  { id: 'nausea', label: 'Nausea', category: 'Digestive' },
  { id: 'acid_reflux', label: 'Acid Reflux', category: 'Digestive' },
  { id: 'fatigue', label: 'Fatigue', category: 'Energy & Body' },
  { id: 'muscle_tension', label: 'Neck / Muscle Tension', category: 'Energy & Body' },
  { id: 'joint_ache', label: 'Joint Ache', category: 'Energy & Body' },
  { id: 'skin_flare', label: 'Skin Rash / Itch', category: 'Respiratory & Allergy' },
  { id: 'poor_sleep', label: 'Insomnia / Restless', category: 'Energy & Body' },
];

export const DEFAULT_TRIGGERS: CatalogItem[] = [
  // Sleep
  { id: 'sleep_under_6h', label: '< 6h Sleep', category: 'Sleep' },
  { id: 'sleep_6_7h', label: '6–7h Sleep', category: 'Sleep' },
  { id: 'sleep_7_plus', label: '7+ h Sleep', category: 'Sleep' },
  { id: 'late_screen', label: 'Late Screen Time', category: 'Sleep' },
  // Food & Drink
  { id: 'red_wine', label: 'Red Wine / Alcohol', category: 'Food & Drink' },
  { id: 'high_caffeine', label: 'High Caffeine (3+ cups)', category: 'Food & Drink' },
  { id: 'dairy', label: 'Dairy', category: 'Food & Drink' },
  { id: 'gluten', label: 'Gluten / Wheat', category: 'Food & Drink' },
  { id: 'high_sugar', label: 'High Sugar', category: 'Food & Drink' },
  { id: 'low_water', label: 'Low Hydration', category: 'Food & Drink' },
  { id: 'skipped_meal', label: 'Skipped Meal', category: 'Food & Drink' },
  // Environment
  { id: 'pressure_drop', label: 'Barometric Pressure Drop', category: 'Environment' },
  { id: 'high_pollen', label: 'High Pollen', category: 'Environment' },
  { id: 'heat_humidity', label: 'Heat / Humidity', category: 'Environment' },
  { id: 'dry_air', label: 'Dry Indoor Air', category: 'Environment' },
  // Stress & Routine
  { id: 'high_stress', label: 'High Work Stress', category: 'Stress & Routine' },
  { id: 'long_screen', label: 'Long Screen Day', category: 'Stress & Routine' },
  { id: 'intense_workout', label: 'Intense Workout', category: 'Stress & Routine' },
  { id: 'travel', label: 'Travel / Schedule Shift', category: 'Stress & Routine' },
];

export const DEFAULT_RELIEFS: CatalogItem[] = [
  { id: 'hydration', label: 'Hydration / Electrolytes', category: 'Relief' },
  { id: 'rest_dark_room', label: 'Rest / Dark Room', category: 'Relief' },
  { id: 'ibuprofen', label: 'Ibuprofen / NSAID', category: 'Relief' },
  { id: 'acetaminophen', label: 'Acetaminophen / Paracetamol', category: 'Relief' },
  { id: 'antihistamine', label: 'Antihistamine', category: 'Relief' },
  { id: 'nasal_rinse', label: 'Saline Nasal Rinse / Steam', category: 'Relief' },
  { id: 'cold_compress', label: 'Cold Compress', category: 'Relief' },
  { id: 'heat_stretch', label: 'Heat / Stretching', category: 'Relief' },
  { id: 'antacid', label: 'Antacid / Digestive Aid', category: 'Relief' },
  { id: 'magnesium', label: 'Magnesium', category: 'Relief' },
  { id: 'fresh_air_walk', label: 'Walk / Fresh Air', category: 'Relief' },
  { id: 'herbal_tea', label: 'Ginger / Peppermint Tea', category: 'Relief' },
];

export const SEVERITY_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: 'Mild',
  2: 'Noticeable',
  3: 'Moderate',
  4: 'Strong',
  5: 'Severe',
};

export const RELIEF_OUTCOME_LABELS: Record<ReliefOutcome, string> = {
  helped: 'Helped',
  partial: 'Partial',
  no_effect: 'No Effect',
};

export const OFFLINE_RED_FLAG_CATEGORIES: Array<{
  category: string;
  items: string[];
}> = [
  {
    category: 'Head & Neurological',
    items: [
      'Sudden, severe "thunderclap" headache peaking within seconds to minutes',
      'Headache accompanied by high fever, stiff neck, confusion, or rash',
      'Sudden vision loss, double vision, slurred speech, or weakness/numbness on one side',
      'Headache following a head injury or worsening progressively over days with vomiting',
    ],
  },
  {
    category: 'Breathing & Severe Allergy',
    items: [
      'Swelling of the lips, tongue, face, or throat, or difficulty swallowing',
      'Sudden shortness of breath, wheezing, or chest tightness',
      'Widespread hives accompanied by dizziness, lightheadedness, or fainting',
    ],
  },
  {
    category: 'Chest & Circulation',
    items: [
      'Chest pain, squeezing, or pressure spreading to the jaw, neck, back, or arm',
      'Sudden fainting, unexplained collapse, or rapid/irregular heartbeat with dizziness',
      'Sudden swelling, warmth, or pain in one calf or leg',
    ],
  },
  {
    category: 'Digestive & Systemic',
    items: [
      'Severe, sharp, or rapidly worsening abdominal pain or rigid abdomen',
      'Inability to keep fluids down for more than 24 hours or signs of severe dehydration',
      'Blood in vomit, black/tarry stools, or persistent unexplained high fever',
    ],
  },
];

export function getDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayKey(): string {
  return getDateKey(new Date());
}

/**
 * Generates an optional realistic 21-day sample journal strictly when requested by the user
 * so they can immediately inspect local correlation math, relief effectiveness, and PDF export.
 */
export function generateSampleEntries(): CheckInEntry[] {
  const entries: CheckInEntry[] = [];
  const now = new Date();

  const daysPlan: Array<{
    daysAgo: number;
    triggers: string[];
    symptoms: Array<{ id: string; label: string; severity: 1 | 2 | 3 | 4 | 5 }>;
    reliefs: LoggedRelief[];
    sleepHours: number;
    stressLevel: 1 | 2 | 3 | 4 | 5;
    notes: string;
  }> = [
    { daysAgo: 20, triggers: ['sleep_under_6h', 'red_wine', 'high_stress'], symptoms: [{ id: 'fatigue', label: 'Fatigue', severity: 2 }], reliefs: [], sleepHours: 5.5, stressLevel: 4, notes: 'Late dinner with two glasses of red wine.' },
    { daysAgo: 19, triggers: ['high_caffeine', 'low_water'], symptoms: [{ id: 'headache', label: 'Headache', severity: 4 }, { id: 'brain_fog', label: 'Brain Fog', severity: 3 }], reliefs: [{ id: 'hydration', label: 'Hydration / Electrolytes', outcome: 'helped' }, { id: 'ibuprofen', label: 'Ibuprofen / NSAID', outcome: 'partial' }], sleepHours: 5.5, stressLevel: 3, notes: 'Woke up with throbbing frontal headache.' },
    { daysAgo: 18, triggers: ['sleep_7_plus', 'dairy'], symptoms: [{ id: 'bloating', label: 'Bloating', severity: 3 }], reliefs: [{ id: 'herbal_tea', label: 'Ginger / Peppermint Tea', outcome: 'helped' }], sleepHours: 7.5, stressLevel: 2, notes: 'Creamy pasta at lunch caused afternoon bloating.' },
    { daysAgo: 17, triggers: ['sleep_7_plus', 'high_pollen', 'pressure_drop'], symptoms: [{ id: 'sinus_pressure', label: 'Sinus Pressure', severity: 3 }, { id: 'allergy_flare', label: 'Allergy Flare', severity: 4 }], reliefs: [{ id: 'antihistamine', label: 'Antihistamine', outcome: 'helped' }, { id: 'nasal_rinse', label: 'Saline Nasal Rinse / Steam', outcome: 'helped' }], sleepHours: 7.5, stressLevel: 2, notes: 'Windy afternoon outdoors, itchy eyes.' },
    { daysAgo: 16, triggers: ['sleep_under_6h', 'red_wine', 'late_screen'], symptoms: [], reliefs: [], sleepHours: 5.0, stressLevel: 3, notes: 'Stay-up social evening.' },
    { daysAgo: 15, triggers: ['high_caffeine', 'long_screen'], symptoms: [{ id: 'headache', label: 'Headache', severity: 4 }, { id: 'fatigue', label: 'Fatigue', severity: 3 }], reliefs: [{ id: 'hydration', label: 'Hydration / Electrolytes', outcome: 'helped' }, { id: 'rest_dark_room', label: 'Rest / Dark Room', outcome: 'helped' }], sleepHours: 5.5, stressLevel: 4, notes: 'Morning headache lasting until early afternoon.' },
    { daysAgo: 14, triggers: ['sleep_7_plus'], symptoms: [], reliefs: [], sleepHours: 8.0, stressLevel: 1, notes: 'Rested well, symptom-free day.' },
    { daysAgo: 13, triggers: ['sleep_6_7h', 'dairy', 'high_stress'], symptoms: [{ id: 'bloating', label: 'Bloating', severity: 3 }, { id: 'muscle_tension', label: 'Neck / Muscle Tension', severity: 2 }], reliefs: [{ id: 'herbal_tea', label: 'Ginger / Peppermint Tea', outcome: 'helped' }, { id: 'heat_stretch', label: 'Heat / Stretching', outcome: 'helped' }], sleepHours: 6.5, stressLevel: 4, notes: 'Yogurt breakfast and back-to-back calls.' },
    { daysAgo: 12, triggers: ['sleep_under_6h', 'red_wine'], symptoms: [{ id: 'poor_sleep', label: 'Insomnia / Restless', severity: 3 }], reliefs: [{ id: 'magnesium', label: 'Magnesium', outcome: 'partial' }], sleepHours: 5.0, stressLevel: 3, notes: 'Woke twice overnight.' },
    { daysAgo: 11, triggers: ['low_water', 'long_screen'], symptoms: [{ id: 'headache', label: 'Headache', severity: 5 }, { id: 'brain_fog', label: 'Brain Fog', severity: 3 }], reliefs: [{ id: 'hydration', label: 'Hydration / Electrolytes', outcome: 'helped' }, { id: 'rest_dark_room', label: 'Rest / Dark Room', outcome: 'helped' }, { id: 'ibuprofen', label: 'Ibuprofen / NSAID', outcome: 'no_effect' }], sleepHours: 5.5, stressLevel: 3, notes: 'Strong morning headache after short sleep + wine.' },
    { daysAgo: 10, triggers: ['sleep_7_plus', 'high_pollen', 'pressure_drop'], symptoms: [{ id: 'allergy_flare', label: 'Allergy Flare', severity: 3 }, { id: 'sinus_pressure', label: 'Sinus Pressure', severity: 4 }], reliefs: [{ id: 'antihistamine', label: 'Antihistamine', outcome: 'helped' }, { id: 'nasal_rinse', label: 'Saline Nasal Rinse / Steam', outcome: 'helped' }], sleepHours: 7.5, stressLevel: 2, notes: 'Storm front moved in, noticeable sinus pressure.' },
    { daysAgo: 9, triggers: ['sleep_7_plus', 'intense_workout'], symptoms: [], reliefs: [], sleepHours: 8.0, stressLevel: 2, notes: 'Good energy all day.' },
    { daysAgo: 8, triggers: ['sleep_under_6h', 'red_wine', 'high_stress'], symptoms: [{ id: 'muscle_tension', label: 'Neck / Muscle Tension', severity: 3 }], reliefs: [{ id: 'heat_stretch', label: 'Heat / Stretching', outcome: 'helped' }], sleepHours: 5.5, stressLevel: 4, notes: 'Tight shoulders after long work day.' },
    { daysAgo: 7, triggers: ['high_caffeine'], symptoms: [{ id: 'headache', label: 'Headache', severity: 4 }, { id: 'fatigue', label: 'Fatigue', severity: 3 }], reliefs: [{ id: 'hydration', label: 'Hydration / Electrolytes', outcome: 'helped' }, { id: 'cold_compress', label: 'Cold Compress', outcome: 'partial' }], sleepHours: 5.5, stressLevel: 3, notes: 'Morning headache again, needed extra water.' },
    { daysAgo: 6, triggers: ['sleep_7_plus', 'dairy'], symptoms: [{ id: 'bloating', label: 'Bloating', severity: 4 }], reliefs: [{ id: 'herbal_tea', label: 'Ginger / Peppermint Tea', outcome: 'partial' }], sleepHours: 7.5, stressLevel: 2, notes: 'Cheese platter triggered noticeable bloating.' },
    { daysAgo: 5, triggers: ['sleep_7_plus', 'high_pollen', 'pressure_drop'], symptoms: [{ id: 'allergy_flare', label: 'Allergy Flare', severity: 4 }, { id: 'sinus_pressure', label: 'Sinus Pressure', severity: 3 }], reliefs: [{ id: 'antihistamine', label: 'Antihistamine', outcome: 'helped' }], sleepHours: 7.5, stressLevel: 2, notes: 'Sneezing and sinus pressure before rain.' },
    { daysAgo: 4, triggers: ['sleep_under_6h', 'high_stress', 'long_screen'], symptoms: [{ id: 'fatigue', label: 'Fatigue', severity: 3 }], reliefs: [{ id: 'fresh_air_walk', label: 'Walk / Fresh Air', outcome: 'helped' }], sleepHours: 5.5, stressLevel: 4, notes: 'Deadline evening, no alcohol.' },
    { daysAgo: 3, triggers: ['sleep_6_7h', 'dairy'], symptoms: [{ id: 'bloating', label: 'Bloating', severity: 2 }, { id: 'headache', label: 'Headache', severity: 2 }], reliefs: [{ id: 'hydration', label: 'Hydration / Electrolytes', outcome: 'partial' }], sleepHours: 6.5, stressLevel: 2, notes: 'Mild afternoon dull headache.' },
    { daysAgo: 2, triggers: ['sleep_under_6h', 'red_wine'], symptoms: [], reliefs: [], sleepHours: 5.5, stressLevel: 3, notes: 'Dinner out with red wine, slept late.' },
    { daysAgo: 1, triggers: ['low_water', 'high_caffeine'], symptoms: [{ id: 'headache', label: 'Headache', severity: 4 }, { id: 'brain_fog', label: 'Brain Fog', severity: 2 }], reliefs: [{ id: 'hydration', label: 'Hydration / Electrolytes', outcome: 'helped' }, { id: 'rest_dark_room', label: 'Rest / Dark Room', outcome: 'helped' }], sleepHours: 5.5, stressLevel: 3, notes: 'Classic morning-after headache pattern.' },
    { daysAgo: 0, triggers: ['sleep_7_plus', 'high_pollen'], symptoms: [{ id: 'allergy_flare', label: 'Allergy Flare', severity: 2 }], reliefs: [{ id: 'antihistamine', label: 'Antihistamine', outcome: 'helped' }], sleepHours: 7.5, stressLevel: 2, notes: 'Mild morning allergy symptoms, otherwise clear.' },
  ];

  for (const plan of daysPlan) {
    const d = new Date(now);
    d.setDate(now.getDate() - plan.daysAgo);
    d.setHours(9, 15, 0, 0);
    const dateKey = getDateKey(d);
    entries.push({
      id: `entry_${dateKey}`,
      dateKey,
      timestamp: d.getTime(),
      symptoms: plan.symptoms,
      triggers: plan.triggers,
      reliefs: plan.reliefs,
      sleepHours: plan.sleepHours,
      stressLevel: plan.stressLevel,
      notes: plan.notes,
    });
  }

  return entries;
}

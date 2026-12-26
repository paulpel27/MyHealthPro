import type { ExerciseTypeItem } from '../types/health';

export const DEFAULT_EXERCISE_TYPES: ExerciseTypeItem[] = [
  {
    id: 'ex_walking',
    name: 'Walking',
    description: 'Brisk or casual outdoor / treadmill walk',
  },
  {
    id: 'ex_swimming',
    name: 'Swimming',
    description: 'Lap swimming or aquatic exercise',
  },
  {
    id: 'ex_cycling',
    name: 'Cycling',
    description: 'Outdoor road, commuter, or indoor cycling',
  },
  {
    id: 'ex_jogging',
    name: 'Jogging / Running',
    description: 'Jogging, trail, or distance running',
  },
  {
    id: 'ex_football',
    name: 'Football / Soccer',
    description: 'Match play or training session',
  },
  {
    id: 'ex_tennis',
    name: 'Tennis',
    description: 'Singles, doubles, or practice court session',
  },
  {
    id: 'ex_gym',
    name: 'Strength / Gym',
    description: 'Weight training or resistance workout',
  },
  {
    id: 'ex_yoga',
    name: 'Yoga / Pilates',
    description: 'Core, balance, and flexibility practice',
  },
  {
    id: 'ex_hiking',
    name: 'Hiking',
    description: 'Trail or hill walking',
  },
  {
    id: 'ex_rowing',
    name: 'Rowing',
    description: 'Indoor ergometer or on-water rowing',
  },
  {
    id: 'ex_dancing',
    name: 'Dancing / Aerobics',
    description: 'Cardio dance or group fitness class',
  },
  {
    id: 'ex_stretching',
    name: 'Stretching / Mobility',
    description: 'Recovery stretching and joint mobility',
  },
];

export const DEFAULT_EXERCISE_TYPE_IDS = new Set(DEFAULT_EXERCISE_TYPES.map((e) => e.id));

export const DENTAL_TREATMENT_PRESET_KEYS = [
  'care.dental.checkup',
  'care.dental.cleaning',
  'care.dental.filling',
  'care.dental.rootCanal',
  'care.dental.crown',
  'care.dental.extraction',
  'care.dental.orthodontics',
  'care.dental.xray',
] as const;

export const PHYSIO_TREATMENT_PRESET_KEYS = [
  'care.physio.assessment',
  'care.physio.manual',
  'care.physio.exercise',
  'care.physio.massage',
  'care.physio.dryNeedling',
  'care.physio.ultrasound',
  'care.physio.rehab',
  'care.physio.sports',
] as const;

export function formatDurationParts(
  totalMinutes: number,
  hShort = 'h',
  mShort = 'm'
): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h > 0 && m > 0) return `${h}${hShort} ${m}${mShort}`;
  if (h > 0) return `${h}${hShort}`;
  return `${m}${mShort}`;
}

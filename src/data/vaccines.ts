import type { VaccineCatalogItem } from '../types/health';

export const DEFAULT_VACCINES: VaccineCatalogItem[] = [
  {
    id: 'vac_covid',
    name: 'COVID-19',
    description: 'SARS-CoV-2 (mRNA / protein subunit)',
  },
  {
    id: 'vac_flu',
    name: 'Influenza (Flu)',
    description: 'Seasonal influenza vaccine',
  },
  {
    id: 'vac_tetanus',
    name: 'Tetanus (Td / Tdap)',
    description: 'Tetanus, Diphtheria & Pertussis',
  },
  {
    id: 'vac_hepa',
    name: 'Hepatitis A',
    description: 'Hepatitis A virus protection',
  },
  {
    id: 'vac_hepb',
    name: 'Hepatitis B',
    description: 'Hepatitis B virus protection',
  },
  {
    id: 'vac_mmr',
    name: 'MMR',
    description: 'Measles, Mumps & Rubella',
  },
  {
    id: 'vac_pneumo',
    name: 'Pneumococcal',
    description: 'Streptococcus pneumoniae (PCV / PPSV)',
  },
  {
    id: 'vac_shingles',
    name: 'Shingles (Herpes Zoster)',
    description: 'Recombinant zoster vaccine',
  },
  {
    id: 'vac_hpv',
    name: 'HPV',
    description: 'Human Papillomavirus',
  },
  {
    id: 'vac_rsv',
    name: 'RSV',
    description: 'Respiratory Syncytial Virus',
  },
  {
    id: 'vac_mening',
    name: 'Meningococcal',
    description: 'Meningococcal groups A, C, W, Y / B',
  },
  {
    id: 'vac_tbe',
    name: 'Tick-Borne Encephalitis (TBE)',
    description: 'FSME / tick-borne encephalitis',
  },
];

export const DEFAULT_VACCINE_IDS = new Set(DEFAULT_VACCINES.map((v) => v.id));

export function combineDateAndTime(dateKey: string, timeStr: string): number {
  const [y, m, d] = (dateKey || '').split('-').map(Number);
  const [hh, mm] = (timeStr || '09:00').split(':').map(Number);
  if (!y || !m || !d) return Date.now();
  return new Date(
    y,
    m - 1,
    d,
    Number.isFinite(hh) ? hh : 9,
    Number.isFinite(mm) ? mm : 0,
    0,
    0
  ).getTime();
}

export function getCurrentTimeHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

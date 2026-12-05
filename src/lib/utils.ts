import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** Parses user input that may use a decimal comma. Returns NaN for empty or invalid input. */
export function parseDecimal(value: string): number {
  const normalized = value.trim().replace(/\s/g, '').replace(',', '.');
  if (normalized === '' || !/^-?\d*\.?\d*$/.test(normalized) || normalized === '.') return Number.NaN;
  return Number(normalized);
}

/** Number for an editable input: up to 2 decimals, with a comma in Czech. */
export function toInputValue(value: number, lang: 'cs' | 'en'): string {
  const rounded = Math.round(value * 100) / 100;
  const s = String(rounded);
  return lang === 'cs' ? s.replace('.', ',') : s;
}

/** Lowercase, without diacritics; for forgiving text matching. */
export function normalizeText(value: string): string {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

import type { Macros } from '@/types';

/** A product from Open Food Facts that has usable macros. */
export type OffProduct = {
  code: string;
  names: { cs?: string; en?: string; default?: string };
  macros: Macros;
};

export class OffRateLimitError extends Error {
  constructor() {
    super('Open Food Facts rate limit reached');
    this.name = 'OffRateLimitError';
  }
}

export class OffRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OffRequestError';
  }
}

// Search-a-licious, the Open Food Facts search service built for autocomplete.
// /api/v2/search ignores search_terms, and both it and /cgi/search.pl answer
// repeated requests with HTTP 503 (throttling). Same fields; results come in `hits`.
const SEARCH_URL = 'https://search.openfoodfacts.org/search';
const FIELDS = 'code,product_name,product_name_cs,product_name_en,nutriments';
export const MIN_QUERY_LENGTH = 3;
export const SEARCH_DEBOUNCE_MS = 500;
const MAX_SEARCHES_PER_MINUTE = 10;

type RawProduct = {
  code?: unknown;
  product_name?: unknown;
  product_name_cs?: unknown;
  product_name_en?: unknown;
  nutriments?: Record<string, unknown>;
};

function toNumber(value: unknown): number | undefined {
  const n = typeof value === 'string' ? Number(value.replace(',', '.')) : value;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : undefined;
}

function toName(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

/**
 * Converts a raw API product. Returns null when the product has no name or no usable macros
 * (kcal missing, or none of protein / carbs / fat present). Missing individual P/C/F count as 0.
 */
export function parseProduct(raw: RawProduct): OffProduct | null {
  const code = typeof raw.code === 'string' ? raw.code : typeof raw.code === 'number' ? String(raw.code) : '';
  const names = {
    cs: toName(raw.product_name_cs),
    en: toName(raw.product_name_en),
    default: toName(raw.product_name),
  };
  if (!code || (!names.cs && !names.en && !names.default)) return null;

  const n = raw.nutriments ?? {};
  const kcal = toNumber(n['energy-kcal_100g']);
  const protein = toNumber(n['proteins_100g']);
  const carbs = toNumber(n['carbohydrates_100g']);
  const fat = toNumber(n['fat_100g']);
  if (kcal === undefined) return null;
  if (protein === undefined && carbs === undefined && fat === undefined) return null;

  return {
    code,
    names,
    macros: { kcal, protein: protein ?? 0, carbs: carbs ?? 0, fat: fat ?? 0 },
  };
}

/** Product name in the given language, falling back to the generic name. */
export function productName(product: OffProduct, lang: 'cs' | 'en'): string {
  return product.names[lang] ?? product.names.default ?? product.names.cs ?? product.names.en ?? product.code;
}

/** Products from a search response: `hits` (search-a-licious) or `products` (classic API). */
export function extractProducts(data: unknown): RawProduct[] {
  if (!data || typeof data !== 'object') return [];
  if ('hits' in data && Array.isArray(data.hits)) return data.hits as RawProduct[];
  if ('products' in data && Array.isArray(data.products)) return data.products as RawProduct[];
  return [];
}

const cache = new Map<string, OffProduct[]>();
const requestTimes: number[] = [];

function normalizeQuery(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Returns cached results for a query without calling the API. */
export function getCachedSearch(query: string): OffProduct[] | undefined {
  return cache.get(normalizeQuery(query));
}

/**
 * Searches Open Food Facts. Results are cached in memory per query.
 * Throws OffRateLimitError when the client-side limit (10 / min) or the server limit is hit.
 */
export async function searchProducts(query: string, signal?: AbortSignal): Promise<OffProduct[]> {
  const q = normalizeQuery(query);
  if (q.length < MIN_QUERY_LENGTH) return [];

  const cached = cache.get(q);
  if (cached) return cached;

  const now = Date.now();
  while (requestTimes.length && now - requestTimes[0] > 60_000) requestTimes.shift();
  if (requestTimes.length >= MAX_SEARCHES_PER_MINUTE) throw new OffRateLimitError();
  requestTimes.push(now);

  const params = new URLSearchParams({
    q,
    langs: 'cs,en',
    fields: FIELDS,
    page_size: '10',
  });
  const res = await fetch(`${SEARCH_URL}?${params.toString()}`, { signal });
  if (res.status === 429) throw new OffRateLimitError();
  if (!res.ok) throw new OffRequestError(`HTTP ${res.status}`);

  const data: unknown = await res.json();
  const rawProducts = extractProducts(data);

  const seen = new Set<string>();
  const products: OffProduct[] = [];
  for (const raw of rawProducts) {
    const p = parseProduct(raw);
    if (p && !seen.has(p.code)) {
      seen.add(p.code);
      products.push(p);
    }
  }

  cache.set(q, products);
  return products;
}

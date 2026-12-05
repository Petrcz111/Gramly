import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { cs, type TranslationKey } from './cs';
import { en } from './en';

export type Lang = 'cs' | 'en';

const dictionaries: Record<Lang, typeof cs> = { cs, en };
const locales: Record<Lang, string> = { cs: 'cs-CZ', en: 'en-US' };
const STORAGE_KEY = 'gramly.lang';
const NBSP = '\u00a0';

export type TranslateVars = Record<string, string | number>;

export type Formatters = {
  /** Whole kcal, e.g. "175 kcal". */
  kcal: (value: number) => string;
  /** Grams with up to 1 decimal place, e.g. "24,3 g". */
  grams: (value: number) => string;
  /** Number with up to `digits` decimal places, no unit. */
  number: (value: number, digits?: number) => string;
};

type LanguageContextValue = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: TranslationKey, vars?: TranslateVars) => string;
  fmt: Formatters;
};

export function detectLanguage(stored: string | null, browserLanguage: string | undefined): Lang {
  if (stored === 'cs' || stored === 'en') return stored;
  return browserLanguage?.toLowerCase().startsWith('cs') ? 'cs' : 'en';
}

function readInitialLanguage(): Lang {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {
    // localStorage may be unavailable (privacy mode); fall back to the browser language.
  }
  return detectLanguage(stored, typeof navigator === 'undefined' ? undefined : navigator.language);
}

export function interpolate(template: string, vars?: TranslateVars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  );
}

export function createFormatters(lang: Lang): Formatters {
  const locale = locales[lang];
  const cache = new Map<number, Intl.NumberFormat>();
  const nf = (digits: number) => {
    let f = cache.get(digits);
    if (!f) {
      f = new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: 0 });
      cache.set(digits, f);
    }
    return f;
  };
  // Avoid "-0" after rounding tiny negative values.
  const clean = (v: number) => (Object.is(v, -0) || !Number.isFinite(v) ? 0 : v);
  return {
    kcal: (v) => `${nf(0).format(clean(Math.round(v)))}${NBSP}kcal`,
    grams: (v) => `${nf(1).format(clean(Math.round(v * 10) / 10))}${NBSP}g`,
    number: (v, digits = 1) => nf(digits).format(clean(v)),
  };
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(readInitialLanguage);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors; the choice still applies for this session.
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo<LanguageContextValue>(() => {
    const dict = dictionaries[lang];
    return {
      lang,
      setLang,
      t: (key, vars) => interpolate(dict[key], vars),
      fmt: createFormatters(lang),
    };
  }, [lang, setLang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}

/** Shortcut for the translate function. */
export function useT() {
  return useLanguage().t;
}

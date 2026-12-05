import type { Macros } from '@/types';
import { useLanguage } from '@/i18n';
import { cn } from '@/lib/utils';

type MacroPart = 'protein' | 'carbs' | 'fat';

const PARTS: MacroPart[] = ['protein', 'carbs', 'fat'];

export const MACRO_TEXT: Record<MacroPart, string> = {
  protein: 'text-protein',
  carbs: 'text-carbs',
  fat: 'text-fat',
};

export const MACRO_BG: Record<MacroPart, string> = {
  protein: 'bg-protein',
  carbs: 'bg-carbs',
  fat: 'bg-fat',
};

const MACRO_STROKE: Record<MacroPart, string> = {
  protein: 'var(--color-protein)',
  carbs: 'var(--color-carbs)',
  fat: 'var(--color-fat)',
};

const SHORT_KEY = { protein: 'macro.proteinShort', carbs: 'macro.carbsShort', fat: 'macro.fatShort' } as const;
const LONG_KEY = { protein: 'macro.protein', carbs: 'macro.carbs', fat: 'macro.fat' } as const;

/** Share of energy from protein, carbs and fat (4 / 4 / 9 kcal per gram), in percent. */
export function energySplit(m: Macros): Record<MacroPart, number> {
  const p = m.protein * 4;
  const c = m.carbs * 4;
  const f = m.fat * 9;
  const sum = p + c + f;
  if (sum <= 0) return { protein: 0, carbs: 0, fat: 0 };
  return { protein: (p / sum) * 100, carbs: (c / sum) * 100, fat: (f / sum) * 100 };
}

/** Compact one-line summary: "175 kcal  P 24.3 g  C 14 g  F 1.7 g". */
export function MacroBadges({ macros, className }: { macros: Macros; className?: string }) {
  const { t, fmt } = useLanguage();
  return (
    <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 text-sm tabular-nums', className)}>
      <span className="font-semibold text-foreground">{fmt.kcal(macros.kcal)}</span>
      {PARTS.map((part) => (
        <span key={part} className="inline-flex items-center gap-1 text-muted" title={t(LONG_KEY[part])}>
          <span className={cn('font-semibold', MACRO_TEXT[part])}>{t(SHORT_KEY[part])}</span>
          {fmt.grams(macros[part])}
        </span>
      ))}
    </div>
  );
}

/** Donut chart of the energy split with kcal in the middle. */
export function MacroRing({ macros, size = 148 }: { macros: Macros; size?: number }) {
  const { t, fmt } = useLanguage();
  const split = energySplit(macros);
  const stroke = 12;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const gap = split.protein && split.carbs && split.fat ? 2 : 0;

  const visible = PARTS.filter((part) => split[part] > 0);
  const lengths = visible.map((part) => (split[part] / 100) * circumference);
  const segments = visible.map((part, i) => ({
    part,
    length: Math.max(lengths[i] - gap, 0.5),
    offset: lengths.slice(0, i).reduce((a, b) => a + b, 0),
  }));

  const label = t('macro.chartLabel', {
    protein: fmt.number(split.protein, 0),
    carbs: fmt.number(split.carbs, 0),
    fat: fmt.number(split.fat, 0),
  });

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label}>
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-subtle)" strokeWidth={stroke} />
          {segments.map((s) => (
            <circle
              key={s.part}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={MACRO_STROKE[s.part]}
              strokeWidth={stroke}
              strokeDasharray={`${s.length} ${circumference - s.length}`}
              strokeDashoffset={-s.offset}
              className="transition-all duration-200"
            />
          ))}
        </g>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-semibold tabular-nums">{fmt.number(Math.round(macros.kcal), 0)}</span>
        <span className="text-xs text-muted">{t('macro.kcal')}</span>
      </div>
    </div>
  );
}

/** Protein / carbs / fat with full labels, colored values and energy share bars. */
export function MacroList({ macros }: { macros: Macros }) {
  const { t, fmt } = useLanguage();
  const split = energySplit(macros);
  return (
    <ul className="flex w-full flex-col gap-3">
      {PARTS.map((part) => (
        <li key={part}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-muted">{t(LONG_KEY[part])}</span>
            <span className={cn('font-semibold tabular-nums', MACRO_TEXT[part])}>{fmt.grams(macros[part])}</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-subtle">
            <div
              className={cn('h-full rounded-full transition-[width] duration-200', MACRO_BG[part])}
              style={{ width: `${split[part]}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

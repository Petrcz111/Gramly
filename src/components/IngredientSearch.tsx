import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Loader2, Plus, Search } from 'lucide-react';
import type { Ingredient } from '@/types';
import { useLanguage } from '@/i18n';
import { findIngredientByOffCode, newId, saveIngredient } from '@/lib/db';
import { effectiveMacros } from '@/lib/macros';
import {
  getCachedSearch,
  MIN_QUERY_LENGTH,
  OffRateLimitError,
  productName,
  searchProducts,
  SEARCH_DEBOUNCE_MS,
  type OffProduct,
} from '@/lib/off';
import { cn, normalizeText } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MacroBadges } from './Macros';

type Props = {
  library: Ingredient[];
  onSelect: (ingredient: Ingredient) => void;
  onManual: (name: string) => void;
};

type RemoteState =
  | { query: string; status: 'done'; products: OffProduct[] }
  | { query: string; status: 'error' | 'rateLimit' };

type Option =
  | { kind: 'library'; id: string; ingredient: Ingredient }
  | { kind: 'off'; id: string; product: OffProduct }
  | { kind: 'manual'; id: string };

const MAX_LIBRARY_RESULTS = 6;

/** Autocomplete: personal library first, Open Food Facts results below. */
export function IngredientSearch({ library, onSelect, onManual }: Props) {
  const { t, lang } = useLanguage();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [remote, setRemote] = useState<RemoteState | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const trimmed = query.trim();
  const canSearch = trimmed.length >= MIN_QUERY_LENGTH;

  // Debounced Open Food Facts search; cached queries resolve without a request.
  useEffect(() => {
    if (!canSearch || getCachedSearch(trimmed)) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      searchProducts(trimmed, controller.signal)
        .then((products) => setRemote({ query: trimmed, status: 'done', products }))
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          setRemote({ query: trimmed, status: err instanceof OffRateLimitError ? 'rateLimit' : 'error' });
        });
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed, canSearch, attempt]);

  const cached = canSearch ? getCachedSearch(trimmed) : undefined;
  const remoteForQuery = remote?.query === trimmed ? remote : null;
  const offProducts = useMemo(
    () => cached ?? (remoteForQuery?.status === 'done' ? remoteForQuery.products : []),
    [cached, remoteForQuery],
  );
  const remoteStatus: 'idle' | 'loading' | 'done' | 'error' | 'rateLimit' = !canSearch
    ? 'idle'
    : cached
      ? 'done'
      : (remoteForQuery?.status ?? 'loading');

  const libraryMatches = useMemo(() => {
    const q = normalizeText(trimmed);
    if (!q) return [];
    return library
      .filter((i) => normalizeText(i.name).includes(q))
      .sort((a, b) => {
        const as = normalizeText(a.name).startsWith(q) ? 0 : 1;
        const bs = normalizeText(b.name).startsWith(q) ? 0 : 1;
        return as - bs || a.name.localeCompare(b.name);
      })
      .slice(0, MAX_LIBRARY_RESULTS);
  }, [library, trimmed]);

  const options = useMemo<Option[]>(() => {
    const savedCodes = new Set(library.map((i) => i.offCode).filter(Boolean));
    return [
      ...libraryMatches.map((ingredient) => ({ kind: 'library' as const, id: ingredient.id, ingredient })),
      ...offProducts
        .filter((p) => !savedCodes.has(p.code))
        .map((product) => ({ kind: 'off' as const, id: `off-${product.code}`, product })),
      ...(trimmed ? [{ kind: 'manual' as const, id: 'manual' }] : []),
    ];
  }, [libraryMatches, offProducts, library, trimmed]);

  const activeIndex = Math.min(active, Math.max(options.length - 1, 0));
  const showList = open && trimmed.length > 0;

  function reset() {
    setQuery('');
    setActive(0);
    setOpen(false);
  }

  async function choose(option: Option) {
    if (option.kind === 'manual') {
      onManual(trimmed);
      reset();
      return;
    }
    if (option.kind === 'library') {
      onSelect(option.ingredient);
      reset();
      return;
    }
    setSelecting(true);
    try {
      const existing = await findIngredientByOffCode(option.product.code);
      const ingredient: Ingredient = existing ?? {
        id: newId(),
        name: productName(option.product, lang),
        source: 'openfoodfacts',
        offCode: option.product.code,
        macros: option.product.macros,
      };
      if (!existing) await saveIngredient(ingredient);
      onSelect(ingredient);
      reset();
    } finally {
      setSelecting(false);
      inputRef.current?.focus();
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, options.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const option = options[activeIndex];
      if (showList && option) void choose(option);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }

  const firstOffIndex = options.findIndex((o) => o.kind === 'off');
  const libraryCount = options.filter((o) => o.kind === 'library').length;

  return (
    <div className="relative">
      <label htmlFor={`${listId}-input`} className="sr-only">
        {t('search.label')}
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
        <Input
          ref={inputRef}
          id={`${listId}-input`}
          role="combobox"
          aria-expanded={showList}
          aria-controls={`${listId}-list`}
          aria-autocomplete="list"
          aria-activedescendant={showList && options[activeIndex] ? `${listId}-${options[activeIndex].id}` : undefined}
          autoComplete="off"
          placeholder={t('search.placeholder')}
          value={query}
          disabled={selecting}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          onKeyDown={handleKeyDown}
          className="pl-9"
        />
        {(selecting || remoteStatus === 'loading') && (
          <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted" />
        )}
      </div>

      {showList && (
        <div
          className="animate-fade-in absolute inset-x-0 top-full z-30 mt-2 max-h-[min(28rem,60dvh)] overflow-y-auto rounded-[var(--radius-card)] bg-card p-2 shadow-pop"
          // Keep focus in the input while clicking options.
          onMouseDown={(e) => e.preventDefault()}
        >
          <ul id={`${listId}-list`} role="listbox" aria-label={t('search.label')}>
            {options.map((option, index) => (
              <li key={option.id} role="presentation">
                {index === 0 && libraryCount > 0 && <GroupLabel>{t('search.library')}</GroupLabel>}
                {index === firstOffIndex && <GroupLabel>{t('search.openFoodFacts')}</GroupLabel>}
                {option.kind === 'manual' && (
                  <RemoteStatus
                    status={remoteStatus}
                    hasResults={options.length > 1}
                    onRetry={() => {
                      setRemote(null);
                      setAttempt((a) => a + 1);
                    }}
                  />
                )}
                <div
                  id={`${listId}-${option.id}`}
                  role="option"
                  aria-selected={index === activeIndex}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => void choose(option)}
                  className={cn(
                    'flex min-h-11 cursor-pointer flex-col justify-center gap-0.5 rounded-[var(--radius-control)] px-3 py-2 transition-colors duration-150',
                    index === activeIndex && 'bg-subtle',
                  )}
                >
                  {option.kind === 'manual' ? (
                    <span className="inline-flex items-center gap-2 text-sm font-medium text-accent">
                      <Plus className="size-4" />
                      {t('search.addManually')}
                    </span>
                  ) : (
                    <>
                      <span className="text-sm font-medium">
                        {option.kind === 'library' ? option.ingredient.name : productName(option.product, lang)}
                      </span>
                      <MacroBadges
                        macros={option.kind === 'library' ? effectiveMacros(option.ingredient) : option.product.macros}
                        className="gap-x-2 text-xs"
                      />
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function GroupLabel({ children }: { children: string }) {
  return <div className="px-3 pt-2 pb-1 text-xs font-medium tracking-wide text-muted uppercase">{children}</div>;
}

function RemoteStatus({
  status,
  hasResults,
  onRetry,
}: {
  status: 'idle' | 'loading' | 'done' | 'error' | 'rateLimit';
  hasResults: boolean;
  onRetry: () => void;
}) {
  const { t } = useLanguage();
  let text: string | null = null;
  let tone = 'text-muted';
  if (status === 'idle') text = t('search.minChars');
  else if (status === 'loading') text = t('search.searching');
  else if (status === 'error') {
    text = t('search.error');
    tone = 'text-danger';
  } else if (status === 'rateLimit') {
    text = t('search.rateLimit');
    tone = 'text-danger';
  } else if (!hasResults) text = t('search.noResults');

  if (!text) return <div className="my-1 h-px bg-line" />;
  return (
    <div className="flex items-center justify-between gap-2 px-3 py-1" role="status">
      <p className={cn('py-2 text-sm', tone)}>{text}</p>
      {(status === 'error' || status === 'rateLimit') && (
        <Button variant="link" size="sm" onClick={onRetry}>
          {t('search.retry')}
        </Button>
      )}
    </div>
  );
}

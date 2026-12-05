import { useState, type FormEvent } from 'react';
import type { Ingredient, MacroKey, Macros } from '@/types';
import { useLanguage } from '@/i18n';
import { newId, saveIngredient } from '@/lib/db';
import { effectiveMacros } from '@/lib/macros';
import { cn, parseDecimal, toInputValue } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const FIELDS: { key: MacroKey; label: 'macro.kcal' | 'macro.protein' | 'macro.carbs' | 'macro.fat'; color?: string }[] = [
  { key: 'kcal', label: 'macro.kcal' },
  { key: 'protein', label: 'macro.protein', color: 'text-protein' },
  { key: 'carbs', label: 'macro.carbs', color: 'text-carbs' },
  { key: 'fat', label: 'macro.fat', color: 'text-fat' },
];

type Mode = { kind: 'create'; initialName: string } | { kind: 'edit'; ingredient: Ingredient };

type Props = {
  mode: Mode | null;
  onOpenChange: (open: boolean) => void;
  /** Called with the saved ingredient. */
  onSaved: (ingredient: Ingredient) => void;
};

/** Create a manual ingredient, or edit the macros of a library ingredient. */
export function IngredientDialog({ mode, onOpenChange, onSaved }: Props) {
  const { t } = useLanguage();
  return (
    <Dialog open={mode !== null} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={t('common.close')}>
        {mode && (
          <IngredientForm
            key={mode.kind === 'edit' ? mode.ingredient.id : `new-${mode.initialName}`}
            mode={mode}
            onSaved={onSaved}
            onCancel={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function sameMacros(a: Macros, b: Macros): boolean {
  return a.kcal === b.kcal && a.protein === b.protein && a.carbs === b.carbs && a.fat === b.fat;
}

function withoutOverride(ingredient: Ingredient): Ingredient {
  const copy = { ...ingredient };
  delete copy.macrosOverride;
  return copy;
}

function IngredientForm({
  mode,
  onSaved,
  onCancel,
}: {
  mode: Mode;
  onSaved: (ingredient: Ingredient) => void;
  onCancel: () => void;
}) {
  const { t, lang } = useLanguage();
  const editing = mode.kind === 'edit' ? mode.ingredient : null;
  const start = editing ? effectiveMacros(editing) : null;

  const [name, setName] = useState(editing ? editing.name : mode.kind === 'create' ? mode.initialName : '');
  const [values, setValues] = useState<Record<MacroKey, string>>({
    kcal: start ? toInputValue(start.kcal, lang) : '',
    protein: start ? toInputValue(start.protein, lang) : '',
    carbs: start ? toInputValue(start.carbs, lang) : '',
    fat: start ? toInputValue(start.fat, lang) : '',
  });
  const [submitted, setSubmitted] = useState(false);

  const parsed = Object.fromEntries(
    FIELDS.map(({ key }) => {
      const raw = values[key];
      // Empty P/C/F means 0; kcal is required.
      const n = raw.trim() === '' && key !== 'kcal' ? 0 : parseDecimal(raw);
      return [key, n];
    }),
  ) as Macros;
  const invalid = Object.fromEntries(
    FIELDS.map(({ key }) => [key, !Number.isFinite(parsed[key]) || parsed[key] < 0]),
  ) as Record<MacroKey, boolean>;
  const nameInvalid = name.trim() === '';
  const hasError = nameInvalid || Object.values(invalid).some(Boolean);

  // Only Open Food Facts ingredients keep their original values next to the override.
  const usesOverride = editing?.source === 'openfoodfacts';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (hasError) return;

    let ingredient: Ingredient;
    if (!editing) {
      ingredient = { id: newId(), name: name.trim(), source: 'manual', macros: parsed };
    } else if (usesOverride) {
      const rest = withoutOverride(editing);
      ingredient = sameMacros(parsed, editing.macros)
        ? { ...rest, name: name.trim() }
        : { ...rest, name: name.trim(), macrosOverride: parsed };
    } else {
      ingredient = { ...editing, name: name.trim(), macros: parsed };
    }

    await saveIngredient(ingredient);
    onSaved(ingredient);
  }

  async function handleReset() {
    if (!editing) return;
    const rest = withoutOverride(editing);
    await saveIngredient(rest);
    onSaved(rest);
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <DialogHeader>
        <DialogTitle>{editing ? t('ingredient.editTitle') : t('ingredient.newTitle')}</DialogTitle>
        {editing && <DialogDescription>{t('ingredient.overrideNote')}</DialogDescription>}
      </DialogHeader>

      <div className="flex flex-col gap-5">
        <div>
          <Label htmlFor="ingredient-name">{t('ingredient.name')}</Label>
          <Input
            id="ingredient-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={submitted && nameInvalid}
            autoFocus={!editing}
          />
          {submitted && nameInvalid && <p className="mt-1.5 text-sm text-danger">{t('ingredient.nameRequired')}</p>}
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-medium">{t('ingredient.per100g')}</legend>
          <div className="grid grid-cols-2 gap-3">
            {FIELDS.map(({ key, label, color }) => (
              <div key={key}>
                <Label htmlFor={`macro-${key}`} className={cn('text-xs', color ?? 'text-muted')}>
                  {t(label)}
                </Label>
                <div className="relative">
                  <Input
                    id={`macro-${key}`}
                    inputMode="decimal"
                    autoComplete="off"
                    value={values[key]}
                    onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
                    aria-invalid={submitted && invalid[key]}
                    className="pr-12 tabular-nums"
                    autoFocus={editing !== null && key === 'kcal'}
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted">
                    {key === 'kcal' ? t('macro.kcal') : t('macro.gramsUnit')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </fieldset>
      </div>

      <DialogFooter className={cn(editing?.macrosOverride && 'sm:justify-between')}>
        {editing?.macrosOverride && (
          <Button variant="ghost" onClick={handleReset}>
            {t('ingredient.reset')}
          </Button>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button variant="secondary" onClick={onCancel}>
            {t('common.cancel')}
          </Button>
          <Button type="submit">{editing ? t('common.save') : t('ingredient.add')}</Button>
        </div>
      </DialogFooter>
    </form>
  );
}

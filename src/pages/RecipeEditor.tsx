import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ArrowLeft, ImagePlus, Loader2, Minus, Plus, SlidersHorizontal, Trash2, X } from 'lucide-react';
import type { Ingredient, Recipe } from '@/types';
import { useLanguage } from '@/i18n';
import { db, newId, saveRecipe, useLiveQuery } from '@/lib/db';
import { prepareImage, useObjectUrl } from '@/lib/image';
import { calculateMacros, effectiveMacros, macrosForGrams } from '@/lib/macros';
import { cn, parseDecimal, toInputValue } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Label, Textarea } from '@/components/ui/input';
import { IngredientDialog } from '@/components/IngredientDialog';
import { IngredientSearch } from '@/components/IngredientSearch';
import { MacroList, MacroRing } from '@/components/Macros';

export function RecipeEditor() {
  const { id } = useParams();
  const { t } = useLanguage();
  const recipe = useLiveQuery(async () => (id ? ((await db.recipes.get(id)) ?? null) : null), [id]);

  if (id && recipe === undefined) {
    return <p className="py-16 text-center text-muted">{t('common.loading')}</p>;
  }
  if (id && recipe === null) {
    return (
      <div className="py-16 text-center">
        <p className="text-muted">{t('detail.notFound')}</p>
        <Button asChild variant="link" className="mt-2">
          <Link to="/">{t('detail.backToList')}</Link>
        </Button>
      </div>
    );
  }
  // Keyed so the form state starts fresh for each recipe.
  return <RecipeForm key={id ?? 'new'} initial={recipe ?? undefined} />;
}

type Row = { key: string; ingredientId: string; grams: string };

type DialogMode = { kind: 'create'; initialName: string } | { kind: 'edit'; ingredient: Ingredient };

function RecipeForm({ initial }: { initial?: Recipe }) {
  const { t, lang, fmt } = useLanguage();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const library = useLiveQuery(() => db.ingredients.toArray(), []) ?? [];

  const [name, setName] = useState(initial?.name ?? '');
  const [servings, setServings] = useState(initial?.servings ?? 1);
  const [image, setImage] = useState<Blob | undefined>(initial?.image);
  const [rows, setRows] = useState<Row[]>(
    () =>
      initial?.ingredients.map((i) => ({
        key: newId(),
        ingredientId: i.ingredientId,
        grams: toInputValue(i.grams, lang),
      })) ?? [],
  );
  const [steps, setSteps] = useState(initial?.steps ?? '');
  const [imageBusy, setImageBusy] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dialog, setDialog] = useState<DialogMode | null>(null);
  const imageUrl = useObjectUrl(image);

  const byId = new Map(library.map((i) => [i.id, i]));
  const parsedRows = rows.map((r) => ({ ingredientId: r.ingredientId, grams: parseDecimal(r.grams) }));
  const { perServing } = calculateMacros({ servings, ingredients: parsedRows }, library);
  const nameInvalid = name.trim() === '';
  const backTo = initial ? `/recipe/${initial.id}` : '/';

  function addIngredient(ingredient: Ingredient) {
    setRows((r) => [...r, { key: newId(), ingredientId: ingredient.id, grams: '100' }]);
  }

  async function handleImage(file: File | undefined) {
    if (!file) return;
    setImageBusy(true);
    setImageError(false);
    try {
      setImage(await prepareImage(file));
    } catch {
      setImageError(true);
    } finally {
      setImageBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (nameInvalid) return;
    setSaving(true);
    const now = Date.now();
    const recipe: Recipe = {
      id: initial?.id ?? newId(),
      name: name.trim(),
      image,
      servings: Math.max(1, Math.round(servings)),
      ingredients: parsedRows
        .filter((r) => Number.isFinite(r.grams) && r.grams > 0)
        .map((r) => ({ ingredientId: r.ingredientId, grams: r.grams })),
      steps: steps.trim(),
      createdAt: initial?.createdAt ?? now,
      updatedAt: now,
    };
    try {
      await saveRecipe(recipe);
      navigate(`/recipe/${recipe.id}`, { replace: true });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
    <form onSubmit={handleSubmit} noValidate>
      <div className="mb-4">
        <Button asChild variant="ghost" className="-ml-3">
          <Link to={backTo}>
            <ArrowLeft />
            {t('common.back')}
          </Link>
        </Button>
      </div>
      <h1 className="mb-6 text-2xl sm:text-3xl">{initial ? t('editor.editTitle') : t('editor.newTitle')}</h1>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-6">
          <Card className="flex flex-col gap-5 p-5 sm:p-6">
            <div>
              <Label htmlFor="recipe-name">{t('editor.name')}</Label>
              <Input
                id="recipe-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('editor.namePlaceholder')}
                aria-invalid={submitted && nameInvalid}
                autoFocus={!initial}
              />
              {submitted && nameInvalid && <p className="mt-1.5 text-sm text-danger">{t('editor.nameRequired')}</p>}
            </div>

            <div>
              <Label htmlFor="recipe-servings">{t('editor.servings')}</Label>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="icon"
                  onClick={() => setServings((s) => Math.max(1, s - 1))}
                  disabled={servings <= 1}
                  aria-label={t('editor.servingsLess')}
                >
                  <Minus />
                </Button>
                <Input
                  id="recipe-servings"
                  inputMode="numeric"
                  value={String(servings)}
                  onChange={(e) => {
                    const n = parseInt(e.target.value, 10);
                    setServings(Number.isFinite(n) ? Math.min(Math.max(n, 1), 99) : 1);
                  }}
                  className="w-16 text-center tabular-nums"
                />
                <Button
                  variant="secondary"
                  size="icon"
                  onClick={() => setServings((s) => Math.min(99, s + 1))}
                  aria-label={t('editor.servingsMore')}
                >
                  <Plus />
                </Button>
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-sm font-medium">{t('editor.image')}</span>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="sr-only"
                id="recipe-image"
                onChange={(e) => void handleImage(e.target.files?.[0])}
              />
              {image && imageUrl ? (
                <div className="relative overflow-hidden rounded-[var(--radius-control)]">
                  <img src={imageUrl} alt={name} className="aspect-[16/10] w-full object-cover" />
                  <div className="absolute right-2 bottom-2 flex gap-2">
                    <Button variant="secondary" onClick={() => fileRef.current?.click()} disabled={imageBusy}>
                      {imageBusy ? <Loader2 className="animate-spin" /> : <ImagePlus />}
                      {t('editor.changeImage')}
                    </Button>
                    <Button
                      variant="secondary"
                      size="icon"
                      onClick={() => setImage(undefined)}
                      aria-label={t('editor.removeImage')}
                      title={t('editor.removeImage')}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={imageBusy}
                  className="flex aspect-[16/7] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-[var(--radius-control)] bg-subtle text-muted transition-colors duration-150 hover:bg-line/60 hover:text-foreground"
                >
                  {imageBusy ? <Loader2 className="size-6 animate-spin" /> : <ImagePlus className="size-6" />}
                  <span className="text-sm font-medium">{t('editor.addImage')}</span>
                </button>
              )}
              {imageError && <p className="mt-1.5 text-sm text-danger">{t('editor.imageError')}</p>}
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="mb-4 text-lg">{t('editor.ingredients')}</h2>

            {rows.length === 0 ? (
              <p className="mb-4 text-sm text-muted">{t('editor.noIngredients')}</p>
            ) : (
              <ul className="mb-4 divide-y divide-line">
                {rows.map((row) => {
                  const ingredient = byId.get(row.ingredientId);
                  const grams = parseDecimal(row.grams);
                  const gramsInvalid = !Number.isFinite(grams) || grams <= 0;
                  const kcal =
                    ingredient && !gramsInvalid ? macrosForGrams(effectiveMacros(ingredient), grams).kcal : 0;
                  return (
                    <li key={row.key} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
                      <div className="min-w-0 flex-1 basis-40">
                        <p className={cn('truncate font-medium', !ingredient && 'text-muted')}>
                          {ingredient?.name ?? t('detail.unknownIngredient')}
                        </p>
                        <p className="text-xs text-muted tabular-nums">
                          {fmt.kcal(kcal)}
                          {ingredient?.macrosOverride && (
                            <span className="ml-2 rounded bg-accent-soft px-1.5 py-0.5 text-accent">
                              {t('editor.edited')}
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className="relative w-24">
                          <Input
                            inputMode="decimal"
                            autoComplete="off"
                            aria-label={t('editor.grams')}
                            value={row.grams}
                            aria-invalid={gramsInvalid}
                            onChange={(e) =>
                              setRows((rs) => rs.map((r) => (r.key === row.key ? { ...r, grams: e.target.value } : r)))
                            }
                            className="pr-7 text-right tabular-nums"
                          />
                          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted">
                            {t('macro.gramsUnit')}
                          </span>
                        </div>
                        {ingredient && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setDialog({ kind: 'edit', ingredient })}
                            aria-label={t('editor.editMacros')}
                            title={t('editor.editMacros')}
                          >
                            <SlidersHorizontal />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setRows((rs) => rs.filter((r) => r.key !== row.key))}
                          aria-label={t('editor.removeIngredient')}
                          title={t('editor.removeIngredient')}
                        >
                          <X />
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <IngredientSearch
              library={library}
              onSelect={addIngredient}
              onManual={(initialName) => setDialog({ kind: 'create', initialName })}
            />
          </Card>

          <Card className="p-5 sm:p-6">
            <Label htmlFor="recipe-steps" className="mb-4 text-lg font-semibold">
              {t('editor.steps')}
            </Label>
            <Textarea
              id="recipe-steps"
              value={steps}
              onChange={(e) => setSteps(e.target.value)}
              placeholder={t('editor.stepsPlaceholder')}
              rows={8}
            />
          </Card>
        </div>

        <aside>
          <Card className="flex flex-col items-center gap-6 p-6 lg:sticky lg:top-20">
            <p className="text-sm font-medium text-muted">{t('editor.preview')}</p>
            <MacroRing macros={perServing} size={132} />
            <MacroList macros={perServing} />
            <div className="flex w-full flex-col gap-2 border-t border-line pt-5">
              <Button type="submit" disabled={saving} className="w-full">
                {saving && <Loader2 className="animate-spin" />}
                {saving ? t('editor.saving') : t('common.save')}
              </Button>
              <Button variant="ghost" className="w-full" onClick={() => navigate(backTo)}>
                {t('common.cancel')}
              </Button>
            </div>
          </Card>
        </aside>
      </div>
    </form>

      <IngredientDialog
        mode={dialog}
        onOpenChange={(open) => !open && setDialog(null)}
        onSaved={(ingredient) => {
          if (dialog?.kind === 'create') addIngredient(ingredient);
          setDialog(null);
        }}
      />
    </>
  );
}

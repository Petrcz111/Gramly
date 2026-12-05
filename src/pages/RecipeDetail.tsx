import { Link, useNavigate, useParams } from 'react-router';
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import type { Ingredient, Recipe } from '@/types';
import { useLanguage } from '@/i18n';
import { db, deleteRecipe, useLiveQuery } from '@/lib/db';
import { calculateMacros, effectiveMacros, macrosForGrams } from '@/lib/macros';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { MacroBadges, MacroList, MacroRing } from '@/components/Macros';
import { RecipeImage } from '@/components/RecipeImage';

export function RecipeDetail() {
  const { id = '' } = useParams();
  const { t } = useLanguage();
  const recipe = useLiveQuery(async () => (await db.recipes.get(id)) ?? null, [id]);
  const ingredients = useLiveQuery(() => db.ingredients.toArray(), []);

  if (recipe === undefined || ingredients === undefined) {
    return <p className="py-16 text-center text-muted">{t('common.loading')}</p>;
  }
  if (recipe === null) {
    return (
      <div className="py-16 text-center">
        <p className="text-muted">{t('detail.notFound')}</p>
        <Button asChild variant="link" className="mt-2">
          <Link to="/">{t('detail.backToList')}</Link>
        </Button>
      </div>
    );
  }
  return <RecipeView recipe={recipe} ingredients={ingredients} />;
}

function RecipeView({ recipe, ingredients }: { recipe: Recipe; ingredients: Ingredient[] }) {
  const { t, fmt } = useLanguage();
  const navigate = useNavigate();
  const { perServing, total } = calculateMacros(recipe, ingredients);
  const byId = new Map(ingredients.map((i) => [i.id, i]));
  const steps = recipe.steps
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

  async function handleDelete() {
    await deleteRecipe(recipe.id);
    navigate('/', { replace: true });
  }

  return (
    <article>
      <div className="mb-4 flex items-center justify-between gap-2">
        <Button asChild variant="ghost" className="-ml-3">
          <Link to="/">
            <ArrowLeft />
            {t('common.back')}
          </Link>
        </Button>
        <div className="flex gap-1">
          <Button asChild variant="ghost">
            <Link to={`/recipe/${recipe.id}/edit`}>
              <Pencil />
              <span className="hidden sm:inline">{t('common.edit')}</span>
              <span className="sr-only sm:hidden">{t('common.edit')}</span>
            </Link>
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="dangerGhost">
                <Trash2 />
                <span className="hidden sm:inline">{t('common.delete')}</span>
                <span className="sr-only sm:hidden">{t('common.delete')}</span>
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogTitle>{t('detail.deleteTitle')}</AlertDialogTitle>
              <AlertDialogDescription>{t('detail.deleteText', { name: recipe.name })}</AlertDialogDescription>
              <AlertDialogFooter>
                <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                <AlertDialogAction onClick={() => void handleDelete()}>{t('common.delete')}</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      {recipe.image && (
        <RecipeImage
          image={recipe.image}
          alt={recipe.name}
          className="mb-6 aspect-[16/10] w-full rounded-[var(--radius-card)] sm:aspect-[16/8]"
        />
      )}

      <h1 className="text-3xl leading-tight sm:text-4xl">{recipe.name}</h1>
      <p className="mt-2 text-muted">{t('detail.servings', { n: recipe.servings })}</p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="order-2 flex flex-col gap-10 lg:order-1">
          <section>
            <h2 className="mb-4 text-xl">{t('detail.ingredients')}</h2>
            {recipe.ingredients.length === 0 ? (
              <p className="text-muted">{t('detail.noIngredients')}</p>
            ) : (
              <ul className="divide-y divide-line">
                {recipe.ingredients.map((item, index) => {
                  const ingredient = byId.get(item.ingredientId);
                  const kcal = ingredient ? macrosForGrams(effectiveMacros(ingredient), item.grams).kcal : 0;
                  return (
                    <li key={`${item.ingredientId}-${index}`} className="flex items-baseline justify-between gap-4 py-3">
                      <span className={ingredient ? '' : 'text-muted'}>
                        {ingredient?.name ?? t('detail.unknownIngredient')}
                      </span>
                      <span className="shrink-0 text-right tabular-nums">
                        <span className="font-medium">{fmt.grams(item.grams)}</span>
                        <span className="ml-3 text-sm text-muted">{fmt.kcal(kcal)}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section>
            <h2 className="mb-4 text-xl">{t('detail.steps')}</h2>
            {steps.length === 0 ? (
              <p className="text-muted">{t('detail.noSteps')}</p>
            ) : (
              <ol className="flex flex-col gap-4">
                {steps.map((step, index) => (
                  <li key={index} className="flex gap-4">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent tabular-nums">
                      {index + 1}
                    </span>
                    <p className="pt-0.5 leading-relaxed whitespace-pre-line">{step}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <aside className="order-1 lg:order-2">
          <Card className="flex flex-col items-center gap-6 p-6 lg:sticky lg:top-20">
            <div className="text-center">
              <p className="text-sm font-medium text-muted">{t('macro.perServing')}</p>
            </div>
            <MacroRing macros={perServing} />
            <MacroList macros={perServing} />
            <div className="w-full border-t border-line pt-4">
              <p className="mb-2 text-sm font-medium text-muted">{t('macro.total')}</p>
              <MacroBadges macros={total} />
            </div>
          </Card>
        </aside>
      </div>
    </article>
  );
}

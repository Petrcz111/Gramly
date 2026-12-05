import { Link } from 'react-router';
import { Plus } from 'lucide-react';
import { useLanguage } from '@/i18n';
import { db, useLiveQuery } from '@/lib/db';
import { calculateMacros } from '@/lib/macros';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { MacroBadges } from '@/components/Macros';
import { RecipeImage } from '@/components/RecipeImage';

export function RecipeList() {
  const { t } = useLanguage();
  const recipes = useLiveQuery(() => db.recipes.orderBy('updatedAt').reverse().toArray(), []);
  const ingredients = useLiveQuery(() => db.ingredients.toArray(), []);

  if (!recipes || !ingredients) {
    return <p className="py-16 text-center text-muted">{t('common.loading')}</p>;
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl">{t('list.title')}</h1>
        {recipes.length > 0 && (
          <Button asChild>
            <Link to="/recipe/new">
              <Plus />
              {t('list.new')}
            </Link>
          </Button>
        )}
      </div>

      {recipes.length === 0 ? (
        <Card className="flex flex-col items-center px-6 py-16 text-center">
          <h2 className="text-lg">{t('list.emptyTitle')}</h2>
          <p className="mt-2 max-w-sm text-muted">{t('list.emptyText')}</p>
          <Button asChild className="mt-6">
            <Link to="/recipe/new">
              <Plus />
              {t('list.new')}
            </Link>
          </Button>
        </Card>
      ) : (
        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {recipes.map((recipe) => {
            const { perServing } = calculateMacros(recipe, ingredients);
            return (
              <li key={recipe.id}>
                <Link
                  to={`/recipe/${recipe.id}`}
                  className="group block h-full overflow-hidden rounded-[var(--radius-card)] bg-card shadow-card transition-shadow duration-200 hover:shadow-pop"
                >
                  <div className="aspect-[4/3] overflow-hidden">
                    <RecipeImage
                      image={recipe.image}
                      alt={recipe.name}
                      placeholderLabel={t('list.noImage')}
                      className="size-full transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                  </div>
                  <div className="p-4">
                    <h2 className="line-clamp-2 text-base">{recipe.name}</h2>
                    <MacroBadges macros={perServing} className="mt-2" />
                    <p className="mt-1 text-xs text-muted">{t('macro.perServing')}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

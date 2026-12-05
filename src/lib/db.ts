import Dexie, { liveQuery, type EntityTable } from 'dexie';
import { useEffect, useState } from 'react';
import type { Ingredient, Recipe } from '@/types';

export const db = new Dexie('gramly') as Dexie & {
  recipes: EntityTable<Recipe, 'id'>;
  ingredients: EntityTable<Ingredient, 'id'>;
};

db.version(1).stores({
  recipes: 'id, name, updatedAt',
  ingredients: 'id, name, offCode',
});

export function newId(): string {
  return crypto.randomUUID();
}

/**
 * Subscribes to a Dexie query and re-renders when the data changes.
 * Returns `undefined` while loading.
 */
export function useLiveQuery<T>(query: () => Promise<T> | T, deps: readonly unknown[]): T | undefined {
  const [state, setState] = useState<{ value: T | undefined; key: readonly unknown[] }>({
    value: undefined,
    key: deps,
  });

  useEffect(() => {
    const subscription = liveQuery(query).subscribe({
      next: (value) => setState({ value, key: deps }),
      error: (err: unknown) => console.error(err),
    });
    return () => subscription.unsubscribe();
    // The caller controls re-subscription through `deps`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  const sameKey = state.key.length === deps.length && state.key.every((v, i) => Object.is(v, deps[i]));
  return sameKey ? state.value : undefined;
}

export async function saveRecipe(recipe: Recipe): Promise<void> {
  await db.recipes.put(recipe);
}

export async function deleteRecipe(id: string): Promise<void> {
  await db.recipes.delete(id);
}

export async function saveIngredient(ingredient: Ingredient): Promise<void> {
  await db.ingredients.put(ingredient);
}

/** Returns the library ingredient saved for an Open Food Facts product, if any. */
export async function findIngredientByOffCode(code: string): Promise<Ingredient | undefined> {
  return db.ingredients.where('offCode').equals(code).first();
}

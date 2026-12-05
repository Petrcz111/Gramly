import type { Ingredient, Macros, Recipe } from '@/types';

export const ZERO_MACROS: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0 };

export type MacroResult = {
  total: Macros;
  perServing: Macros;
  totalGrams: number;
};

/** The macros that apply to an ingredient: the manual override if present. */
export function effectiveMacros(ingredient: Ingredient): Macros {
  return ingredient.macrosOverride ?? ingredient.macros;
}

/** Macros for a given amount of an ingredient. */
export function macrosForGrams(per100: Macros, grams: number): Macros {
  const f = grams / 100;
  return {
    kcal: per100.kcal * f,
    protein: per100.protein * f,
    carbs: per100.carbs * f,
    fat: per100.fat * f,
  };
}

function add(a: Macros, b: Macros): Macros {
  return {
    kcal: a.kcal + b.kcal,
    protein: a.protein + b.protein,
    carbs: a.carbs + b.carbs,
    fat: a.fat + b.fat,
  };
}

function divide(m: Macros, by: number): Macros {
  return { kcal: m.kcal / by, protein: m.protein / by, carbs: m.carbs / by, fat: m.fat / by };
}

/**
 * Pure macro calculation. Values are not rounded; round only when displaying.
 * Ingredients missing from the library are skipped. Servings below 1 count as 1.
 */
export function calculateMacros(
  recipe: Pick<Recipe, 'servings' | 'ingredients'>,
  ingredients: readonly Ingredient[],
): MacroResult {
  const byId = new Map(ingredients.map((i) => [i.id, i]));
  let total = ZERO_MACROS;
  let totalGrams = 0;

  for (const item of recipe.ingredients) {
    const ingredient = byId.get(item.ingredientId);
    const grams = Number.isFinite(item.grams) && item.grams > 0 ? item.grams : 0;
    if (!ingredient || grams === 0) continue;
    total = add(total, macrosForGrams(effectiveMacros(ingredient), grams));
    totalGrams += grams;
  }

  const servings = Number.isFinite(recipe.servings) && recipe.servings >= 1 ? recipe.servings : 1;
  return { total, perServing: divide(total, servings), totalGrams };
}

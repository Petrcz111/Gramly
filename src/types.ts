/** Nutrition values per 100 g. */
export type Macros = { kcal: number; protein: number; carbs: number; fat: number };

export type MacroKey = keyof Macros;

export type Ingredient = {
  id: string;
  name: string;
  source: 'openfoodfacts' | 'manual';
  offCode?: string;
  macros: Macros;
  /** Manual edit, takes precedence over `macros`. */
  macrosOverride?: Macros;
};

export type RecipeIngredient = { ingredientId: string; grams: number };

export type Recipe = {
  id: string;
  name: string;
  image?: Blob;
  servings: number;
  ingredients: RecipeIngredient[];
  steps: string;
  createdAt: number;
  updatedAt: number;
};

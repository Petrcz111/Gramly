import { describe, expect, it } from 'vitest';
import type { Ingredient } from '@/types';
import { calculateMacros, effectiveMacros } from './macros';

const chicken: Ingredient = {
  id: 'chicken',
  name: 'Chicken breast',
  source: 'manual',
  macros: { kcal: 110, protein: 23, carbs: 0, fat: 1.5 },
};

const rice: Ingredient = {
  id: 'rice',
  name: 'Rice',
  source: 'manual',
  macros: { kcal: 130, protein: 2.6, carbs: 28, fat: 0.4 },
};

const round1 = (n: number) => Math.round(n * 10) / 10;

describe('calculateMacros', () => {
  it('matches the reference case', () => {
    const result = calculateMacros(
      {
        servings: 2,
        ingredients: [
          { ingredientId: 'chicken', grams: 200 },
          { ingredientId: 'rice', grams: 100 },
        ],
      },
      [chicken, rice],
    );

    expect(Math.round(result.perServing.kcal)).toBe(175);
    expect(round1(result.perServing.protein)).toBe(24.3);
    expect(round1(result.perServing.carbs)).toBe(14);
    expect(round1(result.perServing.fat)).toBe(1.7);

    expect(result.total.kcal).toBeCloseTo(350);
    expect(result.total.protein).toBeCloseTo(48.6);
    expect(result.totalGrams).toBe(300);
  });

  it('prefers macrosOverride over macros', () => {
    const overridden: Ingredient = {
      ...rice,
      macrosOverride: { kcal: 100, protein: 2, carbs: 20, fat: 1 },
    };
    expect(effectiveMacros(overridden).kcal).toBe(100);

    const result = calculateMacros(
      { servings: 1, ingredients: [{ ingredientId: 'rice', grams: 200 }] },
      [overridden],
    );
    expect(result.total).toEqual({ kcal: 200, protein: 4, carbs: 40, fat: 2 });
  });

  it('returns zeros for an empty recipe', () => {
    const result = calculateMacros({ servings: 4, ingredients: [] }, []);
    expect(result.total).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
    expect(result.perServing).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
  });

  it('skips ingredients missing from the library and invalid amounts', () => {
    const result = calculateMacros(
      {
        servings: 1,
        ingredients: [
          { ingredientId: 'missing', grams: 100 },
          { ingredientId: 'chicken', grams: -50 },
          { ingredientId: 'chicken', grams: Number.NaN },
          { ingredientId: 'rice', grams: 100 },
        ],
      },
      [chicken, rice],
    );
    expect(result.total.kcal).toBeCloseTo(130);
    expect(result.totalGrams).toBe(100);
  });

  it('treats invalid servings as 1', () => {
    const result = calculateMacros(
      { servings: 0, ingredients: [{ ingredientId: 'rice', grams: 100 }] },
      [rice],
    );
    expect(result.perServing.kcal).toBeCloseTo(130);
  });

  it('does not round values', () => {
    const result = calculateMacros(
      { servings: 3, ingredients: [{ ingredientId: 'rice', grams: 100 }] },
      [rice],
    );
    expect(result.perServing.kcal).toBeCloseTo(43.3333, 3);
  });
});

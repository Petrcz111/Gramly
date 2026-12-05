import { describe, expect, it } from 'vitest';
import { extractProducts, parseProduct, productName } from './off';

describe('extractProducts', () => {
  it('reads hits and products', () => {
    expect(extractProducts({ hits: [{ code: '1' }] })).toEqual([{ code: '1' }]);
    expect(extractProducts({ products: [{ code: '2' }] })).toEqual([{ code: '2' }]);
    expect(extractProducts(null)).toEqual([]);
    expect(extractProducts({ error: 'x' })).toEqual([]);
  });
});

describe('parseProduct', () => {
  it('parses a complete product', () => {
    const p = parseProduct({
      code: '123',
      product_name: 'Rice',
      product_name_cs: 'Rýže',
      nutriments: {
        'energy-kcal_100g': 130,
        proteins_100g: 2.6,
        carbohydrates_100g: '28',
        fat_100g: 0.4,
      },
    });
    expect(p).toEqual({
      code: '123',
      names: { cs: 'Rýže', en: undefined, default: 'Rice' },
      macros: { kcal: 130, protein: 2.6, carbs: 28, fat: 0.4 },
    });
  });

  it('hides products without macros', () => {
    expect(parseProduct({ code: '1', product_name: 'X', nutriments: {} })).toBeNull();
    expect(parseProduct({ code: '1', product_name: 'X' })).toBeNull();
    expect(
      parseProduct({ code: '1', product_name: 'X', nutriments: { proteins_100g: 3 } }),
    ).toBeNull();
    expect(
      parseProduct({ code: '1', product_name: 'X', nutriments: { 'energy-kcal_100g': 50 } }),
    ).toBeNull();
  });

  it('treats missing individual macros as 0', () => {
    const p = parseProduct({
      code: '1',
      product_name: 'Oil',
      nutriments: { 'energy-kcal_100g': 884, fat_100g: 100 },
    });
    expect(p?.macros).toEqual({ kcal: 884, protein: 0, carbs: 0, fat: 100 });
  });

  it('hides products without a name', () => {
    expect(
      parseProduct({ code: '1', nutriments: { 'energy-kcal_100g': 50, fat_100g: 1 } }),
    ).toBeNull();
  });
});

describe('productName', () => {
  const product = {
    code: '1',
    names: { cs: 'Rýže', default: 'Rice basmati' },
    macros: { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  };

  it('uses the current language and falls back to product_name', () => {
    expect(productName(product, 'cs')).toBe('Rýže');
    expect(productName(product, 'en')).toBe('Rice basmati');
  });
});

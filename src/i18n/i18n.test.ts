import { describe, expect, it } from 'vitest';
import { cs } from './cs';
import { en } from './en';
import { createFormatters, detectLanguage, interpolate } from './index';

describe('i18n', () => {
  it('has the same keys in cs and en', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(cs).sort());
  });

  it('detects the language', () => {
    expect(detectLanguage(null, 'cs-CZ')).toBe('cs');
    expect(detectLanguage(null, 'cs')).toBe('cs');
    expect(detectLanguage(null, 'de-DE')).toBe('en');
    expect(detectLanguage(null, undefined)).toBe('en');
    expect(detectLanguage('en', 'cs-CZ')).toBe('en');
  });

  it('interpolates placeholders', () => {
    expect(interpolate('Porce: {n}', { n: 2 })).toBe('Porce: 2');
    expect(interpolate('{missing}', {})).toBe('{missing}');
  });

  it('formats numbers per language', () => {
    const csFmt = createFormatters('cs');
    const enFmt = createFormatters('en');
    expect(csFmt.grams(24.3)).toBe('24,3\u00a0g');
    expect(enFmt.grams(24.3)).toBe('24.3\u00a0g');
    expect(csFmt.grams(14)).toBe('14\u00a0g');
    expect(enFmt.grams(1.66)).toBe('1.7\u00a0g');
    expect(enFmt.kcal(174.6)).toBe('175\u00a0kcal');
  });
});

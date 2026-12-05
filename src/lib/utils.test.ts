import { describe, expect, it } from 'vitest';
import { normalizeText, parseDecimal, toInputValue } from './utils';

describe('parseDecimal', () => {
  it('accepts dot and comma', () => {
    expect(parseDecimal('24.3')).toBe(24.3);
    expect(parseDecimal('24,3')).toBe(24.3);
    expect(parseDecimal(' 200 ')).toBe(200);
  });

  it('rejects invalid input', () => {
    expect(parseDecimal('')).toBeNaN();
    expect(parseDecimal('abc')).toBeNaN();
    expect(parseDecimal('.')).toBeNaN();
  });
});

describe('toInputValue', () => {
  it('uses the decimal separator of the language', () => {
    expect(toInputValue(1.5, 'cs')).toBe('1,5');
    expect(toInputValue(1.5, 'en')).toBe('1.5');
    expect(toInputValue(1 / 3, 'en')).toBe('0.33');
  });
});

describe('normalizeText', () => {
  it('ignores case and diacritics', () => {
    expect(normalizeText('Kuřecí Prsa')).toBe('kureci prsa');
  });
});

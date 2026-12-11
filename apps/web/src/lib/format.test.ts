import { describe, expect, it } from 'vitest';
import {
  formatChange,
  formatDay,
  formatFrequency,
  formatMoney,
  formatMonth,
  formatQuantity,
  formatRelative,
  joinNames,
} from './format';

describe('formato', () => {
  it('dinero y cantidades a la española', () => {
    expect(formatMoney(4380).replace(/\s/g, ' ')).toBe('43,80 €');
    expect(formatMoney(123456).replace(/\s/g, ' ')).toMatch(/^1\.?234,56 €$/);
    expect(formatQuantity(1.5, 'kg')).toBe('1,5 kg');
    expect(formatQuantity(2, null)).toBe('2');
  });

  it('meses y dias', () => {
    expect(formatMonth('2026-12')).toBe('Diciembre 2026');
    expect(formatDay('2026-12-09')).toBe('mié 9 dic');
    expect(formatFrequency(1)).toBe('Cada mes');
    expect(formatFrequency(3)).toBe('Cada 3 meses');
    expect(formatFrequency(12)).toBe('Cada año');
  });

  it('tiempo relativo', () => {
    const now = new Date(2026, 11, 9, 20, 0);
    expect(formatRelative(new Date(2026, 11, 9, 19, 59, 40).toISOString(), now)).toBe('ahora');
    expect(formatRelative(new Date(2026, 11, 9, 19, 30).toISOString(), now)).toBe('hace 30 min');
    expect(formatRelative(new Date(2026, 11, 9, 17, 0).toISOString(), now)).toBe('hace 3 h');
    expect(formatRelative(new Date(2026, 11, 8, 22, 0).toISOString(), now)).toBe('ayer');
    expect(formatRelative(new Date(2026, 11, 3, 10, 0).toISOString(), now)).toBe('3 dic');
  });

  it('variacion y listas de nombres', () => {
    expect(formatChange(10800, 10000)).toBe('+8 %');
    expect(formatChange(8800, 10000)).toBe('−12 %');
    expect(formatChange(100, 100)).toBe('igual');
    expect(formatChange(100, 0)).toBeNull();
    expect(joinNames(['Ana'])).toBe('Ana');
    expect(joinNames(['Ana', 'Rober'])).toBe('Ana y Rober');
    expect(joinNames(['Ana', 'Lu', 'Rober'])).toBe('Ana, Lu y Rober');
  });
});

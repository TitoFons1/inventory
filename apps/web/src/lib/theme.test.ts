import { afterEach, describe, expect, it } from 'vitest';
import {
  applyAutoNight,
  applyTheme,
  effectiveTheme,
  isNightHour,
  storedAutoNight,
  storedTheme,
} from './theme';

const at = (hour: number, minute = 0) => new Date(2026, 11, 11, hour, minute);

describe('modo noche', () => {
  afterEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('cuenta como noche de 22:00 a 6:59', () => {
    expect(isNightHour(at(21, 59))).toBe(false);
    expect(isNightHour(at(22))).toBe(true);
    expect(isNightHour(at(0, 30))).toBe(true);
    expect(isNightHour(at(6, 59))).toBe(true);
    expect(isNightHour(at(7))).toBe(false);
  });

  it('solo fuerza la noche si está activada la automática y es de noche', () => {
    expect(effectiveTheme('light', false, at(23))).toBe('light');
    expect(effectiveTheme('light', true, at(23))).toBe('night');
    expect(effectiveTheme('dark', true, at(12))).toBe('dark');
    expect(effectiveTheme('system', true, at(12))).toBe('system');
    expect(effectiveTheme('night', false, at(12))).toBe('night');
  });

  it('guarda el tema y lo pinta en <html>', () => {
    applyTheme('night');
    expect(storedTheme()).toBe('night');
    expect(document.documentElement.dataset.theme).toBe('night');
    applyTheme('system');
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
  });

  it('recuerda la noche automática y descarta valores raros', () => {
    applyAutoNight(true);
    expect(storedAutoNight()).toBe(true);
    localStorage.setItem('piso-theme', 'violeta');
    expect(storedTheme()).toBe('system');
  });
});

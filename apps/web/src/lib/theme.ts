/**
 * Temas: `system` sigue al sistema (claro/oscuro); `light`, `dark` y `night` se fuerzan con
 * <html data-theme>. El modo noche es un oscuro calido (arena y ocre, sin luz azul) para usar la
 * app con poca luz. Con «noche automática» se activa solo entre NIGHT_START y NIGHT_END.
 */
export type Theme = 'system' | 'light' | 'dark' | 'night';
export type EffectiveTheme = Exclude<Theme, 'system'> | 'system';

const THEME_KEY = 'piso-theme';
const AUTO_NIGHT_KEY = 'piso-night-auto';
const THEMES: readonly Theme[] = ['system', 'light', 'dark', 'night'];

export const NIGHT_START = 22;
export const NIGHT_END = 7;

/** Color de la barra del navegador/sistema para cada tema forzado. */
const THEME_COLOR: Record<Exclude<Theme, 'system'>, string> = {
  light: '#00508F',
  dark: '#0c1823',
  night: '#100c08',
};

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* sin almacenamiento: el tema funciona igual en esta sesion */
  }
}

export function storedTheme(): Theme {
  const stored = read(THEME_KEY);
  return THEMES.includes(stored as Theme) ? (stored as Theme) : 'system';
}

export function storedAutoNight(): boolean {
  return read(AUTO_NIGHT_KEY) === '1';
}

/** De 22:00 a 6:59 (cruza la medianoche). */
export function isNightHour(date: Date): boolean {
  const hour = date.getHours();
  return hour >= NIGHT_START || hour < NIGHT_END;
}

/** Tema que toca pintar ahora mismo. */
export function effectiveTheme(theme: Theme, autoNight: boolean, now = new Date()): EffectiveTheme {
  if (autoNight && isNightHour(now)) return 'night';
  return theme;
}

let painted = false;

function paint(theme: EffectiveTheme) {
  const root = document.documentElement;
  if (root.getAttribute('data-theme') === (theme === 'system' ? null : theme)) {
    painted = true;
    return;
  }
  // Fundido suave al cambiar de tema, pero nunca en el primer pintado (evita un destello).
  if (painted) {
    root.classList.add('theme-fade');
    window.setTimeout(() => root.classList.remove('theme-fade'), 450);
  }
  painted = true;
  if (theme === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', theme);

  // Las <meta name="theme-color"> llevan media queries para el modo del sistema; con un tema
  // forzado, todas pasan a su color para que la barra del movil no desentone.
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    meta.dataset.original ??= meta.content;
    meta.content = theme === 'system' ? meta.dataset.original : THEME_COLOR[theme];
  });
}

/** Pinta el tema guardado (y el modo noche si toca por la hora). */
export function applyStoredTheme() {
  paint(effectiveTheme(storedTheme(), storedAutoNight()));
}

export function applyTheme(theme: Theme) {
  write(THEME_KEY, theme);
  applyStoredTheme();
}

export function applyAutoNight(enabled: boolean) {
  write(AUTO_NIGHT_KEY, enabled ? '1' : '0');
  applyStoredTheme();
}

/** Revisa cada minuto y al volver a la app si hay que entrar o salir del modo noche. */
export function startThemeClock() {
  const tick = () => applyStoredTheme();
  window.setInterval(tick, 60_000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') tick();
  });
}

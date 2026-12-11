/**
 * Identificador de esta pestaña. Viaja en cada peticion (`x-client-id`) y vuelve en los avisos
 * de tiempo real: asi una pestaña no se refresca por sus propios cambios, pero el movil de la
 * misma persona si se entera de lo que hizo en el ordenador.
 */
export const CLIENT_ID =
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `c-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;

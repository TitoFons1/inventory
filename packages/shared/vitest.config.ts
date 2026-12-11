import { defineConfig } from 'vitest/config';

// La cobertura (con su umbral) se configura en la raiz: es global en Vitest.
export default defineConfig({
  test: { name: 'shared', environment: 'node' },
});

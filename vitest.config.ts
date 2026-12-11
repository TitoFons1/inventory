import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: ['apps/api', 'apps/web', 'packages/shared'],
    coverage: {
      provider: 'v8',
      // El dinero, los saldos, las facturas por mes y las reglas del inventario son donde estan
      // los errores caros. El resto se vigila con los tests de API y de componentes.
      include: [
        'packages/shared/src/money.ts',
        'packages/shared/src/balances.ts',
        'packages/shared/src/months.ts',
        'packages/shared/src/inventory.ts',
      ],
      reporter: ['text'],
      thresholds: { statements: 95, branches: 90, functions: 95, lines: 95 },
    },
  },
});

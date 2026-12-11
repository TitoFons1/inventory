import { defineConfig } from 'tsup';

// El paquete compartido se publica como TypeScript, asi que lo empaquetamos dentro del build.
export default defineConfig({
  // El segundo punto de entrada es la herramienta de administracion: dentro del contenedor solo
  // existe el build, asi que `node dist/reset-password.js` funciona sin tsx ni fuentes.
  entry: { server: 'src/server.ts', 'reset-password': 'src/scripts/reset-password.ts' },
  format: ['esm'],
  target: 'node22',
  outDir: 'dist',
  clean: true,
  sourcemap: true,
  noExternal: ['@piso/shared'],
});

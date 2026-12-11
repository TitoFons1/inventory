import { onlineManager } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import './index.css';
import { applyStoredTheme, startThemeClock } from './lib/theme';

applyStoredTheme();
startThemeClock();

// TanStack Query supone que hay red al arrancar: si la app se abre sin conexion (el super), las
// acciones guardadas se intentarian enviar y se perderian. Se parte del estado real.
onlineManager.setOnline(navigator.onLine);

const root = document.getElementById('root');
if (!root) throw new Error('No se encuentra el elemento #root');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Service worker: cachea la app para abrirla al instante y sin conexion. Los datos no pasan por el.
if (import.meta.env.PROD) registerSW({ immediate: true });

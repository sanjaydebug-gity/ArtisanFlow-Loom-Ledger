import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { initI18n } from '@/i18n/config';
import { useUiStore } from '@/stores/uiStore';
import App from './App';
import './index.css';

async function bootstrap() {
  const initialLocale = useUiStore.getState().locale;
  initI18n(initialLocale);

  const apiMode = import.meta.env.VITE_API_MODE || (import.meta.env.PROD ? 'live' : 'mock');
  if (apiMode === 'mock') {
    const { worker } = await import('@/mocks/browser');
    await worker.start({
      onUnhandledRequest: 'bypass',
      serviceWorker: { url: '/mockServiceWorker.js' },
    });
  } else if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading || sessionStorage.getItem('af_sw_reloaded')) return;
      reloading = true;
      sessionStorage.setItem('af_sw_reloaded', '1');
      window.location.reload();
    });
    window.setTimeout(() => sessionStorage.removeItem('af_sw_reloaded'), 10_000);
    window.addEventListener('vite:preloadError', () => window.location.reload());
    void navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => (navigator.onLine ? r.update().catch(() => undefined) : undefined))));
  }

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void bootstrap();

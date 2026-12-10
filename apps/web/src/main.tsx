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
  }

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void bootstrap();

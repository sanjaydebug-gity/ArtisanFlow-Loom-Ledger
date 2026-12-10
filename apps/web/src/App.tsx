import { useEffect } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/api/queryClient';
import { ThemeProvider, ToastViewport } from '@/design-system';
import { AppRouter } from '@/app/router';
import { useOfflineStore } from '@/stores/offlineStore';
import { refreshPendingCount, syncOfflineQueueNow } from '@/offline/syncEngine';

export function App() {
  useEffect(() => {
    const setOnline = useOfflineStore.getState().setOnline;
    const onOnline = () => {
      setOnline(true);
      void syncOfflineQueueNow();
    };
    const onOffline = () => setOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    void refreshPendingCount();

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AppRouter />
        <ToastViewport />
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;

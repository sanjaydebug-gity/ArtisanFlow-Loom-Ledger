import { useEffect, type ReactNode } from 'react';
import { useUiStore } from '@/stores/uiStore';
import { applyDocumentDirection } from '@/i18n/locales';
import i18n from '@/i18n/config';

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { theme, contrast, textScale, locale } = useUiStore();

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-contrast', contrast);
    root.setAttribute('data-text-scale', textScale);
  }, [theme, contrast, textScale]);

  useEffect(() => {
    applyDocumentDirection(locale);
    if (i18n.isInitialized && i18n.language !== locale) {
      void i18n.changeLanguage(locale);
    }
  }, [locale]);

  return <>{children}</>;
}

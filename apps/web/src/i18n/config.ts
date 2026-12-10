import i18n from 'i18next';
import HttpBackend from 'i18next-http-backend';
import { initReactI18next } from 'react-i18next';
import { applyDocumentDirection, SUPPORTED_LOCALES, type LocaleCode } from './locales';

const defaultLocale = (import.meta.env.VITE_DEFAULT_LOCALE as LocaleCode) || 'en';

export const enFallback = {
  app: {
    name: 'ArtisanFlow',
    tagline: 'Loom & Ledger — Cluster ERP',
    welcomeTitle: 'Choose your language',
    welcomeSubtitle: 'Pick the script most comfortable for your workshop',
    continue: 'Continue',
    searchPlaceholder: 'Search orders, artisans, SKUs... (Ctrl+K)',
    offlineBanner:
      'Offline mode — changes are saved on this device and will sync automatically.',
    syncPending_one: '{{count}} item waiting to sync',
    syncPending_other: '{{count}} items waiting to sync',
    syncNow: 'Sync now',
    syncSuccess: 'All device changes synced',
    offlineSaveError:
      "Couldn't reach server. Your work is stored on this device and will sync when you're back online.",
  },
  nav: {
    dashboard: 'Dashboard',
    clusters: 'Clusters & Villages',
    members: 'Artisans',
    crm: 'Customers & Leads',
    catalog: 'Product Catalog',
    sales: 'Sales & Orders',
    procurement: 'Procurement',
    inventory: 'Inventory',
    production: 'Production',
    quality: 'Quality Control',
    attendance: 'Attendance',
    worklogs: 'Work Logs',
    payroll: 'Payroll & Wages',
    finance: 'Finance & GST',
    ai: 'AI Assistant',
    marketplace: 'Marketplace',
    logistics: 'Logistics',
    training: 'Training & Community',
    reports: 'Reports & Impact',
    notifications: 'Notifications',
    settings: 'Settings',
    support: 'Help & Support',
    fieldMode: 'Field Mode',
    buyerPortal: 'Buyer Portal',
  },
  auth: {
    signIn: 'Sign in',
    signOut: 'Sign out',
    passwordLogin: 'Email & Password',
    otpLogin: 'Mobile OTP',
    pinLogin: 'Artisan Quick PIN',
    passkeyLogin: 'Device Unlock',
    googleLogin: 'Continue with Google',
    emailLabel: 'Email or Username',
    passwordLabel: 'Password',
    mobileLabel: 'Mobile Number',
    otpLabel: '6-Digit OTP',
    pinLabel: '4-Digit PIN',
    sendOtp: 'Send OTP',
    verifyOtp: 'Verify & Sign in',
    resendIn: 'Resend in {{seconds}}s',
    forgotPassword: 'Forgot password?',
    forgotPin: 'Forgot PIN?',
    registerCluster: 'Register a new cluster',
    twoFactorTitle: 'Two-Factor Verification',
    sessionExpiring: 'Your session is about to expire',
    staySignedIn: 'Stay signed in',
  },
  field: {
    greeting: 'Namaste, {{name}}',
    todayTask: "Today's Work Assignment",
    checkIn: 'Check In',
    checkOut: 'Check Out',
    checkedInAt: 'Checked in at {{time}}',
    logWork: 'Log Finished Work',
    voiceLog: 'Speak to Log',
    myEarnings: "This Week's Earnings",
    pendingPay: 'Pending Payment',
    advances: 'Advances',
    leave: 'Apply Leave',
    grievance: 'Feedback / Issue',
    saveWork: 'Save Work Log',
    pieces: 'Pieces',
    meters: 'Meters',
  },
  common: {
    loading: 'Loading...',
    emptyTitle: 'Nothing here yet',
    errorTitle: 'Something went wrong',
    retry: 'Try again',
    save: 'Save',
    cancel: 'Cancel',
    confirm: 'Confirm',
    delete: 'Delete',
    exportCsv: 'Export CSV',
    print: 'Print',
    search: 'Search',
    filter: 'Filter',
    allClusters: 'All Clusters',
    status: 'Status',
    actions: 'Actions',
    back: 'Back',
    next: 'Next',
  },
};

export function initI18n(initialLng?: LocaleCode) {
  const lng = initialLng ?? defaultLocale;
  const isTest = import.meta.env.MODE === 'test';

  if (!i18n.isInitialized) {
    if (!isTest) {
      i18n.use(HttpBackend);
    }
    i18n.use(initReactI18next).init({
      lng,
      fallbackLng: 'en',
      supportedLngs: SUPPORTED_LOCALES.map((l) => l.code),
      ns: ['common'],
      defaultNS: 'common',
      interpolation: { escapeValue: false },
      ...(isTest
        ? {
            resources: {
              en: { common: enFallback },
            },
          }
        : {
            backend: {
              loadPath: '/locales/{{lng}}/common.json',
            },
            partialBundledLanguages: true,
            resources: {
              en: { common: enFallback },
            },
          }),
    });

    i18n.on('languageChanged', (newLng) => {
      applyDocumentDirection(newLng);
    });
  }

  applyDocumentDirection(lng);
  return i18n;
}

export default i18n;

export type LocaleCode =
  | 'en'
  | 'hi'
  | 'ta'
  | 'te'
  | 'kn'
  | 'ml'
  | 'bn'
  | 'mr'
  | 'gu'
  | 'or'
  | 'ur';

export interface LocaleMeta {
  code: LocaleCode;
  englishName: string;
  nativeName: string;
  dir: 'ltr' | 'rtl';
  sampleGreeting: string;
}

export const SUPPORTED_LOCALES: LocaleMeta[] = [
  { code: 'en', englishName: 'English', nativeName: 'English', dir: 'ltr', sampleGreeting: 'Welcome' },
  { code: 'hi', englishName: 'Hindi', nativeName: 'हिन्दी', dir: 'ltr', sampleGreeting: 'नमस्ते' },
  { code: 'ta', englishName: 'Tamil', nativeName: 'தமிழ்', dir: 'ltr', sampleGreeting: 'வணக்கம்' },
  { code: 'te', englishName: 'Telugu', nativeName: 'తెలుగు', dir: 'ltr', sampleGreeting: 'నమస్కారం' },
  { code: 'kn', englishName: 'Kannada', nativeName: 'ಕನ್ನಡ', dir: 'ltr', sampleGreeting: 'ನಮಸ್ಕಾರ' },
  { code: 'ml', englishName: 'Malayalam', nativeName: 'മലയാളം', dir: 'ltr', sampleGreeting: 'നമസ്കാരം' },
  { code: 'bn', englishName: 'Bengali', nativeName: 'বাংলা', dir: 'ltr', sampleGreeting: 'নমস্কার' },
  { code: 'mr', englishName: 'Marathi', nativeName: 'मराठी', dir: 'ltr', sampleGreeting: 'नमस्कार' },
  { code: 'gu', englishName: 'Gujarati', nativeName: 'ગુજરાતી', dir: 'ltr', sampleGreeting: 'નમસ્તે' },
  { code: 'or', englishName: 'Odia', nativeName: 'ଓଡ଼ିଆ', dir: 'ltr', sampleGreeting: 'ନମସ୍କାର' },
  { code: 'ur', englishName: 'Urdu', nativeName: 'اردو', dir: 'rtl', sampleGreeting: 'خوش آمدید' },
];

export function isRtlLocale(code: string): boolean {
  return code === 'ur';
}

export function applyDocumentDirection(code: string): void {
  if (typeof document === 'undefined') return;
  const dir = isRtlLocale(code) ? 'rtl' : 'ltr';
  document.documentElement.lang = code;
  document.documentElement.dir = dir;
}

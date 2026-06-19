import fr from './fr';
import en from './en';

export default { fr, en };

export type SupportedLocale = 'fr' | 'en';
export const SUPPORTED_LOCALES: SupportedLocale[] = ['fr', 'en'];
export const DEFAULT_LOCALE: SupportedLocale = 'fr';

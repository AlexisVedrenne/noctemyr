import fr from './fr';
import en from './en';
import { APP_NAME } from 'src/config/appName';

const app = { name: APP_NAME };

export default { fr: { ...fr, app }, en: { ...en, app } };

export type SupportedLocale = 'fr' | 'en';
export const SUPPORTED_LOCALES: SupportedLocale[] = ['fr', 'en'];
export const DEFAULT_LOCALE: SupportedLocale = 'fr';

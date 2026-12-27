import { useI18n } from 'vue-i18n';
import { DOCS_URL } from 'src/config/project';

/** Address of a page of the documentation site, in the language of the app. */
export function useDocsUrl() {
  const { locale } = useI18n();
  const docsUrl = (page = '') => `${DOCS_URL.replace(/\/$/, '')}${locale.value === 'fr' ? '/fr' : ''}/${page}`;
  return { docsUrl };
}

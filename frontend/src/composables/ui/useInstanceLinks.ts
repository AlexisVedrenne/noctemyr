import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from 'src/boot/axios';

interface PerLanguage { en: string | null; fr: string | null }
interface InstanceLinks { legal: PerLanguage; privacy: PerLanguage }

/** Legal pages of whoever runs this instance, in the language of the app. Empty when they gave none. */
export function useInstanceLinks() {
  const { t, locale } = useI18n();
  const links = ref<InstanceLinks | null>(null);
  onMounted(async () => {
    try {
      links.value = (await api.get<InstanceLinks>('instance/links')).data;
    } catch {
      // Server unreachable: the page says so elsewhere.
    }
  });
  const legalLinks = computed(() => {
    const lang = locale.value === 'fr' ? 'fr' : 'en';
    return [
      { label: t('about.legal'), href: links.value?.legal[lang] },
      { label: t('about.privacy'), href: links.value?.privacy[lang] },
    ].filter((l): l is { label: string; href: string } => !!l.href);
  });
  return { legalLinks };
}

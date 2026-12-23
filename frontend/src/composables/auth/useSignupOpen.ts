import { onMounted, ref } from 'vue';
import { api } from 'src/boot/axios';

/** Whether visitors may ask for an account on this instance: null while unknown, false when the server is unreachable. */
export function useSignupOpen() {
  const signupOpen = ref<boolean | null>(null);
  onMounted(async () => {
    try {
      const { data } = await api.get<{ open: boolean }>('auth/signup/status');
      signupOpen.value = data.open;
    } catch {
      signupOpen.value = false;
    }
  });
  return { signupOpen };
}

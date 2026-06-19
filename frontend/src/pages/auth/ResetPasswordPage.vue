<template>
  <q-page class="reset-page">
    <div class="reset-bg" />

    <div class="absolute-full flex flex-center" style="z-index: 1">
      <div class="reset-card">
        <LogoView />

        <div class="card-header">
          <h1 class="card-title">{{ $t('resetPassword.title') }}</h1>
          <p class="card-subtitle">{{ $t('resetPassword.subtitle') }}</p>
        </div>

        <div v-if="error" class="error-banner">
          <q-icon name="mdi-alert-circle-outline" size="18px" />
          {{ error }}
        </div>

        <q-form class="reset-form" @submit="submit">
          <q-input
            v-model="newPassword"
            :label="$t('resetPassword.passwordLabel')"
            color="primary"
            outlined
            :type="showPwd ? 'text' : 'password'"
            :rules="[(val) => (val && val.length >= 6) || t('resetPassword.passwordMinLength')]"
          >
            <template #prepend>
              <q-icon name="mdi-lock-reset" color="primary" />
            </template>
            <template #append>
              <q-icon
                :name="showPwd ? 'mdi-eye-off-outline' : 'mdi-eye-outline'"
                color="primary"
                class="cursor-pointer"
                @click="showPwd = !showPwd"
              />
            </template>
          </q-input>

          <q-btn
            type="submit"
            unelevated rounded no-caps
            :label="$t('resetPassword.submitBtn')"
            class="full-width reset-submit q-mt-sm"
            :loading="loading"
            :disable="!!error && !newPassword"
          />

          <div class="back-link">
            <router-link :to="{ name: 'login' }">
              <q-icon name="mdi-arrow-left" size="14px" />
              {{ $t('resetPassword.backToLogin') }}
            </router-link>
          </div>
        </q-form>
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { api } from 'src/boot/axios';
import notify from 'src/plugin/notify';
import LogoView from 'src/components/graphic/LogoView.vue';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const newPassword = ref('');
const loading = ref(false);
const showPwd = ref(false);
const error = ref('');
const token = ref('');

onMounted(() => {
  token.value = (route.query.token as string) ?? '';
  if (!token.value) error.value = t('resetPassword.invalidToken');
});

async function submit() {
  loading.value = true;
  error.value = '';
  try {
    await api.post('auth/reset-password', { token: token.value, newPassword: newPassword.value });
    notify.doneNotify(t('resetPassword.successMsg'));
    await router.push({ name: 'login' });
  } catch (e: unknown) {
    error.value =
      (e as { response?: { data?: { message?: string } } })?.response?.data?.message ??
      t('common.errorOccurred');
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.reset-page {
  position: relative;
  background: #1A1542;
}

.reset-bg {
  position: absolute;
  inset: 0;
  z-index: 0;
  background:
    radial-gradient(ellipse 80% 60% at 50% 0%, rgba(139, 92, 246, 0.45) 0%, transparent 55%),
    radial-gradient(ellipse 55% 45% at 90% 100%, rgba(99, 102, 241, 0.35) 0%, transparent 55%),
    radial-gradient(ellipse 45% 40% at 0% 60%, rgba(167, 139, 250, 0.25) 0%, transparent 50%),
    radial-gradient(ellipse 40% 30% at 60% 50%, rgba(109, 40, 217, 0.20) 0%, transparent 60%),
    linear-gradient(160deg, #12103A 0%, #1E1A52 40%, #160F3A 70%, #1A1542 100%);
}

.reset-card {
  position: relative;
  z-index: 2;
  background: rgba(255, 255, 255, 0.82);
  backdrop-filter: blur(20px) saturate(1.6);
  -webkit-backdrop-filter: blur(20px) saturate(1.6);
  border: 1px solid rgba(255, 255, 255, 0.55);
  border-radius: 24px;
  box-shadow:
    0 24px 64px rgba(99, 102, 241, 0.20),
    0 0 0 1px rgba(255, 255, 255, 0.40),
    inset 0 1px 0 rgba(255, 255, 255, 0.90);
  padding: 40px 36px;
  width: 420px;
  max-width: 90vw;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.card-header {
  text-align: center;
  margin: 8px 0 4px;
}

.card-title {
  font-family: 'Gloock', serif;
  font-size: 1.5rem;
  font-weight: 400;
  color: #1E1B4B;
  margin: 0 0 6px;
  line-height: 1.2;
}

.card-subtitle {
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: #6B7280;
  margin: 0;
}

.error-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 12px 16px;
  background: rgba(239, 68, 68, 0.10);
  border: 1px solid rgba(239, 68, 68, 0.25);
  border-radius: 10px;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: #EF4444;
}

.reset-form {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.reset-form :deep(.q-field__control) {
  background: rgba(255, 255, 255, 0.70);
  border-radius: 10px;
}
.reset-form :deep(.q-field--outlined .q-field__control:before) {
  border-color: rgba(99, 102, 241, 0.20);
  border-radius: 10px;
}
.reset-form :deep(.q-field--outlined.q-field--focused .q-field__control:after) {
  border-color: #6366F1;
  border-radius: 10px;
}
.reset-form :deep(.q-field__label) {
  color: #6B7280;
  font-family: 'Inter', sans-serif;
}
.reset-form :deep(.q-field__native) {
  color: #1E1B4B;
  font-family: 'Inter', sans-serif;
}
.reset-form :deep(.q-field--error .q-field__bottom) {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
}

.reset-submit {
  height: 44px;
  font-size: 15px !important;
  font-weight: 600 !important;
  letter-spacing: 0.01em;
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  box-shadow: 0 4px 16px rgba(99, 102, 241, 0.35) !important;
  transition: all 180ms ease !important;
}
.reset-submit:hover {
  box-shadow: 0 6px 20px rgba(99, 102, 241, 0.45) !important;
  transform: translateY(-1px);
}

.back-link {
  text-align: center;
  margin-top: 8px;
}
.back-link a {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: #6366F1;
  text-decoration: none;
  font-weight: 500;
}
.back-link a:hover {
  text-decoration: underline;
}
</style>

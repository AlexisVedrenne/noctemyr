<template>
  <q-page class="auth-page">
    <div class="auth-bg" />
    <div class="absolute-full flex flex-center auth-wrapper" style="z-index: 1">
      <div class="auth-card" :style="{ width }">
        <LogoView />
        <div class="auth-header">
          <h1 class="auth-title">{{ title }}</h1>
          <p v-if="subtitle" class="auth-subtitle">{{ subtitle }}</p>
        </div>
        <slot />
        <LangSwitch />
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import LogoView from 'src/components/graphic/LogoView.vue';
import LangSwitch from 'src/components/graphic/LangSwitch.vue';

withDefaults(defineProps<{ title: string; subtitle?: string; width?: string }>(), { subtitle: '', width: '440px' });
</script>

<style scoped>
.auth-page {
  position: relative;
  background: #1A1542;
  overflow-x: hidden; /* the logo glow is wider than a phone screen */
}

.auth-bg {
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

.auth-card {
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
  max-width: 90vw;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
}

.auth-header {
  text-align: center;
  margin: 8px 0 8px;
}

.auth-title {
  font-family: 'Gloock', serif;
  font-size: 1.5rem;
  font-weight: 400;
  color: #1E1B4B;
  margin: 0 0 6px;
  line-height: 1.2;
}

.auth-subtitle {
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: #4B5563;
  margin: 0;
}

@media (max-width: 599px) {
  .auth-card {
    width: 100% !important;
    max-width: 100%;
    min-height: 100dvh;
    border-radius: 0;
    padding: 48px 24px 32px;
    justify-content: center;
    box-shadow: none;
  }

  .auth-wrapper {
    align-items: flex-start;
  }
}
</style>

<style>
/* Shared look of the forms inside an AuthShell (fields, banners, links). */
.auth-form {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
}

.auth-card .auth-form .q-field__control {
  background: rgba(255, 255, 255, 0.70);
  border-radius: 10px;
}

.auth-card .auth-form .q-field--outlined .q-field__control:before {
  border-color: rgba(99, 102, 241, 0.20);
  border-radius: 10px;
}

.auth-card .auth-form .q-field--outlined.q-field--focused .q-field__control:after {
  border-color: #6366F1;
  border-radius: 10px;
}

.auth-card .auth-form .q-field__label,
.auth-card .auth-form .q-field__bottom {
  color: #4B5563;
}

.auth-card .auth-form .q-field--error .q-field__bottom {
  color: #B91C1C;
}

.auth-card .auth-form .q-field__native {
  color: #1E1B4B;
  font-family: 'Inter', sans-serif;
}

.auth-banner {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 13px;
  line-height: 1.45;
  font-family: 'Inter', sans-serif;
}

.auth-banner--error {
  background: #FEF2F2;
  border: 1px solid #FECACA;
  color: #B91C1C;
}

.auth-banner--info {
  background: #EEF2FF;
  border: 1px solid #C7D2FE;
  color: #3730A3;
}

.auth-submit {
  height: 44px;
  font-size: 15px !important;
  font-weight: 600 !important;
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  box-shadow: 0 4px 16px rgba(99, 102, 241, 0.35) !important;
}

.auth-link {
  text-align: center;
  font-size: 13px;
  color: #4B5563;
  font-family: 'Inter', sans-serif;
  margin-top: 6px;
}

.auth-link a,
.auth-link .auth-link-btn {
  color: #4338CA;
  font-weight: 500;
  text-decoration: none;
  background: none;
  border: 0;
  padding: 0;
  font: inherit;
  cursor: pointer;
}

.auth-link a:hover,
.auth-link .auth-link-btn:hover {
  text-decoration: underline;
}
</style>

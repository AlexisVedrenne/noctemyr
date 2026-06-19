<template>
  <div class="not-found-page">
    <div class="not-found-bg" />

    <div class="not-found-content">
      <div class="error-code">404</div>
      <h1 class="error-title">{{ $t('notFound.title') }}</h1>
      <p class="error-subtitle">{{ $t('notFound.subtitle') }}</p>
      <q-btn
        unelevated rounded no-caps
        :label="$t('notFound.homeBtn')"
        icon="mdi-home-outline"
        class="home-btn"
        :to="{ name: 'home' }"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
</script>

<style scoped>
.not-found-page {
  position: fixed;
  inset: 0;
  background: #1A1542;
  display: flex;
  align-items: center;
  justify-content: center;
}

.not-found-bg {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(ellipse 80% 60% at 50% 0%, rgba(139, 92, 246, 0.45) 0%, transparent 55%),
    radial-gradient(ellipse 55% 45% at 90% 100%, rgba(99, 102, 241, 0.35) 0%, transparent 55%),
    radial-gradient(ellipse 45% 40% at 0% 60%, rgba(167, 139, 250, 0.25) 0%, transparent 50%),
    linear-gradient(160deg, #12103A 0%, #1E1A52 40%, #160F3A 70%, #1A1542 100%);
}

.not-found-content {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  text-align: center;
  padding: 24px;
}

.error-code {
  font-family: 'Gloock', serif;
  font-size: clamp(6rem, 20vw, 14rem);
  font-weight: 400;
  line-height: 1;
  background: linear-gradient(135deg, #6366F1 0%, #A78BFA 50%, #F59E0B 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  margin-bottom: 8px;
}

.error-title {
  font-family: 'Gloock', serif;
  font-size: 2rem;
  font-weight: 400;
  color: #EEF2FF;
  margin: 0;
  line-height: 1.2;
}

.error-subtitle {
  font-family: 'Inter', sans-serif;
  font-size: 15px;
  color: rgba(165, 180, 252, 0.60);
  margin: 0;
}

.home-btn {
  margin-top: 16px;
  height: 44px;
  padding: 0 28px !important;
  font-size: 15px !important;
  font-weight: 600 !important;
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  box-shadow: 0 4px 16px rgba(99, 102, 241, 0.40) !important;
  transition: all 180ms ease !important;
}
.home-btn:hover {
  box-shadow: 0 6px 20px rgba(99, 102, 241, 0.55) !important;
  transform: translateY(-1px);
}
</style>

<template>
  <Transition name="stage-fade">
    <div v-if="visible" class="stage-loading-overlay">
      <div class="orb orb-a" />
      <div class="orb orb-b" />

      <div class="loader-center">
        <div class="spinner-wrap">
          <div class="spinner-track" />
          <div class="spinner-ring" />
          <div class="spinner-glow" />
        </div>
        <span class="loader-label">{{ $t('game.stageLoading.label') }}</span>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
defineProps<{ visible: boolean }>();
</script>

<style scoped>
.stage-loading-overlay {
  position: absolute;
  inset: 0;
  z-index: 200;
  background: var(--night-0);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

/* Atmospheric orbs — matching hero section style from design system */
.orb {
  display: none;
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
}
.orb-a {
  top: 20%;
  right: 15%;
  width: 420px;
  height: 340px;
  background: radial-gradient(ellipse, rgba(99, 102, 241, 0.10) 0%, transparent 70%);
}
.orb-b {
  bottom: 15%;
  left: 10%;
  width: 300px;
  height: 240px;
  background: radial-gradient(ellipse, rgba(167, 139, 250, 0.08) 0%, transparent 70%);
}

/* Centered content */
.loader-center {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
}

/* Spinner stack */
.spinner-wrap {
  position: relative;
  width: 56px;
  height: 56px;
}

/* Static faint track */
.spinner-track {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 2px solid rgba(253, 200, 0, 0.14);
}

/* Animated ring — indigo top, violet right, fades out */
.spinner-ring {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 2px solid transparent;
  border-top-color: #FDC800;
  border-right-color: rgba(253, 200, 0, 0.45);
  animation: spin 0.9s linear infinite;
}

/* Glow pulse behind the ring */
.spinner-glow {
  position: absolute;
  inset: -6px;
  border-radius: 50%;
  background: radial-gradient(ellipse, rgba(253, 200, 0, 0.12) 0%, transparent 70%);
  animation: glow-pulse 1.8s ease-in-out infinite;
}

.loader-label {
  font-family: var(--font-mono);
  font-size: 13px;
  font-weight: 400;
  color: var(--ink-muted);
  letter-spacing: 0.02em;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

@keyframes glow-pulse {
  0%, 100% { opacity: 0.6; }
  50%       { opacity: 1; }
}

.stage-fade-enter-active { transition: none; }
.stage-fade-leave-active { transition: opacity 0.4s ease-out; }
.stage-fade-enter-from,
.stage-fade-leave-to { opacity: 0; }
</style>

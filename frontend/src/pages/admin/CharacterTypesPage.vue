<template>
  <q-page class="char-types-page">
    <div class="page-orb page-orb--a" />

    <!-- Back + header -->
    <div class="page-header">
      <q-btn flat dense round icon="mdi-arrow-left" color="primary" :to="{ name: 'admin' }" class="q-mr-sm" />
      <div>
        <div class="page-eyebrow">Administration</div>
        <h1 class="page-title">Types de personnage</h1>
      </div>
    </div>

    <!-- Placeholder -->
    <div class="placeholder-card">
      <div class="placeholder-icon">
        <q-icon name="mdi-account-cog-outline" size="48px" />
      </div>
      <h2 class="placeholder-title">En construction</h2>
      <p class="placeholder-desc">
        La gestion des types de personnage permettra de définir des systèmes de jeu
        avec leurs propres feuilles de personnage, attributs et règles.
      </p>
      <div class="placeholder-features">
        <div class="feature-item">
          <q-icon name="mdi-check-circle-outline" size="16px" color="primary" />
          Systèmes de jeu personnalisés (D&D, CoC, PBTA…)
        </div>
        <div class="feature-item">
          <q-icon name="mdi-check-circle-outline" size="16px" color="primary" />
          Attributs et champs configurables
        </div>
        <div class="feature-item">
          <q-icon name="mdi-check-circle-outline" size="16px" color="primary" />
          Feuilles de personnage dynamiques
        </div>
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
</script>

<style scoped>
.char-types-page {
  position: relative;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  overflow: hidden;
}

.page-orb {
  position: fixed; border-radius: 50%; pointer-events: none; z-index: 0;
}
.page-orb--a {
  top: 20%; right: -100px; width: 400px; height: 320px;
  background: radial-gradient(ellipse, rgba(20, 184, 166, 0.07) 0%, transparent 70%);
}

.page-header {
  position: relative; z-index: 1;
  display: flex; align-items: center; gap: 4px;
}
.page-eyebrow {
  font-family: 'Inter', sans-serif; font-size: 11px; font-weight: 500;
  text-transform: uppercase; letter-spacing: 0.1em; color: #9CA3AF; line-height: 1;
}
.page-title {
  font-family: 'Gloock', serif; font-size: 1.8rem; font-weight: 400;
  color: #1E1B4B; margin: 2px 0 0; line-height: 1.2;
}

.placeholder-card {
  position: relative; z-index: 1;
  display: flex; flex-direction: column; align-items: center;
  padding: 64px 48px; text-align: center;
  background: rgba(255,255,255,0.82);
  border: 1px solid rgba(255,255,255,0.60);
  box-shadow: 0 2px 8px rgba(99,102,241,0.05), inset 0 1px 0 rgba(255,255,255,0.80);
  border-radius: 20px;
  gap: 16px;
}

.placeholder-icon {
  width: 80px; height: 80px; border-radius: 20px;
  background: rgba(20, 184, 166, 0.10); border: 1px solid rgba(20, 184, 166, 0.20);
  display: flex; align-items: center; justify-content: center;
  color: #14B8A6;
}

.placeholder-title {
  font-family: 'Gloock', serif; font-size: 1.5rem; font-weight: 400;
  color: #1E1B4B; margin: 0; line-height: 1.2;
}

.placeholder-desc {
  font-family: 'Inter', sans-serif; font-size: 14px; color: #6B7280;
  max-width: 480px; line-height: 1.6; margin: 0;
}

.placeholder-features {
  display: flex; flex-direction: column; gap: 10px; margin-top: 8px;
  align-items: flex-start;
}
.feature-item {
  display: flex; align-items: center; gap: 8px;
  font-family: 'Inter', sans-serif; font-size: 13px; color: #4B5563;
}
</style>

<script setup lang="ts">
import { injectWizard } from './wizardContext'

/** Step 5: starting equipment of the class and of the background. */
const { st, d, classOptions, bgOptions, gearLabel } = injectWizard()
const letters = ['A', 'B', 'C']
</script>

<template>
  <p class="p5w-info">{{ st('wiz.equipNote') }}</p>
  <h3 class="p5w-h">{{ st('wiz.equipClass') }} · {{ d.classKey ? st(`classes.${d.classKey}`) : '' }}</h3>
  <div class="p5w-grid p5w-grid--3">
    <button v-for="(opt, i) in classOptions" :key="i" type="button" class="p5w-card" :class="{ on: d.classEquip === i }" :aria-pressed="d.classEquip === i" @click="d.classEquip = i">
      <span class="p5w-card-head"><b>{{ st('wiz.option', { x: letters[i] }) }}</b></span>
      <small v-for="(g, j) in opt" :key="j">{{ gearLabel(g) }}</small>
    </button>
  </div>
  <h3 class="p5w-h">{{ st('wiz.equipBg') }} · {{ d.backgroundKey ? st(`backgrounds.${d.backgroundKey}`) : '' }}</h3>
  <div class="p5w-grid p5w-grid--3">
    <button v-for="(opt, i) in bgOptions" :key="i" type="button" class="p5w-card" :class="{ on: d.bgEquip === i }" :aria-pressed="d.bgEquip === i" @click="d.bgEquip = i">
      <span class="p5w-card-head"><b>{{ st('wiz.option', { x: letters[i] }) }}</b></span>
      <small v-for="(g, j) in opt" :key="j">{{ gearLabel(g) }}</small>
    </button>
  </div>
</template>

<style scoped src="./wizard.css"></style>

<style scoped>
.p5w-grid--3 { grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); }
</style>

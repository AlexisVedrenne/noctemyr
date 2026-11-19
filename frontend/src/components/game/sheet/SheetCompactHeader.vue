<template>
  <div class="panel-header">
    <div class="row items-center no-wrap" style="gap: 8px">
      <q-avatar size="36px" :style="{ background: avatarColor(name) }">
        <img v-if="portraitUrl" :src="portraitUrl" />
        <span v-else class="avatar-letter-sm">{{ name.charAt(0).toUpperCase() }}</span>
      </q-avatar>
      <div class="col min-width-0">
        <div class="panel-char-name ellipsis">{{ name }}</div>
      </div>
      <q-btn v-if="closable" flat round dense size="xs" icon="close" color="grey-6" @click="emit('close')" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { avatarColor } from 'src/utils/avatarColor';

/** Avatar + name header of the sheet in combat side panel and mobile page modes. */
defineProps<{ name: string; portraitUrl: string | null; closable?: boolean }>();
const emit = defineEmits<{ close: [] }>();
</script>

<style scoped>
.panel-header {
  background: rgba(99, 102, 241, 0.08);
  border-bottom: 1px solid rgba(99, 102, 241, 0.15);
  padding: 10px 12px;
  flex-shrink: 0;
}
.panel-char-name {
  font-family: 'Gloock', serif;
  font-size: 0.85rem;
  color: #EEF2FF;
  font-weight: 400;
}

/* ═══ Misc ═══ */
.ellipsis { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.min-width-0 { min-width: 0; }
.avatar-letter-sm { font-size: 0.9rem; font-weight: 700; color: #EEF2FF; }
</style>

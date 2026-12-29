<!-- Shows nothing: keeps what the sheet can do up to date, with the sheet closed. -->
<template>
  <span hidden />
</template>

<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue';
import type { SheetAction, SheetActionsProps, UseSheetActions } from 'src/game-systems/core/sheetActions';

/** One per character (`:key`): `use` is the `useSheetActions` of the game system, called here in a setup. */
const props = defineProps<SheetActionsProps & { use: UseSheetActions }>();
const emit = defineEmits<{ actions: [list: SheetAction[]] }>();

watch(props.use(props), (list) => emit('actions', list), { immediate: true });
onBeforeUnmount(() => emit('actions', []));
</script>

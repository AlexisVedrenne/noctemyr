<template>
  <q-input
    v-model="text"
    :label="label"
    :aria-label="ariaLabel ?? label"
    :disable="disable"
    :error="invalid"
    :error-message="t('common.colorInvalid')"
    :hide-bottom-space="!invalid"
    outlined dense dark stack-label color="primary"
    spellcheck="false"
    autocomplete="off"
    maxlength="9"
    class="color-hex-field"
    @blur="onBlur"
    @keydown.enter.prevent="commit"
  >
    <template #prepend>
      <span class="color-field-swatch" :style="{ background: current || fallback }" aria-hidden="true" />
    </template>
    <template #append>
      <q-btn flat round dense size="sm" icon="mdi-eyedropper" :disable="disable" :aria-label="t('common.colorPick')">
        <q-popup-proxy cover transition-show="scale" transition-hide="scale" @hide="onPickerHide">
          <q-color
            :model-value="current || fallback"
            format-model="hex"
            default-view="palette"
            no-header-tabs
            dark
            @update:model-value="onPick"
          />
        </q-popup-proxy>
      </q-btn>
    </template>
  </q-input>
</template>

<script setup lang="ts">
/**
 * Hex colour you can type or paste (#ffaa00, ffaa00, #fa0) next to a swatch and the Quasar picker.
 * The model only ever receives a valid lowercase `#rrggbb` (it may start empty: swatch = `fallback`). `change` = a finished choice (Enter, leaving
 * the field, closing the picker): for callers that save on each choice instead of on submit.
 */
import { ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { normalizeHex } from 'src/utils/color';

withDefaults(defineProps<{
  label?: string;
  ariaLabel?: string;
  disable?: boolean | undefined;
  /** Shown in the swatch / picker while the model is empty. */
  fallback?: string;
}>(), { fallback: '#ffffff' });

const model = defineModel<string>({ required: true });
const emit = defineEmits<{ change: [value: string] }>();
const { t } = useI18n();

const text = ref(model.value);
/** Colour shown by the swatch and the picker: what the field says, else the model. */
const current = computed(() => normalizeHex(text.value) ?? model.value);

// Shown while typing something that cannot become a colour (blur then puts the current colour back).
const invalid = computed(() => {
  const v = text.value.trim();
  return v !== '' && normalizeHex(v) === null && (v.replace(/^#/, '').length >= 6 || /[^#0-9a-fA-F]/.test(v));
});

// Typing: a full 6-digit code goes to the model at once (short codes wait for Enter / blur,
// otherwise "#fa0" would turn into "#ffaa00" while the user is still typing "#fa0b1c").
watch(text, (v) => {
  const raw = v.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(raw)) setModel(`#${raw.toLowerCase()}`);
});

// Picker or parent changed the model: show it, unless the text already says the same colour.
watch(model, (v) => {
  if (normalizeHex(text.value) !== normalizeHex(v)) text.value = v;
});

function setModel(v: string) {
  if (v !== model.value) model.value = v;
}

// Last colour picked in the open picker (the parent may bind the value one way and save on `change`).
let picked: string | null = null;

function onPick(v: string | null) {
  const hex = v ? normalizeHex(v) : null;
  if (!hex) return;
  picked = hex;
  text.value = hex;
  setModel(hex);
}

function onPickerHide() {
  if (picked) emit('change', picked);
  picked = null;
}

function commit() {
  const hex = normalizeHex(text.value);
  if (hex) {
    setModel(hex);
    text.value = hex;
    emit('change', hex);
  }
}

function onBlur() {
  const hex = normalizeHex(text.value);
  if (hex) commit();
  // Nothing usable typed: go back to the current colour.
  else text.value = model.value;
}

</script>

<style scoped lang="scss">
.color-field-swatch {
  display: block;
  width: 20px;
  height: 20px;
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.25);
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.35);
}
.color-hex-field :deep(input) { font-family: var(--sd-mono, 'IBM Plex Mono', monospace); letter-spacing: 0.04em; }
</style>

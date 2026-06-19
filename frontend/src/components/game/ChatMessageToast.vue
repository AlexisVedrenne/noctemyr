<template>
  <Teleport to="body">
  <TransitionGroup name="toast-slide" tag="div" class="chat-toasts-container">
    <div
      v-for="toast in toasts"
      :key="toast.id"
      :class="['chat-toast', {
        'chat-toast--roll': toast.messageType === 1,
        'chat-toast--secret': toast.messageType === 2 || toast.messageType === 3,
        'chat-toast--whisper': !!toast.targetUserId,
      }]"
      @click="$emit('open')"
    >
      <div class="toast-inner">
        <div class="toast-avatar" :style="{ background: avatarColor(toast.sender) }">
          {{ toast.sender.charAt(0).toUpperCase() }}
        </div>
        <div class="toast-body">
          <div class="toast-header-row">
            <span class="toast-sender">{{ toast.sender }}</span>
            <span v-if="toast.targetUserId" class="toast-badge toast-badge--whisper">
              <q-icon name="mdi-lock-outline" size="9px" /> {{ $t('game.chat.toast.whisper') }}
            </span>
            <span v-else-if="toast.messageType === 2 || toast.messageType === 3" class="toast-badge toast-badge--secret">
              <q-icon name="mdi-eye-off" size="9px" /> {{ $t('game.chat.toast.secret') }}
            </span>
          </div>

          <!-- Dice roll -->
          <template v-if="toast.messageType === 1 || toast.messageType === 2">
            <div class="toast-dice">
              <span class="toast-dice-formula">
                🎲 {{ toast.diceFormula }}
                <span v-if="toast.diceLabel" class="toast-dice-label">{{ toast.diceLabel }}</span>
              </span>
              <div class="toast-dice-row">
                <span
                  v-for="(die, i) in parseDice(toast.diceDetails)"
                  :key="i"
                  class="toast-die"
                  :class="{
                    'toast-die--crit':    toast.diceFormula?.startsWith('1d20') && die === 20,
                    'toast-die--fail':    toast.diceFormula?.startsWith('1d20') && die === 1,
                    'toast-die--success': isD10Roll(toast.diceFormula) && die >= 5,
                  }"
                >{{ die }}</span>
              </div>
              <div v-if="isD10Roll(toast.diceFormula)" class="toast-dice-successes">
                <q-icon name="mdi-star" size="10px" color="amber-5" />
                {{ countSuccesses(parseDice(toast.diceDetails)) }} {{ $t('game.chat.toast.successes') }}
              </div>
              <span
                v-else
                class="toast-dice-total"
                :class="{
                  'toast-dice-total--crit': isCrit(toast),
                  'toast-dice-total--fail': isFumble(toast),
                }"
              >= {{ toast.diceTotal }}</span>
            </div>
          </template>

          <!-- Secret roll notification (type 3) — masked -->
          <template v-else-if="toast.messageType === 3">
            <div class="toast-dice toast-dice--masked">
              <span class="toast-dice-formula">🎲 {{ toast.diceFormula }}</span>
              <span class="toast-dice-masked">
                <q-icon name="mdi-eye-off" size="10px" /> {{ $t('game.chat.toast.maskedResult') }}
              </span>
            </div>
          </template>

          <!-- Text message -->
          <div v-else class="toast-content">{{ truncate(toast.content) }}</div>
        </div>
        <q-btn flat round dense size="xs" icon="close" class="toast-dismiss"
          @click.stop="$emit('dismiss', toast.id)" />
      </div>
      <div class="toast-progress" />
    </div>
  </TransitionGroup>
  </Teleport>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';

const { t: $t } = useI18n();

interface ChatToast {
  id: string
  sender: string
  messageType: number
  content: string
  diceFormula?: string | null
  diceDetails?: string | null
  diceTotal?: number | null
  diceLabel?: string | null
  targetUserId?: string | null
  whisperTargetName?: string | null
}

const AVATAR_COLORS = [
  '#b3261e', '#e55b13', '#d18a47', '#c9a227', '#7da63f',
  '#2d7a6e', '#4a6b9a', '#7b4fa6', '#9a3d6e',
]
function avatarColor(name: string): string {
  return AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length] ?? '#e55b13'
}

function parseDice(json: string | null | undefined): number[] {
  if (!json) return []
  try { return JSON.parse(json) as number[] } catch { return [] }
}

function isCrit(t: ChatToast): boolean {
  if (!t.diceFormula?.startsWith('1d20')) return false
  const rolls = parseDice(t.diceDetails)
  return rolls.length === 1 && rolls[0] === 20
}
function isFumble(t: ChatToast): boolean {
  if (!t.diceFormula?.startsWith('1d20')) return false
  const rolls = parseDice(t.diceDetails)
  return rolls.length === 1 && rolls[0] === 1
}
function isD10Roll(formula: string | null | undefined): boolean {
  return /^\d+d10$/.test(formula ?? '')
}
function countSuccesses(details: number[]): number {
  return details.filter(d => d >= 5).length
}

function truncate(text: string): string {
  const clean = text.replace(/^\/[sr]r?\s*/, '')
  return clean.length > 80 ? clean.slice(0, 77) + '…' : clean
}

defineProps<{ toasts: ChatToast[] }>()
defineEmits<{ open: []; dismiss: [id: string] }>()
</script>

<style>
.chat-toasts-container {
  position: fixed;
  bottom: 20px;
  right: 20px;
  z-index: 99999;
  display: flex;
  flex-direction: column;
  gap: 10px;
  pointer-events: none;
  align-items: flex-end;
}

.chat-toast {
  pointer-events: all;
  width: 360px;
  background: rgba(13, 9, 30, 0.97);
  border: 1px solid rgba(99, 102, 241, 0.35);
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
  box-shadow: 0 12px 32px rgba(0,0,0,0.65), 0 0 0 1px rgba(255,255,255,0.05);
  transition: border-color 0.15s, transform 0.15s;
}
.chat-toast:hover { border-color: rgba(99, 102, 241, 0.65); transform: translateX(-2px); }
.chat-toast--roll  { border-color: rgba(129, 140, 248, 0.30); background: rgba(13, 9, 30, 0.97); }
.chat-toast--secret { border-color: rgba(167, 139, 250, 0.30); }
.chat-toast--whisper { border-color: rgba(251, 191, 36, 0.30); }

.toast-inner {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 11px 10px 11px 12px;
}

.toast-avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.82rem;
  font-weight: 700;
  color: #fff;
  flex-shrink: 0;
  margin-top: 1px;
}

.toast-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 5px; }

.toast-header-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.toast-sender {
  font-size: 0.78rem;
  font-weight: 700;
  color: rgba(165, 180, 252, 0.95);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.toast-badge {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 0.65rem;
  font-weight: 600;
  padding: 1px 5px;
  border-radius: 4px;
}
.toast-badge--whisper { color: #FBBF24; background: rgba(251, 191, 36, 0.10); }
.toast-badge--secret  { color: #A78BFA; background: rgba(167, 139, 250, 0.10); }

/* Dice */
.toast-dice {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
}

.toast-dice-formula {
  font-size: 0.7rem;
  color: rgba(165, 180, 252, 0.55);
  font-family: 'Inter', sans-serif;
}

.toast-dice-label {
  display: inline-block;
  margin-left: 3px;
  padding: 0 5px;
  border-radius: 4px;
  background: rgba(99, 102, 241, 0.15);
  color: #A5B4FC;
  font-size: 0.62rem;
  font-weight: 600;
  vertical-align: middle;
}

.toast-dice-row {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
}

.toast-die {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 22px;
  padding: 0 3px;
  border-radius: 4px;
  background: rgba(129, 140, 248, 0.18);
  border: 1px solid rgba(129, 140, 248, 0.38);
  color: #C4B5FD;
  font-size: 0.72rem;
  font-weight: 600;
  font-family: 'Inter', sans-serif;
}
.toast-die--crit {
  background: rgba(251, 191, 36, 0.22);
  border-color: rgba(251, 191, 36, 0.55);
  color: #FDE68A;
}
.toast-die--fail {
  background: rgba(239, 68, 68, 0.18);
  border-color: rgba(239, 68, 68, 0.45);
  color: #FCA5A5;
}
.toast-die--success {
  background: rgba(245, 158, 11, 0.22);
  border-color: rgba(245, 158, 11, 0.55);
  color: #FCD34D;
}

.toast-dice-total {
  font-size: 1.1rem;
  font-weight: 700;
  color: #A78BFA;
  margin-left: auto;
  font-family: 'Inter', sans-serif;
}
.toast-dice-total--crit { color: #FBBF24; text-shadow: 0 0 8px rgba(251, 191, 36, 0.5); }
.toast-dice-total--fail { color: #F87171; }

.toast-dice-successes {
  font-size: 0.72rem;
  font-weight: 600;
  color: #FCD34D;
  display: flex;
  align-items: center;
  gap: 3px;
  margin-left: auto;
}

.toast-dice--masked {
  opacity: 0.75;
}

.toast-dice-masked {
  font-size: 0.7rem;
  color: #6b7280;
  font-style: italic;
  display: flex;
  align-items: center;
  gap: 3px;
  margin-left: auto;
}

/* Text */
.toast-content {
  font-size: 0.75rem;
  color: rgba(238, 242, 255, 0.75);
  line-height: 1.4;
  word-break: break-word;
  font-family: 'Inter', sans-serif;
}

.toast-dismiss {
  color: rgba(255,255,255,0.25) !important;
  flex-shrink: 0;
  margin-top: -2px;
}
.toast-dismiss:hover { color: rgba(255,255,255,0.7) !important; }

.toast-progress {
  height: 2px;
  background: linear-gradient(90deg, #6366f1, #a78bfa);
  animation: toast-shrink 6s linear forwards;
  transform-origin: left;
}
@keyframes toast-shrink {
  from { transform: scaleX(1); }
  to   { transform: scaleX(0); }
}

/* Transitions */
.toast-slide-enter-active { transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1); }
.toast-slide-leave-active { transition: all 0.2s ease-in; }
.toast-slide-enter-from  { transform: translateX(120%); opacity: 0; }
.toast-slide-leave-to    { transform: translateX(120%); opacity: 0; }
</style>

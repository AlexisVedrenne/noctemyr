<template>
  <q-page class="bg-dark text-white">
    <q-img src="~assets/images/bg-login.png" :style="{ height: '100vh' }" fit="cover">
      <!-- Filtre sombre pour plus de lisibilité -->
      <div class="absolute-full bg-opacity-40" />

      <!-- Contenu centré -->
      <div class="absolute-full flex flex-center">
        <q-card
          flat
          bordered
          class="q-pa-lg glass-card"
          :style="{
            width: q.screen.gt.sm ? '28rem' : '90%',
          }"
        >
          <q-card-section>
            <div class="column items-center q-gutter-md">
              <LogoView />

              <hp class="text-center title q-mt-md">Portail des Fractures</hp>

              <q-form class="full-width q-mt-md" @submit="submit">
                <q-input
                  v-model="login.pseudo"
                  label="Identifiant"
                  color="secondary"
                  outlined
                  class="q-mb-md"
                  :rules="[(val) => !!val || 'Champ requis.']"
                >
                  <template v-slot:prepend>
                    <q-icon name="person" color="secondary" />
                  </template>
                </q-input>

                <q-input
                  v-model="login.password"
                  :type="isPwd ? 'password' : 'text'"
                  label="Mot de passe"
                  color="secondary"
                  outlined
                  :rules="[(val) => !!val || 'Champ requis.']"
                >
                  <template v-slot:prepend>
                    <q-icon name="lock" color="secondary" />
                  </template>
                  <template v-slot:append>
                    <q-icon
                      :name="isPwd ? 'visibility_off' : 'visibility'"
                      color="secondary"
                      class="cursor-pointer"
                      @click="isPwd = !isPwd"
                    />
                  </template>
                </q-input>

                <div class="row justify-between items-center q-mt-sm">
                  <div class="row items-center q-gutter-xs">
                    <q-toggle v-model="isRememberMe" color="secondary" size="sm" />
                    <p class="text-caption">Se souvenir de moi</p>
                  </div>
                  <q-btn flat label="Mot de passe oublié ?" color="secondary" no-caps dense @click="openForgotPassword" />
                </div>

                <q-btn
                  type="submit"
                  color="secondary"
                  glossy
                  unelevated
                  rounded
                  class="full-width q-mt-md"
                  :loading="loading"
                  label="Se connecter"
                  no-caps
                />
              </q-form>
            </div>
          </q-card-section>
        </q-card>
      </div>
    </q-img>
  </q-page>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useQuasar } from 'quasar';
import type { LoginDto } from 'src/interfaces/ui/auth/loginDto';
import LogoView from 'src/components/graphic/LogoView.vue';
import ForgotPasswordDialog from 'src/components/form/user/ForgotPasswordDialog.vue';
import { AuthStore } from 'src/stores/auth';
import session from 'src/plugin/localStorage';
import { useRouter } from 'vue-router';

const q = useQuasar();

function openForgotPassword() {
  q.dialog({ component: ForgotPasswordDialog });
}
const login = ref<LoginDto>({ pseudo: '', password: '' });
const isPwd = ref(true);
const loading = ref(false);
const isRememberMe = ref(false);
const authStore = AuthStore();
const router = useRouter();

onMounted(() => {
  const value = session.getSouvenir();
  if (value) {
    isRememberMe.value = true;
    login.value.pseudo = value;
  }
});

async function submit() {
  try {
    loading.value = true;
    const id = await authStore.login(login.value, isRememberMe.value);
    if (id) {
      await router.push({ name: 'home' });
    }
  } finally {
    loading.value = false;
  }
}
</script>

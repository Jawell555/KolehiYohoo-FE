<script setup>
import { watch, defineAsyncComponent, computed } from 'vue'
import { useAuth } from './composables/useAuth'
import { useRouter, useRoute } from 'vue-router'
import AppNavbar from './components/AppNavbar.vue'
import ToastNotification from './components/ToastNotification.vue'

// Role-specific and modal sections loaded on demand via code-splitting
const AuthModal = defineAsyncComponent(() => import('./components/AuthModal.vue'))

const router = useRouter()
const route = useRoute()
const { isAuthModalOpen, currentUser } = useAuth()

const isFullWidth = computed(() =>
  route.name === 'school-details' || (route.path ? route.path.startsWith('/admin') : false)
)
watch(currentUser, (newUser, oldUser) => {
  if(!newUser && oldUser){
    router.push('/')
  }
})
</script>

<template>
  <div id="app-root">
    <div id="studentPage" class="page active">
      <AppNavbar />
      <main :class="{'main-full': isFullWidth}">
        <RouterView />
      </main>
    </div>

    <AuthModal v-if="isAuthModalOpen" />
    <ToastNotification />
  </div>
</template>

<style scoped>
/* School overview spans the full screen width */
main.main-full {
  max-width: none;
}
</style>

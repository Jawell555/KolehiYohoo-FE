<script setup>
import { ref, nextTick, watch, onUnmounted } from 'vue'
import { useAuth } from '../../composables/useAuth'

const { isRoleChosen, currentAuthMode, currentRole, loginWithGoogleCredential } = useAuth()

const googleBtnContainer = ref(null)
let checkGoogleInterval = null

function clearGoogleCheck() {
  if (checkGoogleInterval) {
    clearInterval(checkGoogleInterval)
    checkGoogleInterval = null
  }
}

async function renderGoogleButton() {
  await nextTick()
  const google = typeof window !== 'undefined' ? window.google : undefined
  if (!google?.accounts?.id || !googleBtnContainer.value) return

  google.accounts.id.initialize({
    client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID,
    callback: async (response) => {
      if (response.credential) {
        await loginWithGoogleCredential(response.credential)
      }
    },
  })

  googleBtnContainer.value.innerHTML = ''

  google.accounts.id.renderButton(googleBtnContainer.value, {
    theme: 'outline',
    size: 'large',
    width: 360,
    text: currentAuthMode.value === 'signup' ? 'signup_with' : 'continue_with',
    shape: 'rectangular',
    logo_alignment: 'left',
  })
}

watch(
  [isRoleChosen, currentAuthMode, currentRole],
  () => {
    if (isRoleChosen.value && currentAuthMode.value !== 'otp') {
      clearGoogleCheck()
      let attempts = 0
      checkGoogleInterval = setInterval(() => {
        attempts++
        if (window.google?.accounts?.id && googleBtnContainer.value) {
          clearGoogleCheck()
          renderGoogleButton()
        } else if (attempts > 30) {
          clearGoogleCheck()
        }
      }, 100)
    }
  },
  { immediate: true },
)

onUnmounted(() => {
  clearGoogleCheck()
})
</script>

<template>
  <div
    id="googleAuthSection"
    class="google-auth-wrapper"
  >
    <div
      ref="googleBtnContainer"
      class="google-btn-slot"
    ></div>

    <div class="auth-divider">
      <span>or continue with email</span>
    </div>
  </div>
</template>

<style scoped>
.google-auth-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
}

.google-btn-slot {
  display: flex;
  justify-content: center;
  width: 100%;
  min-height: 44px;
}

.auth-divider {
  width: 100%;
}
</style>

<script setup>
import { nextTick, ref, watch } from 'vue'

const props = defineProps({
  modelValue: { type: String, default: '' },
  id: { type: String, required: true },
  disabled: { type: Boolean, default: false },
  invalid: { type: Boolean, default: false },
  describedBy: { type: String, default: undefined },
})
const emit = defineEmits(['update:modelValue', 'submit'])
const digits = ref(Array(6).fill(''))
const inputs = []

watch(() => props.modelValue, value => {
  const code = value.replace(/\D/g, '').slice(0, 6)
  if (code !== digits.value.join('')) {
    digits.value = Array.from({ length: 6 }, (_, index) => code[index] || '')
  }
}, { immediate: true })

function update() {
  emit('update:modelValue', digits.value.join(''))
}

async function focus(index) {
  await nextTick()
  inputs[Math.max(0, Math.min(5, index))]?.focus()
}

function write(value, index) {
  const code = value.replace(/\D/g, '').slice(0, 6)
  if (!code) return
  const start = code.length === 6 ? 0 : index
  for (let offset = 0; offset < code.length && start + offset < 6; offset++) {
    digits.value[start + offset] = code[offset]
  }
  update()
  void focus(start + code.length)
}

function onInput(event, index) {
  const value = event.target.value
  if (!value) {
    digits.value[index] = ''
    update()
  } else {
    write(value, index)
  }
  event.target.value = digits.value[index]
}

function onPaste(event, index) {
  event.preventDefault()
  write(event.clipboardData.getData('text'), index)
}

function onKeydown(event, index) {
  if (event.key === 'Backspace') {
    event.preventDefault()
    const target = digits.value[index] || index === 0 ? index : index - 1
    digits.value[target] = ''
    update()
    void focus(target)
  } else if (event.key === 'Delete') {
    event.preventDefault()
    digits.value[index] = ''
    update()
  } else if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
    event.preventDefault()
    const target = event.key === 'Home' ? 0 : event.key === 'End' ? 5
      : index + (event.key === 'ArrowLeft' ? -1 : 1)
    void focus(target)
  } else if (event.key === 'Enter') {
    event.preventDefault()
    if (!props.disabled && digits.value.every(digit => /^\d$/.test(digit))) emit('submit')
  }
}
</script>

<template>
  <div class="otp-boxes" role="group" aria-label="6-digit verification code">
    <input
      v-for="(_, index) in digits"
      :id="index === 0 ? id : `${id}-${index + 1}`"
      :key="index"
      :ref="element => { inputs[index] = element }"
      class="otp-digit"
      type="text"
      inputmode="numeric"
      pattern="[0-9]*"
      maxlength="6"
      :autocomplete="index === 0 ? 'one-time-code' : 'off'"
      :aria-label="`Digit ${index + 1} of 6`"
      :aria-invalid="invalid || undefined"
      :aria-describedby="describedBy"
      :value="digits[index]"
      :disabled="disabled"
      :spellcheck="false"
      required
      @focus="$event.target.select()"
      @click="$event.target.select()"
      @input="onInput($event, index)"
      @paste="onPaste($event, index)"
      @keydown="onKeydown($event, index)"
    />
  </div>
</template>

<style scoped>
.otp-boxes {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: clamp(6px, 2vw, 12px);
  width: 100%;
  max-width: 384px;
  margin-inline: auto;
}

.otp-boxes .otp-digit {
  width: 100%;
  min-width: 0;
  aspect-ratio: 1;
  padding: 0;
  border: 1px solid var(--border, #d9e6f2);
  border-radius: 8px;
  background: var(--input-bg, var(--white, #fff));
  color: var(--text, #1d2b3a);
  font: inherit;
  font-size: clamp(20px, 5vw, 26px);
  font-weight: 700;
  text-align: center;
  caret-color: var(--blue, #2563a6);
  transition: border-color 0.15s, box-shadow 0.15s;
}

.otp-boxes .otp-digit:focus {
  border-color: var(--blue, #2563a6);
  outline: 2px solid var(--blue, #2563a6);
  outline-offset: 2px;
}

.otp-boxes .otp-digit[aria-invalid='true'] {
  border-color: #b91c1c;
}

.otp-boxes .otp-digit:disabled {
  background: var(--pale);
  color: var(--muted);
  cursor: wait;
}
</style>

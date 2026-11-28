<script setup>
import { ref, computed, reactive, watch } from 'vue'
import { useAuth } from '../../composables/useAuth'
import { showToast } from '../../composables/useToast'
import { useDialogFocus } from '../../composables/useDialogFocus'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  fieldKey: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['close'])

const { currentUser, updateUserProfile, changeUserPassword } = useAuth()

// Modal State
const isConfirmingSave = ref(false)
const isSaving = ref(false)
const editModalValue = ref('')
const emailCurrentPassword = ref('')
const modalError = ref('')
const emailPasswordError = ref('')

// Password Form
const passwordForm = ref({
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
})
const passwordError = ref('')
const passwordErrors = reactive({
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
})
const touched = reactive({
  value: false,
  emailPassword: false,
  currentPassword: false,
  newPassword: false,
  confirmPassword: false,
})
const showPasswords = reactive({
  current: false,
  new: false,
  confirm: false,
})

// User computed values
const isInstitution = computed(() => {
  return (
    currentUser.value?.role === 'institution' ||
    currentUser.value?.role_id === 2 ||
    (!currentUser.value?.role &&
      Boolean(
        currentUser.value?.institution?.institution_id ||
          currentUser.value?.institution?.institution_name,
      ))
  )
})

const institutionName = computed(() => {
  return (currentUser.value?.institution?.institution_name || '').trim()
})

const displayFirstName = computed(() => {
  if (currentUser.value?.student?.first_name) {
    return currentUser.value.student.first_name.trim()
  }
  if (currentUser.value?.institution?.first_name) {
    return currentUser.value.institution.first_name.trim()
  }
  const name = currentUser.value?.admin?.name || currentUser.value?.name
  if (!name || name.includes('@')) return ''
  return name.split(' ')[0].trim()
})

const displayLastName = computed(() => {
  if (currentUser.value?.student?.last_name) {
    return currentUser.value.student.last_name.trim()
  }
  if (currentUser.value?.institution?.last_name) {
    return currentUser.value.institution.last_name.trim()
  }
  const name = currentUser.value?.admin?.name || currentUser.value?.name
  if (!name || name.includes('@')) return ''
  return name.split(' ').slice(1).join(' ').trim()
})

const displayAddress = computed(() => {
  return (
    currentUser.value?.student?.address ||
    currentUser.value?.institution?.address ||
    ''
  ).trim()
})

const displaySchool = computed(() => {
  return (currentUser.value?.student?.school_name || '').trim()
})

const userEmail = computed(() => {
  return (currentUser.value?.email || '').trim()
})

const displayPhone = computed(() => {
  return (
    currentUser.value?.phone ||
    currentUser.value?.student?.contact_no ||
    currentUser.value?.institution?.contact_no ||
    ''
  ).trim()
})

const isEmailVerified = computed(() => {
  return !!(currentUser.value?.email_verified || currentUser.value?.email_verified_at)
})

const isAddingField = computed(() => {
  if (props.fieldKey === 'institutionName') return !institutionName.value
  if (props.fieldKey === 'firstName') return !displayFirstName.value
  if (props.fieldKey === 'lastName') return !displayLastName.value
  if (props.fieldKey === 'email') return !userEmail.value
  if (props.fieldKey === 'address') return !displayAddress.value
  if (props.fieldKey === 'schoolName') return !displaySchool.value
  if (props.fieldKey === 'phone') return !displayPhone.value
  return false
})

const fieldConfigs = {
  institutionName: {
    title: 'Change Institution Name',
    label: 'Institution / School Name',
    note: 'Enter the official accredited name of your institution.',
    maxLength: 150,
  },
  firstName: {
    title: 'Change First Name',
    label: 'First Name',
    note: 'Enter your new first name.',
    maxLength: 50,
  },
  lastName: {
    title: 'Change Last Name',
    label: 'Last Name',
    note: 'Enter your new last name.',
    maxLength: 50,
  },
  address: {
    title: 'Address',
    label: 'Address',
    note: 'Enter your Address',
    maxLength: 150,
  },
  schoolName: {
    title: 'Current School',
    label: 'Current School',
    note: 'Enter your current school.',
    maxLength: 100,
  },
  email: {
    title: 'Change Email',
    label: 'Email',
    note: 'Important: If you change your email, you will need to verify the new address.',
    maxLength: 254,
  },
  phone: {
    title: 'Phone Number',
    label: 'Phone Number',
    placeholder: '09123456789',
    note: 'Enter an 11-digit mobile number.',
    maxLength: 11,
  },
  password: {
    title: 'Change Password',
    label: 'Password',
    note: 'Important: Your new password must be at least 8 characters.',
    maxLength: 64,
  },
}

const currentConfig = computed(() => {
  const base = fieldConfigs[props.fieldKey] || fieldConfigs.firstName
  if (props.fieldKey === 'institutionName') {
    return {
      ...base,
      title: institutionName.value ? 'Change Institution Name' : 'Add Institution Name',
    }
  }
  if (props.fieldKey === 'firstName') {
    const isInst = isInstitution.value
    return {
      ...base,
      label: isInst ? 'Representative First Name' : 'First Name',
      note: isInst ? 'Enter authorized representative first name.' : 'Enter your new first name.',
      title: isInst
        ? displayFirstName.value
          ? 'Change Representative First Name'
          : 'Add Representative First Name'
        : displayFirstName.value
          ? 'Change First Name'
          : 'Add First Name',
    }
  }
  if (props.fieldKey === 'lastName') {
    const isInst = isInstitution.value
    return {
      ...base,
      label: isInst ? 'Representative Last Name' : 'Last Name',
      note: isInst ? 'Enter authorized representative last name.' : 'Enter your new last name.',
      title: isInst
        ? displayLastName.value
          ? 'Change Representative Last Name'
          : 'Add Representative Last Name'
        : displayLastName.value
          ? 'Change Last Name'
          : 'Add Last Name',
    }
  }
  if (props.fieldKey === 'email') {
    return {
      ...base,
      label: isInstitution.value ? 'Official Email' : 'Email',
      title: userEmail.value
        ? isInstitution.value
          ? 'Change Official Email'
          : 'Change Email'
        : isInstitution.value
          ? 'Add Official Email'
          : 'Add Email',
    }
  }
  if (props.fieldKey === 'address') {
    const isInst = isInstitution.value
    return {
      ...base,
      label: isInst ? 'Campus Address' : 'Address',
      note: isInst ? 'Enter official campus address.' : 'Enter your home address.',
      title: isInst
        ? displayAddress.value
          ? 'Change Campus Address'
          : 'Add Campus Address'
        : displayAddress.value
          ? 'Change Address'
          : 'Add Address',
    }
  }
  if (props.fieldKey === 'schoolName') {
    return {
      ...base,
      title: displaySchool.value ? 'Change Current School' : 'Add Current School',
    }
  }
  if (props.fieldKey === 'phone') {
    const isInst = isInstitution.value
    return {
      ...base,
      label: isInst ? 'Representative Contact Number' : 'Phone Number',
      title: isInst
        ? displayPhone.value
          ? 'Change Contact Number'
          : 'Add Contact Number'
        : displayPhone.value
          ? 'Change Phone Number'
          : 'Add Phone Number',
    }
  }
  return base
})

function initModal() {
  passwordError.value = ''
  modalError.value = ''
  emailPasswordError.value = ''
  passwordErrors.currentPassword = ''
  passwordErrors.newPassword = ''
  passwordErrors.confirmPassword = ''
  touched.value = false
  touched.emailPassword = false
  touched.currentPassword = false
  touched.newPassword = false
  touched.confirmPassword = false
  isConfirmingSave.value = false

  const key = props.fieldKey
  if (key === 'institutionName') {
    editModalValue.value = institutionName.value
  } else if (key === 'firstName') {
    editModalValue.value = displayFirstName.value
  } else if (key === 'lastName') {
    editModalValue.value = displayLastName.value
  } else if (key === 'address') {
    editModalValue.value = displayAddress.value
  } else if (key === 'schoolName') {
    editModalValue.value = displaySchool.value
  } else if (key === 'email') {
    editModalValue.value = userEmail.value
    emailCurrentPassword.value = ''
  } else if (key === 'phone') {
    editModalValue.value = displayPhone.value
  } else if (key === 'password') {
    passwordForm.value = { currentPassword: '', newPassword: '', confirmPassword: '' }
    showPasswords.current = false
    showPasswords.new = false
    showPasswords.confirm = false
  }
}

watch(
  () => props.isOpen,
  (open) => {
    if (open) {
      initModal()
    }
  },
)

function closeEditModal() {
  isConfirmingSave.value = false
  passwordError.value = ''
  modalError.value = ''
  emailPasswordError.value = ''
  passwordErrors.currentPassword = ''
  passwordErrors.newPassword = ''
  passwordErrors.confirmPassword = ''
  touched.value = false
  touched.emailPassword = false
  touched.currentPassword = false
  touched.newPassword = false
  touched.confirmPassword = false
  emailCurrentPassword.value = ''
  showPasswords.current = false
  showPasswords.new = false
  showPasswords.confirm = false
  emit('close')
}

function clearModalValue() {
  editModalValue.value = ''
  if (touched.value) {
    validateFieldValue()
  } else {
    modalError.value = ''
  }
}

function validateFieldValue() {
  const key = props.fieldKey
  const trimmed = editModalValue.value.trim()
  if (!trimmed) {
    modalError.value = `Please enter your ${currentConfig.value.label.toLowerCase()}.`
    return false
  }

  if (key === 'phone') {
    if (!/^09\d{9}$/.test(trimmed)) {
      modalError.value = 'Enter a valid 11-digit phone number (e.g. 09123456789).'
      return false
    }
  }

  if (key === 'email') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      modalError.value = 'Please enter a valid email address.'
      return false
    }
  }

  modalError.value = ''
  return true
}

// function onFieldBlur() {
//   touched.value = true
//   validateFieldValue()
// }

// function onFieldInput() {
//   if (touched.value) {
//     validateFieldValue()
//   } else {
//     modalError.value = ''
//   }
// }

function validateEmailPassword() {
  if (!emailCurrentPassword.value) {
    emailPasswordError.value = 'Please enter your current password to confirm email change.'
    return false
  }
  emailPasswordError.value = ''
  return true
}

// function onEmailPasswordBlur() {
//   touched.emailPassword = true
//   validateEmailPassword()
// }

// function onEmailPasswordInput() {
//   if (touched.emailPassword) {
//     validateEmailPassword()
//   } else {
//     emailPasswordError.value = ''
//   }
// }

function validatePassword(field) {
  if (field === 'currentPassword') {
    if (!passwordForm.value.currentPassword) {
      passwordErrors.currentPassword = 'Please enter your current password.'
      return false
    }
    passwordErrors.currentPassword = ''
    return true
  }

  if (field === 'newPassword') {
    if (!passwordForm.value.newPassword) {
      passwordErrors.newPassword = 'Please enter a new password.'
      return false
    }
    if (passwordForm.value.newPassword.length < 8) {
      passwordErrors.newPassword = 'New password must be at least 8 characters.'
      return false
    }
    passwordErrors.newPassword = ''
    if (touched.confirmPassword && passwordForm.value.confirmPassword) {
      validatePassword('confirmPassword')
    }
    return true
  }

  if (field === 'confirmPassword') {
    if (!passwordForm.value.confirmPassword) {
      passwordErrors.confirmPassword = 'Please confirm your new password.'
      return false
    }
    if (passwordForm.value.confirmPassword !== passwordForm.value.newPassword) {
      passwordErrors.confirmPassword = 'New passwords do not match.'
      return false
    }
    passwordErrors.confirmPassword = ''
    return true
  }

  return true
}

// function onPasswordBlur(field) {
//   touched[field] = true
//   validatePassword(field)
// }

// function onPasswordInput(field) {
//   if (touched[field]) {
//     validatePassword(field)
//   }
// }

function requestSaveConfirmation() {
  modalError.value = ''
  passwordError.value = ''
  emailPasswordError.value = ''
  const key = props.fieldKey

  if (key === 'password') {
    touched.currentPassword = true
    touched.newPassword = true
    touched.confirmPassword = true

    const validCurrent = validatePassword('currentPassword')
    const validNew = validatePassword('newPassword')
    const validConfirm = validatePassword('confirmPassword')

    if (!validCurrent || !validNew || !validConfirm) {
      return
    }

    isConfirmingSave.value = true
    return
  }

  touched.value = true
  if (!validateFieldValue()) {
    return
  }

  const trimmed = editModalValue.value.trim()
  if (key === 'email' && !currentUser.value?.google_id) {
    const isNew = trimmed.toLowerCase() !== userEmail.value.toLowerCase()
    if (isNew && !emailCurrentPassword.value) {
      touched.emailPassword = true
      validateEmailPassword()
      return
    }
  }

  isConfirmingSave.value = true
}

function cancelSaveConfirmation() {
  isConfirmingSave.value = false
}

async function executeSave() {
  if (isSaving.value) return
  isSaving.value = true
  const key = props.fieldKey

  try {
    if (key === 'password') {
      const res = await changeUserPassword(
        passwordForm.value.currentPassword,
        passwordForm.value.newPassword,
      )
      if (!res.success) {
        isConfirmingSave.value = false
        passwordError.value = res.message || 'Failed to change password.'
        return
      }
      closeEditModal()
      showToast('Password changed successfully!', 'Security Updated')
      return
    }

    const trimmed = editModalValue.value.trim()
    if (!trimmed) return

    let res = { success: true }
    if (key === 'institutionName') {
      res = await updateUserProfile({
        institution_name: trimmed,
        institution: { institution_name: trimmed },
      })
      if (res.success) showToast('Institution name updated successfully!', 'Account Updated')
    } else if (key === 'firstName') {
      res = await updateUserProfile({
        first_name: trimmed,
        student: isInstitution.value ? undefined : { first_name: trimmed },
        institution: isInstitution.value ? { first_name: trimmed } : undefined,
      })
      if (res.success) {
        showToast(
          isInstitution.value
            ? 'Representative first name updated!'
            : 'First name updated successfully!',
          'Account Updated',
        )
      }
    } else if (key === 'lastName') {
      res = await updateUserProfile({
        last_name: trimmed,
        student: isInstitution.value ? undefined : { last_name: trimmed },
        institution: isInstitution.value ? { last_name: trimmed } : undefined,
      })
      if (res.success) {
        showToast(
          isInstitution.value
            ? 'Representative last name updated!'
            : 'Last name updated successfully!',
          'Account Updated',
        )
      }
    } else if (key === 'address') {
      res = await updateUserProfile({
        address: trimmed,
        student: isInstitution.value ? undefined : { address: trimmed },
        institution: isInstitution.value ? { address: trimmed } : undefined,
      })
      if (res.success) {
        showToast(
          isInstitution.value
            ? 'Campus address updated successfully!'
            : 'Address updated successfully!',
          'Account Updated',
        )
      }
    } else if (key === 'schoolName') {
      res = await updateUserProfile({
        student: { school_name: trimmed },
      })
      if (res.success) showToast('Current school updated successfully!', 'Account Updated')
    } else if (key === 'email') {
      const isNew = trimmed.toLowerCase() !== userEmail.value.toLowerCase()
      if (isNew && !currentUser.value?.google_id && !emailCurrentPassword.value) {
        modalError.value = 'Please enter your current password to confirm email change.'
        return
      }
      res = await updateUserProfile({
        email: trimmed,
        current_password: emailCurrentPassword.value || undefined,
        email_verified: isNew ? false : isEmailVerified.value,
      })
      if (res.success)
        showToast(
          'Email address updated successfully! Please verify your new address.',
          'Account Updated',
        )
    } else if (key === 'phone') {
      res = await updateUserProfile({
        phone: trimmed,
        contact_no: trimmed,
        student: isInstitution.value ? undefined : { contact_no: trimmed },
        institution: isInstitution.value ? { contact_no: trimmed } : undefined,
      })
      if (res.success) {
        showToast(
          isInstitution.value
            ? 'Contact number updated successfully!'
            : 'Phone number updated successfully!',
          'Account Updated',
        )
      }
    }

    if (!res.success) {
      showToast(res.message || 'Failed to update database', 'Error')
      return
    }

    closeEditModal()
  } finally {
    isSaving.value = false
  }
}

const dialogRef = ref(null)
useDialogFocus(
  dialogRef,
  computed(() => props.isOpen),
  closeEditModal,
)
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isOpen"
      class="edit-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="editModalTitle"
      @click.self="closeEditModal"
      @wheel.prevent.self
      @touchmove.prevent.self
    >
      <div ref="dialogRef" tabindex="-1" class="edit-modal-card">
        <!-- Edit Form -->
        <template v-if="!isConfirmingSave">
          <!-- Modal header -->
          <div class="edit-modal-header">
            <h3 id="editModalTitle" class="edit-modal-title">
              {{ currentConfig.title }}
            </h3>
            <button
              type="button"
              class="edit-modal-close"
              title="Close"
              aria-label="Close dialog"
              @click="closeEditModal"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          <!-- Notice -->
          <p class="edit-modal-note">{{ currentConfig.note }}</p>

          <!-- Field input -->
          <div v-if="fieldKey !== 'password'" class="modal-input-section">
            <div v-if="modalError" class="modal-error-banner">
              {{ modalError }}
            </div>
            <div class="modal-input-wrapper">
              <input
                v-model="editModalValue"
                type="text"
                class="edit-input"
                :maxlength="currentConfig.maxLength"
                :placeholder="currentConfig.placeholder || currentConfig.label"
                autofocus
                @input="modalError = ''"
                @keydown.enter.prevent="requestSaveConfirmation"
              />
              <button
                v-if="editModalValue"
                type="button"
                class="edit-input-clear"
                title="Clear input"
                @click="clearModalValue"
              >
                ×
              </button>
            </div>
            <div class="modal-char-counter">
              {{ editModalValue.length }}/{{ currentConfig.maxLength }}
            </div>

            <!-- Current Password confirmation for Email change (ACCOUNT-01) -->
            <div
              v-if="fieldKey === 'email' && !currentUser?.google_id"
              class="modal-pw-field"
              style="margin-top: 14px"
            >
              <label
                style="
                  display: block;
                  font-size: 13px;
                  font-weight: 600;
                  color: #334155;
                  margin-bottom: 6px;
                "
              >
                Current Password <span style="color: #dc2626">*</span>
              </label>
              <div class="password-input-wrapper">
                <input
                  v-model="emailCurrentPassword"
                  type="password"
                  class="edit-input"
                  placeholder="Enter current password to confirm email change"
                  autocomplete="current-password"
                  @input="modalError = ''"
                />
              </div>
            </div>
          </div>

          <!-- Password inputs -->
          <div v-else class="modal-password-section">
            <div v-if="passwordError" class="modal-error-banner">
              {{ passwordError }}
            </div>
            <div class="modal-pw-field">
              <label>Current Password</label>
              <div class="password-input-wrapper">
                <input
                  v-model="passwordForm.currentPassword"
                  :type="showPasswords.current ? 'text' : 'password'"
                  class="edit-input"
                  maxlength="64"
                  placeholder="Current password"
                />
                <button
                  type="button"
                  class="password-toggle-btn"
                  tabindex="-1"
                  :aria-label="showPasswords.current ? 'Hide password' : 'Show password'"
                  @click="showPasswords.current = !showPasswords.current"
                >
                  <svg
                    v-if="!showPasswords.current"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                  <svg
                    v-else
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <path
                      d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"
                    />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                </button>
              </div>
            </div>

            <div class="modal-pw-field">
              <label>New Password</label>
              <div class="password-input-wrapper">
                <input
                  v-model="passwordForm.newPassword"
                  :type="showPasswords.new ? 'text' : 'password'"
                  class="edit-input"
                  minlength="8"
                  maxlength="64"
                  placeholder="New password (min. 8 chars)"
                />
                <button
                  type="button"
                  class="password-toggle-btn"
                  tabindex="-1"
                  :aria-label="showPasswords.new ? 'Hide password' : 'Show password'"
                  @click="showPasswords.new = !showPasswords.new"
                >
                  <svg
                    v-if="!showPasswords.new"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                  <svg
                    v-else
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <path
                      d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"
                    />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                </button>
              </div>
            </div>

            <div class="modal-pw-field">
              <label>Confirm New Password</label>
              <div class="password-input-wrapper">
                <input
                  v-model="passwordForm.confirmPassword"
                  :type="showPasswords.confirm ? 'text' : 'password'"
                  class="edit-input"
                  minlength="8"
                  maxlength="64"
                  placeholder="Confirm new password"
                  @keydown.enter.prevent="requestSaveConfirmation"
                />
                <button
                  type="button"
                  class="password-toggle-btn"
                  tabindex="-1"
                  :aria-label="showPasswords.confirm ? 'Hide password' : 'Show password'"
                  @click="showPasswords.confirm = !showPasswords.confirm"
                >
                  <svg
                    v-if="!showPasswords.confirm"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                  <svg
                    v-else
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <path
                      d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"
                    />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          <!-- Submit button -->
          <button type="button" class="edit-modal-save-btn" @click="requestSaveConfirmation">
            Save
          </button>
        </template>

        <!-- Confirmation Dialog -->
        <template v-else>
          <div class="edit-modal-header">
            <h3 id="editModalTitle" class="edit-modal-title">Confirmation</h3>
            <button
              type="button"
              class="edit-modal-close"
              :disabled="isSaving"
              title="Close"
              aria-label="Close dialog"
              @click="closeEditModal"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          <div class="confirm-content-box">
            <div class="confirm-icon-circle">
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
                stroke="var(--blue)"
                stroke-width="2.2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </div>

            <p v-if="fieldKey !== 'password'" class="confirm-prompt-text">
              Are you sure you want to {{ isAddingField ? 'set' : 'update' }} your
              <strong>{{ currentConfig.label }}</strong> to
              <strong class="confirm-new-value">“{{ editModalValue.trim() }}”</strong>?
            </p>
            <p v-else class="confirm-prompt-text">
              Are you sure you want to change your account password?
            </p>
          </div>

          <div class="confirm-actions-row">
            <button
              type="button"
              class="confirm-btn-cancel"
              :disabled="isSaving"
              @click="cancelSaveConfirmation"
            >
              Cancel
            </button>
            <button
              type="button"
              class="confirm-btn-proceed"
              :disabled="isSaving"
              @click="executeSave"
            >
              <span v-if="isSaving" class="btn-spinner"></span>
              <span>{{ isSaving ? 'Saving...' : 'Yes, Save Changes' }}</span>
            </button>
          </div>
        </template>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.edit-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(18, 52, 91, 0.45);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2400;
  padding: 20px;
  touch-action: none;
  overscroll-behavior: contain;
  animation: fadeIn 0.15s ease-out;
}

.edit-modal-card {
  width: 100%;
  max-width: 440px;
  max-height: calc(100dvh - 40px);
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  outline: none;
  background: var(--surface-elevated, #ffffff);
  border: 1px solid var(--border);
  border-radius: 18px;
  padding: 26px;
  color: var(--text);
  box-shadow: var(--shadow-lg);
  animation: scaleUp 0.15s cubic-bezier(0.16, 1, 0.3, 1);
}

.edit-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.edit-modal-title {
  font-size: 19px;
  font-weight: 800;
  color: var(--blue-dark);
  margin: 0;
  letter-spacing: -0.3px;
}

.edit-modal-close {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--input-bg, #f1f5f9);
  border: 1px solid var(--border);
  color: var(--muted);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.15s ease;
}

.edit-modal-close:hover {
  background: var(--surface-hover);
  color: var(--blue-dark);
}

.edit-modal-note {
  font-size: 13px;
  color: var(--muted);
  line-height: 1.5;
  margin-bottom: 18px;
}

.modal-input-section {
  margin-bottom: 22px;
}

.modal-input-wrapper {
  position: relative;
  display: flex;
  align-items: center;
}

.edit-input {
  width: 100%;
  background: var(--input-bg);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 12px 38px 12px 14px;
  font-family: inherit;
  font-size: 14px;
  color: var(--text);
  outline: none;
  transition: all 0.15s ease;
}

.edit-input:focus {
  border-color: var(--border-focus);
  box-shadow: 0 0 0 3px rgba(37, 99, 166, 0.15);
  background: var(--input-bg);
}

.edit-input-clear {
  position: absolute;
  right: 12px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #e2e8f0;
  border: none;
  color: #64748b;
  font-size: 14px;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.15s;
}

.edit-input-clear:hover {
  background: #cbd5e1;
  color: var(--text);
}

.modal-char-counter {
  font-size: 11px;
  color: var(--muted);
  text-align: right;
  margin-top: 6px;
}

.edit-modal-save-btn {
  width: 100%;
  background: var(--blue);
  color: #ffffff;
  border: none;
  border-radius: 10px;
  padding: 13px;
  font-family: inherit;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
  box-shadow: 0 2px 8px rgba(37, 99, 166, 0.25);
}

.edit-modal-save-btn:hover {
  background: var(--blue-dark);
  transform: translateY(-1px);
}

.modal-password-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 22px;
}

.modal-pw-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.modal-pw-field label {
  font-size: 12px;
  color: var(--text);
  font-weight: 600;
}

.password-input-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
}

.password-input-wrapper .edit-input {
  width: 100%;
  padding-right: 42px !important;
}

.password-toggle-btn {
  position: absolute;
  right: 10px;
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  padding: 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: #94a3b8;
  border-radius: 6px;
  transition: all 0.15s ease;
}

.password-toggle-btn:hover {
  color: var(--blue);
  background: #f1f5f9;
}

.modal-error-banner {
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #dc2626;
  padding: 8px 12px;
  border-radius: 8px;
  font-size: 12px;
  margin-bottom: 4px;
}

.confirm-content-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 12px 8px 24px;
}

.confirm-icon-circle {
  width: 54px;
  height: 54px;
  border-radius: 50%;
  background: #eef6ff;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}

.confirm-prompt-text {
  font-size: 15px;
  color: var(--muted);
  line-height: 1.6;
  margin: 0;
  max-width: 380px;
}

.confirm-prompt-text strong {
  color: var(--blue-dark);
}

.confirm-new-value {
  font-weight: 700;
  color: var(--blue-dark);
  word-break: break-word;
}

.confirm-actions-row {
  display: flex;
  gap: 12px;
}

.confirm-btn-cancel {
  flex: 1;
  background: var(--white);
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 12px;
  font-family: inherit;
  font-weight: 600;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.confirm-btn-cancel:hover {
  background: var(--surface-hover);
}

.confirm-btn-proceed {
  flex: 1.2;
  background: var(--blue);
  color: #ffffff;
  border: none;
  border-radius: 10px;
  padding: 12px;
  font-family: inherit;
  font-weight: 700;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.15s ease;
  box-shadow: 0 2px 8px rgba(37, 99, 166, 0.25);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.confirm-btn-proceed:hover:not(:disabled) {
  background: var(--blue-dark);
  transform: translateY(-1px);
}

.confirm-btn-proceed:disabled,
.edit-modal-save-btn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
  transform: none !important;
}

.confirm-btn-cancel:disabled,
.edit-modal-close:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: btnSpin 0.6s linear infinite;
  display: inline-block;
  flex-shrink: 0;
}

@keyframes btnSpin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes scaleUp {
  from {
    transform: scale(0.95);
    opacity: 0;
  }
  to {
    transform: scale(1);
    opacity: 1;
  }
}

[data-theme='dark'] .confirm-icon-circle {
  background: rgba(37, 99, 166, 0.2);
}

[data-theme='dark'] .edit-input-clear {
  background: var(--surface-hover);
  color: var(--muted);
}

[data-theme='dark'] .edit-input-clear:hover {
  background: var(--border);
  color: var(--text);
}

[data-theme='dark'] .password-toggle-btn:hover {
  background: var(--surface-hover);
  color: var(--blue-light);
}

[data-theme='dark'] .modal-error-banner {
  background: rgba(239, 68, 68, 0.15);
  border-color: rgba(239, 68, 68, 0.35);
  color: #fca5a5;
}
</style>

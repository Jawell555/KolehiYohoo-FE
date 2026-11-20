<script setup>
import { reactive, ref } from 'vue'
import { useAuth } from '../../composables/useAuth'

const { isSubmitting, authError, submitInstitutionVerification, setAuthMode, clearAuthMessages } = useAuth()

const form = reactive({
  schoolName: '',
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  notes: '',
  password: '',
  confirmPassword: '',
})

const showPassword = ref(false)
const showConfirmPassword = ref(false)

const documentFile = ref(null)
const fileInputRef = ref(null)
const fileError = ref('')

const ALLOWED_MIME_TYPES = ['application/pdf', 'image/png', 'image/jpeg']
const ALLOWED_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg']

function onFileSelected(event) {
  fileError.value = ''
  const file = event.target.files?.[0]
  if (!file) {
    documentFile.value = null
    return
  }

  const fileName = file.name.toLowerCase()
  const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => fileName.endsWith(ext))
  const hasValidMime = ALLOWED_MIME_TYPES.includes(file.type)

  if (!hasValidExt || !hasValidMime) {
    fileError.value = 'Only PDF, PNG, JPG, or JPEG files are allowed.'
    documentFile.value = null
    if (fileInputRef.value) fileInputRef.value.value = ''
    return
  }

  // 10MB limit
  if (file.size > 10 * 1024 * 1024) {
    fileError.value = 'File size exceeds 10MB limit.'
    documentFile.value = null
    if (fileInputRef.value) fileInputRef.value.value = ''
    return
  }

  documentFile.value = file
}

function removeSelectedFile() {
  documentFile.value = null
  fileError.value = ''
  if (fileInputRef.value) fileInputRef.value.value = ''
}

function onPhoneInput(event) {
form.phone = event.target.value.replace(/\D/g, '').slice(0, 11)

}

function onSwitchToLogin() {
  clearAuthMessages()
  setAuthMode('login')
}

async function onSubmit() {
  if (form.password !== form.confirmPassword) {
    authError.value = 'Password do not match!'
    return
  }

  if (!documentFile.value) {
    fileError.value = 'Please attach an institutional proof document.'
    return
  }
  
  const cleanPhone = form.phone.replace(/\D/g, '')
  if (!/^09\d{9}$/.test(cleanPhone)) {
    authError.value = 'Please enter a valid 11-digit phone number.'
    return
  }

  const success = await submitInstitutionVerification({
    schoolName: form.schoolName,
    firstName: form.firstName,
    lastName: form.lastName,
    repName: `${form.firstName} ${form.lastName}`.trim(),
    email: form.email,
    phone: form.phone,
    notes: form.notes,
    password: form.password,
    documentFile: documentFile.value,
  })

  if (success) {
    form.schoolName = ''
    form.firstName = ''
    form.lastName = ''
    form.email = ''
    form.phone = ''
    form.notes = ''
    form.password = ''
    form.confirmPassword = ''
    removeSelectedFile()
  }
}
</script>

<template>
  <form id="institutionVerifyForm" @submit.prevent="onSubmit">
    <div class="verify-notice-banner">
      <div class="verify-notice-text">
        <strong>Admin Verification Required</strong>
        <p>
          We personally verify every institution before creating your account. Send us your
          details and our team will get in touch.
        </p>
      </div>
    </div>

    <div class="form-group">
      <label for="instSchoolName">Institution / School Name</label>
      <input
        id="instSchoolName"
        v-model="form.schoolName"
        type="text"
        placeholder="University of the Philippines"
        maxlength="100"
        required
      />
    </div>

    <div class="form-row">
      <div class="form-group">
        <label for="instFirstName">Representative's First Name</label>
        <input
          id="instFirstName"
          v-model="form.firstName"
          type="text"
          placeholder="Maria"
          maxlength="50"
          required
          autocomplete="given-name"
        />
      </div>
      <div class="form-group">
        <label for="instLastName">Representative's Last Name</label>
        <input
          id="instLastName"
          v-model="form.lastName"
          type="text"
          placeholder="Santos"
          maxlength="50"
          required
          autocomplete="family-name"
        />
      </div>
    </div>

    <div class="form-group">
      <label for="instEmail">Official Institutional Email</label>
      <input
        id="instEmail"
        v-model="form.email"
        type="email"
        placeholder="admissions@up.edu.ph"
        maxlength="254"
        required
      />
    </div>

    <div class="form-group">
      <label for="instPhone">Contact Number</label>
      <input
        id="instPhone"
        v-model="form.phone"
        type="tel"
        placeholder="0912 345 6789"
        maxlength="11"
        required
        @input="onPhoneInput"
      />
    </div>

    <div class="form-group">
      <label for="instNotes">Address</label>
      <input
        id="instNotes"
        v-model="form.notes"
        type="text"
        required
        maxlength="150"
        placeholder="123 Matandang Balara, Diliman, Quezon City"
      />
    </div>

    <div class="form-group">
      <label for="instPassword">Password</label>
      <div class="password-input-wrapper">
        <input
          id="instPassword"
          v-model="form.password"
          :type="showPassword ? 'text' : 'password'"
          placeholder="At least 8 characters"
          required
          minlength="8"
          maxlength="64"
          autocomplete="new-password"
        />
        <button
          type="button"
          class="password-toggle-btn"
          tabindex="-1"
          :aria-label="showPassword ? 'Hide password' : 'Show password'"
          @click="showPassword = !showPassword"
        >
          <svg v-if="!showPassword" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
            <line x1="1" y1="1" x2="23" y2="23" />
          </svg>
        </button>
      </div>
    </div>

    <div class="form-group">
      <label for="instConfirmPassword">Confirm Password</label>
      <div class="password-input-wrapper">
        <input
          id="instConfirmPassword"
          v-model="form.confirmPassword"
          :type="showConfirmPassword ? 'text' : 'password'"
          placeholder="Re-enter your password"
          required
          minlength="8"
          maxlength="64"
          autocomplete="new-password"
        />
        <button
          type="button"
          class="password-toggle-btn"
          tabindex="-1"
          :aria-label="showConfirmPassword ? 'Hide password' : 'Show password'"
          @click="showConfirmPassword = !showConfirmPassword"
        >
          <svg v-if="!showConfirmPassword" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
            <line x1="1" y1="1" x2="23" y2="23" />
          </svg>
        </button>
      </div>
    </div>

    <!-- Proof Document Upload -->
    <div class="form-group file-form-group">
      <label for="instDocument">
        Proof of Institutional Affiliation
        <span class="required-asterisk">*</span>
      </label>
      <p class="file-hint">
        Upload any document that would prove your affiliation with the school.
      </p>

      <div class="file-upload-box" :class="{ 'has-file': !!documentFile, 'has-error': !!fileError }">
        <input
          id="instDocument"
          ref="fileInputRef"
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
          class="file-input-hidden"
          @change="onFileSelected"
        />

        <!-- Empty State / Click to browse -->
        <div
          v-if="!documentFile"
          class="file-upload-placeholder"
          role="button"
          tabindex="0"
          @click="fileInputRef?.click()"
          @keydown.enter.prevent="fileInputRef?.click()"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
          <span class="file-upload-title">Click to attach document</span>
          <span class="file-upload-sub">PDF, PNG, JPG, or JPEG (Max 10MB)</span>
        </div>

        <!-- Selected File Preview Badge -->
        <div v-else class="file-selected-badge">
          <div class="file-info">
            <div class="file-text">
              <span class="file-name">{{ documentFile.name }}</span>
              <span class="file-size">{{ (documentFile.size / (1024 * 1024)).toFixed(2) }} MB</span>
            </div>
          </div>
          <button
            type="button"
            class="btn-remove-file"
            title="Remove file"
            @click="removeSelectedFile"
          >
            ✕
          </button>
        </div>
      </div>
      <span v-if="fileError" class="field-error-msg">{{ fileError }}</span>
    </div>

    <button type="submit" class="primary-btn auth-submit-btn" :disabled="isSubmitting">
      <span v-if="isSubmitting" class="btn-spinner"></span>
      <span>{{ isSubmitting ? 'Sending request...' : 'Send Verification Request' }}</span>
    </button>

    <div class="auth-footer">
      <span>Already verified?</span>
      <button type="button" class="auth-switch-link" @click="onSwitchToLogin">
        Log In
      </button>
    </div>
  </form>
</template>

<style scoped>
.password-input-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
}

.password-input-wrapper input {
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
  background: var(--surface-hover);
}

.file-form-group {
  margin-top: 6px;
}

.required-asterisk {
  color: #dc2626;
  margin-left: 2px;
}

.file-hint {
  font-size: 12px;
  color: var(--muted, #64748b);
  margin: -2px 0 8px 0;
  line-height: 1.4;
}

.file-input-hidden {
  display: none;
}

.file-upload-box {
  border: 2px dashed var(--border);
  border-radius: 12px;
  background: var(--pale);
  transition: all 0.2s ease;
  overflow: hidden;
}

.file-upload-box:hover {
  border-color: var(--blue);
  background: var(--surface-hover);
}

.file-upload-box.has-file {
  border-style: solid;
  border-color: var(--blue);
  background: var(--surface-hover);
}

.file-upload-box.has-error {
  border-color: #f87171;
  background: rgba(239, 68, 68, 0.1);
}

.file-upload-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 22px 16px;
  cursor: pointer;
  color: var(--muted);
  gap: 4px;
}

.file-upload-placeholder svg {
  color: var(--blue, #2563eb);
  margin-bottom: 4px;
}

.file-upload-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text, #1e293b);
}

.file-upload-sub {
  font-size: 11px;
  color: #94a3b8;
}

.file-selected-badge {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
}

.file-info {
  display: flex;
  align-items: center;
  gap: 10px;
  overflow: hidden;
}

.file-text {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.file-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 260px;
}

.file-size {
  font-size: 11px;
  color: var(--muted);
}

.btn-remove-file {
  background: none;
  border: none;
  font-size: 16px;
  color: #94a3b8;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
  transition: all 0.15s ease;
}

.btn-remove-file:hover {
  color: #ef4444;
  background: #fee2e2;
}

.field-error-msg {
  display: block;
  font-size: 12px;
  color: #dc2626;
  margin-top: 5px;
  font-weight: 500;
}

.btn-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #ffffff;
  border-radius: 50%;
  display: inline-block;
  animation: btnSpin 0.7s linear infinite;
  margin-right: 6px;
  vertical-align: middle;
}

.auth-submit-btn:disabled {
  opacity: 0.75;
  cursor: not-allowed;
  transform: none !important;
}

@keyframes btnSpin {
  to {
    transform: rotate(360deg);
  }
}
</style>

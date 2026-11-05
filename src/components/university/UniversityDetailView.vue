<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useUniversityDashboard, formatStatus, statusClass } from '../../composables/useUniversityDashboard'
import UniversityProgramsPanel from './UniversityProgramsPanel.vue'

const props = defineProps({
  university: {
    type: Object,
    default: null,
  },
})

defineEmits(['back'])

const { isSaving, updateUniversity, normalizeCourses } = useUniversityDashboard()

const form = reactive({
  name: '',
  abbreviation: '',
  type: 'Public',
  website: '',
  address: '',
})

const errors = reactive({
  name: '',
  abbreviation: '',
  type: '',
  website: '',
  address: '',
})

const touched = reactive({
  name: false,
  abbreviation: false,
  type: false,
  website: false,
  address: false,
})

const programs = ref([])

function validateField(field) {
  if (field === 'abbreviation') {
    if (form.abbreviation && form.abbreviation.trim().length > 15) {
      errors.abbreviation = 'Abbreviation must not exceed 15 characters'
    } else {
      errors.abbreviation = ''
    }
  }

  if (field === 'type') {
    errors.type = form.type ? '' : 'Institution type is required'
  }

  if (field === 'website') {
    const val = form.website?.trim()
    if (val) {
      if (val.length > 120) {
        errors.website = 'Website must not exceed 120 characters'
      } else if (!val.startsWith('http://') && !val.startsWith('https://')) {
        errors.website = 'URL must start with http:// or https://'
      } else {
        try {
          const parsed = new URL(val)
          if (!parsed.hostname || !parsed.hostname.includes('.')) {
            errors.website = 'Please enter a valid web domain (e.g., https://example.edu.ph)'
          } else {
            errors.website = ''
          }
        } catch {
          errors.website = 'Please enter a valid website URL'
        }
      }
    } else {
      errors.website = ''
    }
  }

  if (field === 'address') {
    if (form.address && form.address.trim().length > 150) {
      errors.address = 'Address must not exceed 150 characters'
    } else {
      errors.address = ''
    }
  }
}

function validateAll() {
  Object.keys(touched).forEach((key) => {
    touched[key] = true
    validateField(key)
  })
  return !errors.abbreviation && !errors.type && !errors.website && !errors.address
}

watch(
  () => props.university,
  (school) => {
    if (school) {
      form.name = school.name || ''
      form.abbreviation = school.abbreviation || ''
      form.type = school.institution_type || 'Public'
      form.website = school.website || ''
      form.address = school.address || ''
      programs.value = normalizeCourses(school.courses || [])
      Object.keys(errors).forEach((key) => {
        errors[key] = ''
      })
      Object.keys(touched).forEach((key) => {
        touched[key] = false
      })
    }
  },
  { immediate: true },
)

const canEditUniversityDetails = computed(() => {
  const status = String(props.university?.status || 'approved').toLowerCase()
  return status === 'approved'
})

const profileCompleteness = computed(() => {
  const fields = [form.name, form.abbreviation, form.type, form.website, form.address]
  return Math.round((fields.filter((f) => f?.trim()).length / fields.length) * 100)
})

async function onSave() {
  if (isSaving.value || !canEditUniversityDetails.value) return
  if (!validateAll()) return

  const payload = {
    name: form.name?.trim(),
    website: form.website?.trim() || null,
    address: form.address?.trim() || null,
    abbreviation: form.abbreviation?.trim() || null,
    institution_type: form.type,
    course_ids: programs.value.map((p) => p.id),
  }

  await updateUniversity(props.university.id, payload)
}

function handleProgramsUpdated(updated) {
  programs.value = updated
}
</script>

<template>
  <div class="university-view detail-view">
    <div class="university-heading">
      <div>
        <button type="button" class="back-btn" @click="$emit('back')">
          ← Back to Universities
        </button>
        <p class="eyebrow">UNIVERSITY PROFILE</p>
        <h1>{{ university?.name || form.name }}</h1>
        <p>
          {{ canEditUniversityDetails
            ? 'Edit university information and review its current offering analytics.'
            : 'This university cannot be edited while its application is pending or declined.' }}
        </p>
      </div>
      <span class="profile-status" :class="statusClass(university?.status)">
        {{ formatStatus(university?.status) || 'Approved' }}
      </span>
    </div>

    <div
      v-if="university?.status === 'rejected' || university?.status === 'declined'"
      class="rejection-reason-notice"
      role="alert"
    >
      <strong>Reason for decline</strong>
      <p>{{ university.rejection_reason || 'No rejection reason was provided.' }}</p>
    </div>

    <div
      v-if="university?.edit_status === 'pending'"
      class="pending-edit-notice"
      role="alert"
    >
      <div class="pending-edit-icon" aria-hidden="true">ℹ</div>
      <div>
        <strong>Pending Edits Under Review</strong>
        <p>Your recent profile update request has been submitted and is currently queued for administrator approval. Your live university profile remains active with its current details until edits are approved.</p>
      </div>
    </div>

    <div
      v-if="university?.edit_status === 'rejected'"
      class="rejection-reason-notice"
      role="alert"
    >
      <strong>Recent Edit Request Declined</strong>
      <p>{{ university.edit_rejection_reason || 'No specific reason was provided by the administrator.' }}</p>
    </div>

    <div class="analytics-grid">
      <article class="analytics-card">
        <span class="analytics-label">Programs offered</span>
        <strong>{{ programs.length }}</strong>
        <span class="analytics-note">Courses linked to this university</span>
      </article>
      <article class="analytics-card">
        <span class="analytics-label">Institution type</span>
        <strong>{{ form.type || 'N/A' }}</strong>
        <span class="analytics-note">Current university classification</span>
      </article>
      <article class="analytics-card">
        <span class="analytics-label">Profile completeness</span>
        <strong>{{ profileCompleteness }}%</strong>
        <span class="analytics-note">Based on saved profile fields</span>
      </article>
    </div>

    <form class="university-form-card detail-form-card" @submit.prevent="onSave">
      <div class="detail-form-heading">
        <div>
          <h2>University information</h2>
          <p>Changes are saved to your institution profile.</p>
        </div>
        <button
          type="submit"
          class="primary-btn"
          :disabled="isSaving || !canEditUniversityDetails"
        >
          <span v-if="isSaving" class="btn-spinner" aria-hidden="true"></span>
          <span>{{ isSaving ? 'Saving...' : 'Save Changes' }}</span>
        </button>
      </div>

      <div class="university-form-fields">
        <div class="form-group form-group-wide">
          <label for="detail-university-name">
            University Name
            <span class="required-star" aria-hidden="true">*</span>
          </label>
          <input
            id="detail-university-name"
            v-model="form.name"
            disabled
            placeholder="e.g. University of the Philippines"
          />
        </div>

        <div class="form-row">
          <div class="form-group">
            <label for="detail-abbreviation">Abbreviation</label>
            <input
              id="detail-abbreviation"
              v-model="form.abbreviation"
              :disabled="!canEditUniversityDetails"
              placeholder="e.g. UPD, ADMU"
              maxlength="15"
              :class="{
                'has-error': touched.abbreviation && errors.abbreviation,
                'is-valid': touched.abbreviation && !errors.abbreviation && form.abbreviation?.trim(),
              }"
              @blur="touched.abbreviation = true; validateField('abbreviation')"
              @input="touched.abbreviation && validateField('abbreviation')"
            />
            <span v-if="touched.abbreviation && errors.abbreviation" class="field-error-msg" role="alert">
              {{ errors.abbreviation }}
            </span>
          </div>

          <div class="form-group">
            <label for="detail-institution-type">
              Institution Type
              <span class="required-star" aria-hidden="true">*</span>
            </label>
            <select
              id="detail-institution-type"
              v-model="form.type"
              :disabled="!canEditUniversityDetails"
              @change="validateField('type')"
            >
              <option>Public</option>
              <option>Private</option>
              <option>Community College</option>
            </select>
          </div>
        </div>

        <div class="form-group form-group-wide">
          <label for="detail-website">University Website</label>
          <input
            id="detail-website"
            v-model="form.website"
            :disabled="!canEditUniversityDetails"
            type="url"
            placeholder="https://www.example.edu.ph"
            maxlength="120"
            :class="{
              'has-error': touched.website && errors.website,
              'is-valid': touched.website && !errors.website && form.website?.trim(),
            }"
            @blur="touched.website = true; validateField('website')"
            @input="touched.website && validateField('website')"
          />
          <span v-if="touched.website && errors.website" class="field-error-msg" role="alert">
            {{ errors.website }}
          </span>
        </div>

        <div class="form-group form-group-wide">
          <label for="detail-address">Address</label>
          <input
            id="detail-address"
            v-model="form.address"
            :disabled="!canEditUniversityDetails"
            placeholder="Campus address (e.g., Diliman, Quezon City)"
            maxlength="150"
            :class="{
              'has-error': touched.address && errors.address,
              'is-valid': touched.address && !errors.address && form.address?.trim(),
            }"
            @blur="touched.address = true; validateField('address')"
            @input="touched.address && validateField('address')"
          />
          <span v-if="touched.address && errors.address" class="field-error-msg" role="alert">
            {{ errors.address }}
          </span>
        </div>
      </div>
    </form>

    <UniversityProgramsPanel
      :programs="programs"
      :disabled="!canEditUniversityDetails"
      :is-detail="true"
      :school-id="university?.id"
      @programs-updated="handleProgramsUpdated"
    />
  </div>
</template>

<style scoped>
.university-view {
  max-width: 1080px;
  margin: 0 auto;
}

.university-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 30px;
}

.eyebrow {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 1px;
  color: var(--blue);
  margin-bottom: 4px;
}

.university-heading h1 {
  color: var(--blue-dark);
  font-family: 'Playfair Display', serif;
  font-size: clamp(32px, 4vw, 44px);
  margin-bottom: 8px;
}

.university-heading > div > p:last-child {
  color: var(--muted);
}

.back-btn {
  background: none;
  border: 0;
  color: var(--blue);
  cursor: pointer;
  font: 700 13px 'DM Sans', sans-serif;
  margin-bottom: 20px;
  padding: 0;
}

.profile-status {
  border-radius: 999px;
  font-size: 13px;
  font-weight: 700;
  padding: 8px 14px;
  white-space: nowrap;
  text-transform: capitalize;
}

.profile-status.approved {
  background: #eaf9f1;
  color: #16814c;
}

.profile-status.pending {
  background: #fff8ec;
  color: #d88a27;
}

.profile-status.declined {
  background: #fdf2f2;
  color: #dc4d58;
}

.rejection-reason-notice {
  margin: 18px 0;
  padding: 14px 16px;
  border: 1px solid #fecaca;
  border-left: 4px solid #dc2626;
  border-radius: 10px;
  background: #fef2f2;
  color: #991b1b;
}

.rejection-reason-notice strong {
  display: block;
  margin-bottom: 4px;
  font-size: 13px;
}

.rejection-reason-notice p {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
}

.pending-edit-notice {
  margin: 18px 0;
  padding: 14px 16px;
  border: 1px solid #ddd6fe;
  border-left: 4px solid #7c3aed;
  border-radius: 10px;
  background: #f5f3ff;
  color: #5b21b6;
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.pending-edit-icon {
  font-size: 16px;
  font-weight: 800;
  color: #7c3aed;
  line-height: 1.4;
}

.pending-edit-notice strong {
  display: block;
  margin-bottom: 4px;
  font-size: 13px;
}

.pending-edit-notice p {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
}

.analytics-grid {
  display: grid;
  gap: 16px;
  grid-template-columns: repeat(3, 1fr);
  margin-bottom: 22px;
}

.analytics-card {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 20px;
}

.analytics-label {
  color: var(--muted);
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
}

.analytics-card strong {
  color: var(--blue-dark);
  font-size: 28px;
}

.analytics-note {
  color: var(--muted);
  font-size: 13px;
}

.university-form-card {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 16px;
  box-shadow: 0 10px 28px rgba(18, 52, 91, 0.06);
}

.detail-form-card {
  display: block;
  margin-bottom: 22px;
  padding: 30px;
}

.detail-form-heading {
  align-items: center;
  border-bottom: 1px solid var(--border);
  display: flex;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 20px;
  padding-bottom: 18px;
}

.detail-form-heading h2 {
  color: var(--blue-dark);
  font-size: 19px;
  margin-bottom: 5px;
}

.detail-form-heading p {
  color: var(--muted);
  font-size: 13px;
  margin: 0;
}

.university-form-fields {
  display: grid;
  gap: 12px;
}

.form-group-wide {
  grid-column: 1 / -1;
}

.form-group label {
  color: var(--blue-dark);
  display: block;
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 6px;
}

.required-star {
  color: #dc2626;
  font-weight: 700;
  margin-left: 3px;
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.form-group input,
.form-group select {
  width: 100%;
  padding: 10px 14px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 14px;
  font-family: inherit;
  outline: none;
  background: #ffffff;
  transition: all 0.2s;
}

.form-group input:focus,
.form-group select:focus {
  border-color: var(--blue);
  box-shadow: 0 0 0 3px rgba(37, 99, 166, 0.15);
}

.form-group input:disabled,
.form-group select:disabled {
  background: #f8fafc;
  cursor: not-allowed;
  opacity: 0.8;
}

.field-error-msg {
  display: block;
  color: #dc2626;
  font-size: 12px;
  margin-top: 4px;
}

.primary-btn {
  background: var(--blue, #1a56db);
  color: #ffffff;
  border: none;
  border-radius: 8px;
  padding: 10px 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-family: inherit;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.primary-btn:hover:not(:disabled) {
  background: var(--blue-dark, #12345b);
}

.primary-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.btn-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #ffffff;
  border-radius: 50%;
  display: inline-block;
  animation: btnSpin 0.7s linear infinite;
}

@keyframes btnSpin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 760px) {
  .university-heading {
    align-items: flex-start;
    flex-direction: column;
  }
  .analytics-grid {
    grid-template-columns: 1fr;
  }
  .detail-form-heading {
    align-items: flex-start;
    flex-direction: column;
  }
  .form-row {
    grid-template-columns: 1fr;
  }
}
</style>

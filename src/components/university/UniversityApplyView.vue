<script setup>
import { reactive, ref } from 'vue'
import { useUniversityDashboard } from '../../composables/useUniversityDashboard'
import { useToast } from '../../composables/useToast'
import MapPicker from '../MapPicker.vue'
import UniversityProgramsPanel from './UniversityProgramsPanel.vue'
import { normalizeCourseName } from '../../utils/parseBulkCourses'
import { nearestPlaceName } from '../../utils/geo'

const {
  isSaving,
  institutionName,
  pendingUniversityCount,
  submissionLimitReached,
  createUniversity,
} = useUniversityDashboard()

const { showToast } = useToast()

const form = reactive({
  name: '',
  abbreviation: '',
  type: 'Public',
  website: '',
  address: '',
  latitude: null,
  longitude: null,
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
const missingProgramRequests = ref([])
const pinConfirmed = ref(false)
const isMapOpen = ref(true)
const mapSearchQuery = ref('')
let reverseGeocodeRequest = 0

function validateField(field) {
  if (field === 'name') {
    if (!form.name || !form.name.trim()) {
      errors.name = 'University name is required'
    } else if (form.name.trim().length < 2) {
      errors.name = 'University name must be at least 2 characters'
    } else if (form.name.trim().length > 100) {
      errors.name = 'University name must not exceed 100 characters'
    } else {
      errors.name = ''
    }
  }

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
  return !errors.name && !errors.abbreviation && !errors.type && !errors.website && !errors.address
}

function handleAddProgramLocal(course) {
  programs.value.push(course)
}

function handleRemoveProgramLocal(index) {
  programs.value.splice(index, 1)
}

function handleProgramAcronymUpdated({ id, code }) {
  const program = programs.value.find((item) => String(item.id) === String(id))
  if (program) program.code = code
}

function handleMissingPrograms(requests) {
  const existing = new Set(missingProgramRequests.value.map((program) => normalizeCourseName(program.course_name)))
  for (const program of requests) {
    const key = normalizeCourseName(program.course_name)
    if (key && !existing.has(key)) {
      missingProgramRequests.value.push(program)
      existing.add(key)
    }
  }
}

async function fillAddressFromPin(point) {
  const requestId = ++reverseGeocodeRequest
  try {
    const resolved = await nearestPlaceName(point.lat, point.lng)
    if (requestId !== reverseGeocodeRequest || !resolved) return
    form.address = resolved.slice(0, 150)
    validateField('address')
  } catch {
    // Keep existing address if reverse geocoding is temporarily unavailable
  }
}

function handleAddressInput() {
  mapSearchQuery.value = form.address
  if (touched.address) validateField('address')
}

function handlePinMoved(point) {
  form.latitude = point.lat
  form.longitude = point.lng
  pinConfirmed.value = false
  fillAddressFromPin(point)
}

function handlePinLocated(point) {
  form.latitude = point.lat
  form.longitude = point.lng
  pinConfirmed.value = false
}

function handlePinPicked(point) {
  form.latitude = point.lat
  form.longitude = point.lng
  pinConfirmed.value = true
  isMapOpen.value = false
  fillAddressFromPin(point)
}

async function onSubmit() {
  if (isSaving.value || submissionLimitReached.value) return

  if (!validateAll()) {
    showToast('Please fix the highlighted form errors before submitting.', 'Validation Error')
    return
  }

  const payload = {
    name: form.name?.trim(),
    website: form.website?.trim() || null,
    address: form.address?.trim() || null,
    abbreviation: form.abbreviation?.trim() || null,
    institution_type: form.type,
    latitude: form.latitude,
    longitude: form.longitude,
    course_ids: programs.value.map((p) => p.id),
    course_acronyms: Object.fromEntries(
      programs.value.map((program) => [program.id, program.code?.trim() || null]),
    ),
    program_requests: missingProgramRequests.value,
  }

  const result = await createUniversity(payload)
  if (result.success) {
    form.name = ''
    form.abbreviation = ''
    form.type = 'Public'
    form.website = ''
    form.address = ''
    form.latitude = null
    form.longitude = null
    mapSearchQuery.value = ''
    pinConfirmed.value = false
    isMapOpen.value = true
    programs.value = []
    missingProgramRequests.value = []
    Object.keys(errors).forEach((key) => {
      errors[key] = ''
    })
    Object.keys(touched).forEach((key) => {
      touched[key] = false
    })
  }
}
</script>

<template>
  <div class="university-view apply-view">
    <div class="university-heading">
      <div>
        <p class="eyebrow">INSTITUTION PORTAL</p>
        <h1>Submit University</h1>
        <p>Submit a new university request for review on Kolehiyohoo.</p>
      </div>
    </div>

    <div v-if="submissionLimitReached" class="submission-limit-notice" role="alert">
      <strong>Submission limit reached</strong>
      <p>
        You already have {{ pendingUniversityCount }} university requests pending review.
        Please wait for an admin decision before submitting another university.
      </p>
    </div>

    <form class="university-form-card" @submit.prevent="onSubmit">
      <div class="university-form-fields">
        <div class="form-group form-group-wide">
          <label for="university-name">
            University Name
            <span class="required-star" aria-hidden="true">*</span>
          </label>
          <input
            id="university-name"
            v-model="form.name"
            placeholder="e.g. University of the Philippines"
            maxlength="100"
            :disabled="submissionLimitReached"
            :class="{
              'has-error': touched.name && errors.name,
              'is-valid': touched.name && !errors.name && form.name?.trim(),
            }"
            @blur="touched.name = true; validateField('name')"
            @input="touched.name && validateField('name')"
          />
          <span v-if="touched.name && errors.name" class="field-error-msg" role="alert">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            {{ errors.name }}
          </span>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label for="university-abbreviation">University Abbreviation</label>
            <input
              id="university-abbreviation"
              v-model="form.abbreviation"
              placeholder="e.g. UPD, ADMU"
              maxlength="15"
              :disabled="submissionLimitReached"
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
            <label for="institution-type">
              Institution Type
              <span class="required-star" aria-hidden="true">*</span>
            </label>
            <select
              id="institution-type"
              v-model="form.type"
              :disabled="submissionLimitReached"
              @change="validateField('type')"
            >
              <option>Public</option>
              <option>Private</option>
              <option>Community College</option>
            </select>
          </div>
        </div>

        <div class="form-group form-group-wide">
          <label for="university-website">University Website</label>
          <input
            id="university-website"
            v-model="form.website"
            type="url"
            placeholder="https://www.example.edu.ph"
            maxlength="120"
            :disabled="submissionLimitReached"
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
          <label for="university-address">Address</label>
          <input
            id="university-address"
            v-model="form.address"
            placeholder="Campus address connected to maps"
            maxlength="150"
            :disabled="submissionLimitReached"
            :class="{
              'has-error': touched.address && errors.address,
              'is-valid': touched.address && !errors.address && form.address?.trim(),
            }"
            @blur="touched.address = true; validateField('address')"
            @input="handleAddressInput"
          />
          <span v-if="touched.address && errors.address" class="field-error-msg" role="alert">
            {{ errors.address }}
          </span>
        </div>
      </div>

      <MapPicker
        v-if="isMapOpen"
        class="institution-map-picker"
        :full-width="false"
        :center="form.latitude != null ? { lat: form.latitude, lng: form.longitude } : undefined"
        :initial-pin="form.latitude != null ? { lat: form.latitude, lng: form.longitude } : null"
        :search-query="mapSearchQuery"
        :auto-pin-on-search="true"
        label="your institution"
        @pin-moved="handlePinMoved"
        @pin-located="handlePinLocated"
        @pick="handlePinPicked"
        @close="isMapOpen = false"
      />
      <div v-else class="location-summary">
        <strong>{{ form.latitude != null ? 'Institution pin selected' : 'No institution pin selected' }}</strong>
        <span v-if="form.latitude != null">
          {{ form.latitude.toFixed(5) }}, {{ form.longitude.toFixed(5) }}
        </span>
        <span v-if="pinConfirmed" class="map-save-note">
          Pin selected. Submit the request to save it.
        </span>
        <button type="button" class="change-pin-btn" @click="isMapOpen = true">
          {{ form.latitude != null ? 'Change pin' : 'Choose location' }}
        </button>
      </div>

      <UniversityProgramsPanel
        :programs="programs"
        :disabled="submissionLimitReached"
        :is-detail="false"
        @add-local="handleAddProgramLocal"
        @remove-local="handleRemoveProgramLocal"
        @program-acronym-updated="handleProgramAcronymUpdated"
        @missing-programs="handleMissingPrograms"
      />
      <p v-if="missingProgramRequests.length" class="pending-program-requests">
        {{ missingProgramRequests.length }} new program request(s) will be sent to the admin review queue with this submission.
      </p>

      <div class="form-actions">
        <span class="applying-institution-label">Applying as {{ institutionName }}</span>
        <button
          type="submit"
          class="primary-btn submit-request-btn"
          :disabled="isSaving || submissionLimitReached"
        >
          <span v-if="isSaving" class="btn-spinner" aria-hidden="true"></span>
          <span>{{ isSaving ? 'Submitting...' : 'Submit University Request' }}</span>
        </button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.university-view {
  max-width: 1080px;
  margin: 0 auto;
}

.pending-program-requests {
  margin: -8px 0 16px;
  color: var(--muted);
  font-size: 13px;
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

.submission-limit-notice {
  background: #fff8ec;
  border: 1px solid #f1d39b;
  border-radius: 12px;
  color: #785421;
  margin-bottom: 22px;
  padding: 16px 18px;
}

.submission-limit-notice strong {
  color: #854d0e;
  display: block;
  font-size: 14px;
  margin-bottom: 4px;
}

.submission-limit-notice p {
  font-size: 13px;
  line-height: 1.5;
  margin: 0;
}

.university-form-card {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 16px;
  box-shadow: 0 10px 28px rgba(18, 52, 91, 0.06);
  display: grid;
  gap: 24px;
  grid-template-columns: minmax(0, 1.15fr) minmax(280px, 0.85fr);
  padding: 30px;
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
  background: var(--input-bg);
  color: var(--text);
  transition: all 0.2s;
}

.form-group input:focus,
.form-group select:focus {
  border-color: var(--blue);
  box-shadow: 0 0 0 3px rgba(37, 99, 166, 0.15);
}

.form-group input.has-error {
  border-color: #ef4444;
  background-color: #fffbfa;
}

.field-error-msg {
  display: flex;
  align-items: center;
  gap: 5px;
  color: #dc2626;
  font-size: 12px;
  margin-top: 4px;
}

.form-actions {
  align-items: center;
  display: flex;
  justify-content: space-between;
  gap: 16px;
  grid-column: 1 / -1;
  margin-top: 8px;
}

.map-save-note {
  grid-column: 1 / -1;
  margin: -14px 0 0;
  color: #16814c;
  font-size: 13px;
  font-weight: 600;
}

.location-summary {
  min-height: 340px;
  padding: 22px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 8px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: #f8fbff;
  color: var(--muted);
  font-size: 13px;
  text-align: center;
}

.location-summary strong {
  color: var(--blue-dark);
  font-size: 14px;
}

.change-pin-btn {
  margin-top: 6px;
  padding: 8px 12px;
  border: 1px solid var(--blue);
  border-radius: 7px;
  background: #fff;
  color: var(--blue);
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.applying-institution-label {
  color: var(--muted);
  font-size: 13.5px;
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
  .university-form-card {
    display: flex;
    flex-direction: column;
    padding: 20px;
  }
  .form-row {
    grid-template-columns: 1fr;
  }
  .form-actions {
    align-items: flex-start;
    flex-direction: column;
  }
}

[data-theme='dark'] .submission-limit-notice {
  background: rgba(245, 158, 11, 0.12);
  border-color: rgba(245, 158, 11, 0.3);
  color: #fde68a;
}

[data-theme='dark'] .submission-limit-notice strong {
  color: #fbbf24;
}
</style>

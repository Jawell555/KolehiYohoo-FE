<script setup>
import { computed, onUnmounted, reactive, ref, watch } from 'vue'
import { useUniversityDashboard, formatStatus, statusClass } from '../../composables/useUniversityDashboard'
import { useToast } from '../../composables/useToast'
import MapPicker from '../MapPicker.vue'
import RouteManager from '../RouteManager.vue'
import { loadCloudinary } from '../../utils/cloudinary'
import { nearestPlaceName } from '../../utils/geo'
import UniversityProgramsPanel from './UniversityProgramsPanel.vue'
import UniversityRequirementsPanel from './UniversityRequirementsPanel.vue'
import UniversityAnalyticsTab from './UniversityAnalyticsTab.vue'

const props = defineProps({
  university: {
    type: Object,
    default: null,
  },
})

defineEmits(['back'])

const activeDetailTab = ref('profile')

const {
  isSaving,
  updateUniversity,
  normalizeCourses,
  normalizeRequirements,
  courseCatalog,
  requirementCatalog,
} = useUniversityDashboard()
const { showToast } = useToast()

const form = reactive({
  name: '',
  abbreviation: '',
  type: 'Public',
  website: '',
  address: '',
  cover_image_url: '',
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
const requirements = ref([])
const pinConfirmed = ref(false)
const isMapOpen = ref(true)
const mapSearchQuery = ref('')
let reverseGeocodeRequest = 0

function validateField(field) {
  if (field === 'name') {
    if (!form.name || !form.name.trim()) {
      errors.name = 'University name is required'
    } else if (form.name.trim().length > 150) {
      errors.name = 'University name must not exceed 150 characters'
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

function isFieldPending(field) {
  if (props.university?.edit_status !== 'pending' || !props.university?.pending_edit) {
    return false
  }
  return Object.prototype.hasOwnProperty.call(props.university.pending_edit, field)
}

const displayedName = computed(() => {
  if (props.university?.edit_status === 'pending' && props.university?.pending_edit?.name) {
    return props.university.pending_edit.name
  }
  return props.university?.name || form.name || 'University Profile'
})

watch(
  () => props.university,
  (school) => {
    if (school) {
      const isPending = school.edit_status === 'pending'
      const pending = isPending && school.pending_edit ? school.pending_edit : {}

      // Preview submitted edit request values if edits are pending, otherwise live values
      form.name = pending.name !== undefined ? pending.name : (school.name || '')
      form.abbreviation = pending.abbreviation !== undefined ? (pending.abbreviation || '') : (school.abbreviation || '')
      form.type = school.institution_type || 'Public'
      form.website = pending.website !== undefined ? (pending.website || '') : (school.website || '')
      form.address = pending.address !== undefined ? (pending.address || '') : (school.address || '')
      form.cover_image_url = pending.cover_image_url !== undefined ? (pending.cover_image_url || '') : (school.cover_image_url || '')
      form.latitude = pending.latitude !== undefined ? pending.latitude : school.latitude
      form.longitude = pending.longitude !== undefined ? pending.longitude : school.longitude
      mapSearchQuery.value = ''
      reverseGeocodeRequest += 1

      if (isPending && (Array.isArray(pending.course_ids) || pending.course_acronyms)) {
        if (school.proposed_courses && school.proposed_courses.length > 0) {
          programs.value = normalizeCourses(school.proposed_courses)
        } else if (Array.isArray(pending.course_ids) && pending.course_ids.length > 0 && courseCatalog.value?.length) {
          const matched = courseCatalog.value.filter((c) => pending.course_ids.includes(c.id))
          programs.value = normalizeCourses(matched)
        } else if (pending.course_acronyms) {
          programs.value = normalizeCourses(school.courses || [])
        } else {
          programs.value = []
        }
      } else {
        programs.value = normalizeCourses(school.courses || [])
      }

      if (isPending && Array.isArray(pending.requirement_ids)) {
        if (school.proposed_requirements && school.proposed_requirements.length > 0) {
          requirements.value = normalizeRequirements(school.proposed_requirements)
        } else if (pending.requirement_ids.length > 0 && requirementCatalog.value?.length) {
          const matchedReqs = requirementCatalog.value.filter((r) => pending.requirement_ids.includes(r.id))
          requirements.value = normalizeRequirements(matchedReqs)
        } else {
          requirements.value = []
        }
      } else {
        requirements.value = normalizeRequirements(school.requirements || [])
      }

      Object.keys(errors).forEach((key) => {
        errors[key] = ''
      })
      Object.keys(touched).forEach((key) => {
        touched[key] = false
      })
      pinConfirmed.value = false
      isMapOpen.value = true
    }
  },
  { immediate: true },
)

const canEditUniversityDetails = computed(() => {
  const status = String(props.university?.status || 'approved').toLowerCase()
  return status === 'approved'
})

const routeSchool = computed(() => {
  if (!props.university?.id) return null
  return {
    ...props.university,
    name: form.name || props.university.name,
    latitude: form.latitude ?? props.university.latitude,
    longitude: form.longitude ?? props.university.longitude,
  }
})

const profileCompleteness = computed(() => {
  const fields = [form.name, form.abbreviation, form.type, form.website, form.address, form.cover_image_url]
  return Math.round((fields.filter((f) => f?.trim()).length / fields.length) * 100)
})

const isWidgetOpening = ref(false)
let cloudinaryWidget = null
let widgetTimeoutTimer = null

function resetWidgetLoading() {
  isWidgetOpening.value = false
  if (widgetTimeoutTimer) {
    clearTimeout(widgetTimeoutTimer)
    widgetTimeoutTimer = null
  }
}

onUnmounted(() => {
  resetWidgetLoading()
  if (cloudinaryWidget) {
    try {
      cloudinaryWidget.destroy?.()
    } catch {
      // Ignore cleanup error
    }
    cloudinaryWidget = null
  }
})

async function openCloudinaryWidget() {
  if (!canEditUniversityDetails.value || isWidgetOpening.value) return

  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_PRESET

  if (!cloudName || !uploadPreset) {
    showToast('Cloudinary credentials missing in .env', 'Error')
    return
  }

  isWidgetOpening.value = true

  try {
    const cloudinary = await loadCloudinary()
    if (!cloudinary) {
      showToast('Cloudinary widget is still loading. Please try again in a moment.', 'Warning')
      isWidgetOpening.value = false
      return
    }

    // Fallback timer so button never stays stuck if network fails to open widget
    widgetTimeoutTimer = setTimeout(() => {
      resetWidgetLoading()
    }, 6000)

    if (!cloudinaryWidget) {
      cloudinaryWidget = cloudinary.createUploadWidget(
        {
          cloudName,
          uploadPreset,
          folder: 'kolehiyohoo/schools',
          multiple: false,
          cropping: true,
          croppingAspectRatio: 2.5,
          resourceType: 'image',
          maxFileSize: 5000000,
          clientAllowedFormats: ['png', 'jpg', 'jpeg', 'webp'],
        },
        (error, result) => {
          if (error) {
            resetWidgetLoading()
            showToast('Failed to open upload widget: ' + (error.message || 'Unknown error'), 'Error')
            return
          }

          if (result) {
            if (result.event === 'display-changed') {
              if (result.info === 'shown' || result.info === 'hidden') {
                resetWidgetLoading()
              }
            } else if (result.event === 'close') {
              resetWidgetLoading()
            } else if (result.event === 'success') {
              resetWidgetLoading()
              form.cover_image_url = result.info.secure_url
              showToast('Image uploaded successfully!', 'Success')
            }
          }
        },
      )
    }

    cloudinaryWidget.open()
  } catch (err) {
    resetWidgetLoading()
    showToast(err.message || 'Failed to initialize upload widget', 'Error')
  }
}

async function onSave() {
  if (isSaving.value || !canEditUniversityDetails.value) return
  if (!validateAll()) return

  const payload = {
    name: form.name?.trim(),
    website: form.website?.trim() || null,
    address: form.address?.trim() || null,
    abbreviation: form.abbreviation?.trim() || null,
    institution_type: form.type,
    cover_image_url: form.cover_image_url?.trim() || null,
    latitude: form.latitude,
    longitude: form.longitude,
  }

  await updateUniversity(props.university.id, payload)
}

function handleProgramsUpdated(updated) {
  programs.value = updated
}

function handleRequirementsUpdated(updated) {
  requirements.value = updated
}
</script>

<template>
  <div class="university-view detail-view">
    <div class="university-heading">
      <div>
        <button type="button" class="back-btn" @click="$emit('back')">
          ← Back to Universities
        </button>
        <h1>{{ displayedName }}</h1>
        <p>
          {{ canEditUniversityDetails
            ? 'Edit university information and review its current offering analytics.'
            : 'This university cannot be edited while its application is pending or declined.' }}
        </p>
      </div>
      <div class="header-status-wrapper">
        <span class="profile-status" :class="statusClass(university?.status)">
          {{ formatStatus(university?.status) || 'Approved' }}
        </span>
        <span
          v-if="university?.edit_status === 'pending'"
          class="edit-pending-badge"
        >
          Pending Edits Under Review
        </span>
      </div>
    </div>

    <!-- 2-Tab Navigation Bar -->
    <div class="detail-tabs-bar" role="tablist" aria-label="University dashboard views">
      <button
        type="button"
        role="tab"
        class="detail-tab-btn"
        :class="{ active: activeDetailTab === 'profile' }"
        :aria-selected="activeDetailTab === 'profile'"
        @click="activeDetailTab = 'profile'"
      >
        <span>Profile & Programs</span>
      </button>

      <button
        type="button"
        role="tab"
        class="detail-tab-btn"
        :class="{ active: activeDetailTab === 'analytics' }"
        :aria-selected="activeDetailTab === 'analytics'"
        @click="activeDetailTab = 'analytics'"
      >
        <span>Analytics</span>
      </button>
    </div>

    <!-- Tab 1: Profile & Programs -->
    <div v-show="activeDetailTab === 'profile'" class="detail-tab-pane">
      <!-- Edit & Review Status Notices -->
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
          <p>Your recent profile update request has been submitted and is currently queued for administrator approval. The form and programs below preview your submitted changes awaiting approval. Your live university profile remains active with its current details until edits are approved.</p>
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
      <!-- Simple Summary Analytics (Restored 3 Summary Cards) -->
      <div class="analytics-grid">
        <article class="analytics-card">
          <span class="analytics-label">Programs offered</span>
          <strong>{{ programs.length }}</strong>
          <span class="analytics-note">
            {{ isFieldPending('course_ids') ? 'Pending proposed programs count' : 'Courses linked to this university' }}
          </span>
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

      <!-- University Information Edit Card -->
      <form class="profile-card" @submit.prevent="onSave">
        <!-- Card Header with Save Changes Button -->
        <div class="card-header-row">
          <div>
            <h2>University information</h2>
            <p>Changes are saved to your institution profile.</p>
          </div>
          <button
            type="submit"
            class="primary-btn save-btn"
            :disabled="isSaving || !canEditUniversityDetails"
          >
            <span v-if="isSaving" class="btn-spinner" aria-hidden="true"></span>
            <span>{{ isSaving ? 'Saving...' : 'Save Changes' }}</span>
          </button>
        </div>

        <!-- Full-Width Cover / Banner Image on Top (Full Field across the card) -->
        <div class="banner-upload-section">
          <div class="label-with-badge">
            <label class="section-label">School Cover / Banner Image</label>
            <span
              v-if="isFieldPending('cover_image_url')"
              class="pending-field-pill"
            >
              Banner Update Pending Approval
            </span>
          </div>

          <!-- Banner Preview -->
          <div v-if="form.cover_image_url" class="cover-preview-wrapper">
            <img
              :src="form.cover_image_url"
              alt="University cover banner preview"
              class="cover-preview-img"
            />
            <button
              v-if="canEditUniversityDetails"
              type="button"
              class="btn-remove-cover"
              title="Remove image"
              @click="form.cover_image_url = ''"
            >
              ✕ Remove
            </button>
          </div>

          <div class="cover-input-row">
            <input
              v-model="form.cover_image_url"
              type="url"
              :disabled="!canEditUniversityDetails"
              placeholder="https://res.cloudinary.com/... or click Upload Banner"
            />
            <button
              type="button"
              class="btn-upload"
              :class="{ 'is-loading': isWidgetOpening }"
              :disabled="!canEditUniversityDetails || isWidgetOpening"
              :aria-busy="isWidgetOpening"
              @click="openCloudinaryWidget"
            >
              <span v-if="isWidgetOpening" class="btn-spinner" aria-hidden="true" />
              <svg v-else width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              <span>{{ isWidgetOpening ? 'Opening Uploader...' : 'Upload Banner' }}</span>
            </button>
          </div>
          <span class="field-hint">Upload a 2.5:1 landscape cover photo. Changing this image submits an edit request for administrator approval.</span>
          <div
            v-if="isFieldPending('cover_image_url') && university?.cover_image_url && university.cover_image_url !== form.cover_image_url"
            class="live-diff-note"
          >
            Live published banner differs from pending preview above.
            <a :href="university.cover_image_url" target="_blank" rel="noopener noreferrer" class="live-diff-link">View live banner</a>
          </div>
        </div>

        <!-- 2-Column Section below Banner: Left Fields + Right Map Pinning Placeholder -->
        <div class="profile-split-grid">
          <!-- Left: University Information Fields -->
          <div class="fields-col">
            <div class="form-group">
              <div class="label-with-badge">
                <label for="detail-university-name">
                  University Name
                  <span class="required-star" aria-hidden="true">*</span>
                </label>
                <span v-if="isFieldPending('name')" class="pending-field-pill">
                  Pending Review
                </span>
              </div>
              <input
                id="detail-university-name"
                v-model="form.name"
                :disabled="!canEditUniversityDetails"
                placeholder="e.g. University of the Philippines"
                maxlength="150"
                :class="{
                  'has-error': touched.name && errors.name,
                  'is-valid': touched.name && !errors.name && form.name?.trim(),
                }"
                @blur="touched.name = true; validateField('name')"
                @input="touched.name && validateField('name')"
              />
              <span v-if="touched.name && errors.name" class="field-error-msg" role="alert">
                {{ errors.name }}
              </span>
              <span
                v-if="isFieldPending('name') && university?.name && university.name !== form.name"
                class="live-diff-note"
              >
                Live published: <strong>{{ university.name }}</strong>
              </span>
            </div>

            <div class="form-row">
              <div class="form-group">
                <div class="label-with-badge">
                  <label for="detail-abbreviation">University Abbreviation</label>
                  <span v-if="isFieldPending('abbreviation')" class="pending-field-pill">
                    Pending Review
                  </span>
                </div>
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
                <span
                  v-if="isFieldPending('abbreviation') && university?.abbreviation && university.abbreviation !== form.abbreviation"
                  class="live-diff-note"
                >
                  Live published: <strong>{{ university.abbreviation }}</strong>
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

            <div class="form-group">
              <div class="label-with-badge">
                <label for="detail-website">University Website</label>
                <span v-if="isFieldPending('website')" class="pending-field-pill">
                  Pending Review
                </span>
              </div>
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
              <span
                v-if="isFieldPending('website') && university?.website && university.website !== form.website"
                class="live-diff-note"
              >
                Live published: <strong>{{ university.website }}</strong>
              </span>
            </div>

            <div class="form-group">
              <div class="label-with-badge">
                <label for="detail-address">Address</label>
                <span v-if="isFieldPending('address')" class="pending-field-pill">
                  Pending Review
                </span>
              </div>
              <input
                id="detail-address"
                v-model="form.address"
                :disabled="!canEditUniversityDetails"
                placeholder="Campus address connected to maps"
                maxlength="150"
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
              <span
                v-if="isFieldPending('address') && university?.address && university.address !== form.address"
                class="live-diff-note"
              >
                Live published: <strong>{{ university.address }}</strong>
              </span>
            </div>
          </div>

          <MapPicker
            v-if="canEditUniversityDetails && isMapOpen"
            class="institution-map-picker"
            :full-width="false"
            :center="form.latitude != null ? { lat: form.latitude, lng: form.longitude } : undefined"
            :initial-pin="form.latitude != null ? { lat: form.latitude, lng: form.longitude } : null"
            :search-query="mapSearchQuery"
            :auto-pin-on-search="true"
            :label="university?.name || 'your institution'"
            @pin-moved="handlePinMoved"
            @pin-located="handlePinLocated"
            @pick="handlePinPicked"
            @close="isMapOpen = false"
          />
          <div v-else-if="canEditUniversityDetails" class="location-summary">
            <strong>{{ form.latitude != null ? 'Institution pin selected' : 'No institution pin selected' }}</strong>
            <span v-if="form.latitude != null">
              {{ form.latitude.toFixed(5) }}, {{ form.longitude.toFixed(5) }}
            </span>
            <span v-if="pinConfirmed" class="map-save-note">
              Pin selected. Click Save Changes to persist it.
            </span>
            <button type="button" class="change-pin-btn" @click="isMapOpen = true">
              {{ form.latitude != null ? 'Change pin' : 'Choose location' }}
            </button>
          </div>
          <div v-else class="location-unavailable">
            <strong>Location pin</strong>
            <span v-if="university?.latitude != null && university?.longitude != null">
              {{ Number(university.latitude).toFixed(5) }}, {{ Number(university.longitude).toFixed(5) }}
            </span>
            <span v-else>No location pin has been saved yet.</span>
          </div>
        </div>
      </form>

      <!-- Academic Programs Section (Separated into its own distinct card like before) -->
      <UniversityProgramsPanel
        :programs="programs"
        :disabled="!canEditUniversityDetails"
        :is-detail="true"
        :school-id="university?.id"
        :is-pending="isFieldPending('course_ids') || isFieldPending('course_acronyms')"
        :live-count="(university?.courses || []).length"
        @programs-updated="handleProgramsUpdated"
      />

      <!-- Admission Requirements Section -->
      <UniversityRequirementsPanel
        :requirements="requirements"
        :disabled="!canEditUniversityDetails"
        :is-detail="true"
        :school-id="university?.id"
        :is-pending="isFieldPending('requirement_ids')"
        :live-count="(university?.requirements || []).length"
        @requirements-updated="handleRequirementsUpdated"
      />

      <!-- Verified Commute Routes Section -->
      <RouteManager
        v-if="routeSchool"
        :school="routeSchool"
        :disabled="!canEditUniversityDetails"
        :auto-load="true"
      />
    </div>

    <!-- Tab 2: Analytics & Insights -->
    <div v-show="activeDetailTab === 'analytics'" class="detail-tab-pane">
      <UniversityAnalyticsTab
        :university="university"
        :programs="programs"
      />
    </div>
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

/* Tabs Bar */
.detail-tabs-bar {
  display: flex;
  gap: 12px;
  margin-bottom: 26px;
  border-bottom: 1px solid var(--border);
  padding-bottom: 0;
}

.detail-tab-btn {
  align-items: center;
  background: transparent;
  border: none;
  border-bottom: 3px solid transparent;
  color: var(--muted);
  cursor: pointer;
  display: inline-flex;
  font-family: 'DM Sans', sans-serif;
  font-size: 15px;
  font-weight: 600;
  gap: 8px;
  padding: 12px 18px 14px;
  transition: all 0.2s ease;
  position: relative;
  bottom: -1px;
}

.detail-tab-btn:hover {
  color: var(--blue-dark);
}

.detail-tab-btn.active {
  border-bottom-color: var(--blue);
  color: var(--blue-dark);
  font-weight: 700;
}

.tab-icon {
  font-size: 16px;
}

.detail-tab-pane {
  display: flex;
  flex-direction: column;
}

.header-status-wrapper {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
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

[data-theme='dark'] .profile-status.approved {
  background: rgba(22, 129, 76, 0.2);
  color: #4ade80;
}

.profile-status.pending {
  background: #fff8ec;
  color: #d88a27;
}

[data-theme='dark'] .profile-status.pending {
  background: rgba(216, 138, 39, 0.2);
  color: #fbbf24;
}

.profile-status.declined {
  background: #fdf2f2;
  color: #dc4d58;
}

[data-theme='dark'] .profile-status.declined {
  background: rgba(220, 77, 88, 0.2);
  color: #fca5a5;
}

.edit-pending-badge {
  background: #fef3c7;
  color: #b45309;
  border: 1px solid #fde68a;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  padding: 5px 12px;
  letter-spacing: 0.3px;
  text-transform: uppercase;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

[data-theme='dark'] .edit-pending-badge {
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  border-color: rgba(245, 158, 11, 0.35);
}

.live-diff-note {
  display: block;
  font-size: 11.5px;
  color: #92400e;
  background: #fffbeb;
  border: 1px dashed #fde68a;
  border-radius: 6px;
  padding: 4px 8px;
  margin-top: 5px;
}

[data-theme='dark'] .live-diff-note {
  background: rgba(245, 158, 11, 0.12);
  color: #fde68a;
  border-color: rgba(245, 158, 11, 0.35);
}

.live-diff-link {
  color: #b45309;
  font-weight: 600;
  text-decoration: underline;
  margin-left: 4px;
}

[data-theme='dark'] .live-diff-link {
  color: #60a5fa;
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

[data-theme='dark'] .rejection-reason-notice {
  background: rgba(220, 38, 38, 0.15);
  border-color: rgba(220, 38, 38, 0.3);
  border-left-color: #ef4444;
  color: #fca5a5;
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

[data-theme='dark'] .pending-edit-notice {
  background: rgba(124, 58, 237, 0.15);
  border-color: rgba(124, 58, 237, 0.3);
  border-left-color: #a78bfa;
  color: #c4b5fd;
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
  margin-bottom: 24px;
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

.profile-card {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 16px;
  box-shadow: 0 10px 28px rgba(18, 52, 91, 0.06);
  padding: 30px;
  margin-bottom: 24px;
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.card-header-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid #f1f5f9;
  padding-bottom: 18px;
  gap: 16px;
}

.card-header-row h2 {
  color: var(--blue-dark);
  font-size: 19px;
  margin-bottom: 4px;
}

.card-header-row p {
  color: var(--muted);
  font-size: 13px;
  margin: 0;
}

.banner-upload-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-bottom: 22px;
  border-bottom: 1px solid #f1f5f9;
}

.section-label {
  color: var(--blue-dark);
  font-size: 13px;
  font-weight: 600;
}

.profile-split-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(280px, 0.85fr);
  gap: 24px;
  align-items: stretch;
}

.fields-col {
  display: flex;
  flex-direction: column;
  gap: 12px;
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

.form-group input:disabled,
.form-group select:disabled {
  background: var(--pale);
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

.label-with-badge {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}

.pending-field-pill {
  background: #fef3c7;
  border: 1px solid #fde68a;
  border-radius: 999px;
  color: #92400e;
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
}

.cover-preview-wrapper {
  position: relative;
  width: 100%;
  height: 180px;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--border);
  background: var(--pale);
  margin-bottom: 10px;
}

.cover-preview-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.btn-remove-cover {
  position: absolute;
  top: 10px;
  right: 10px;
  background: rgba(15, 23, 42, 0.75);
  color: #ffffff;
  border: none;
  font-size: 11px;
  font-weight: 600;
  padding: 5px 12px;
  border-radius: 6px;
  cursor: pointer;
  backdrop-filter: blur(4px);
  transition: background 0.2s;
}

.btn-remove-cover:hover {
  background: rgba(220, 38, 38, 0.9);
}

.cover-input-row {
  display: flex;
  gap: 8px;
}

.cover-input-row input {
  flex: 1;
}

.btn-upload {
  background: var(--input-bg);
  border: 1px solid var(--border);
  color: var(--text);
  font-size: 13px;
  font-weight: 600;
  padding: 0 16px;
  border-radius: 8px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  transition: all 0.2s;
}

.btn-upload:hover:not(:disabled) {
  background: var(--surface-hover);
  border-color: var(--blue);
  color: var(--blue);
}

.btn-upload:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-upload.is-loading {
  cursor: wait;
  background: var(--surface-hover);
  border-color: var(--blue);
}

.btn-upload .btn-spinner {
  border-color: rgba(18, 52, 91, 0.25);
  border-top-color: var(--blue-dark);
}

.field-hint {
  display: block;
  color: var(--muted);
  font-size: 12px;
  margin-top: 6px;
}

.location-unavailable {
  min-height: 244px;
  padding: 22px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 8px;
  border: 1px dashed #b7cbe0;
  border-radius: 12px;
  color: var(--muted);
  font-size: 13px;
}

.location-unavailable strong {
  color: var(--blue-dark);
  font-size: 14px;
}

.map-save-note {
  grid-column: 1 / -1;
  margin: -14px 0 0;
  color: #16814c;
  font-size: 13px;
  font-weight: 600;
}

.location-summary {
  min-height: 244px;
  padding: 22px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: flex-start;
  gap: 8px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: #f8fbff;
  color: var(--muted);
  font-size: 13px;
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

@media (max-width: 760px) {
  .university-heading {
    align-items: flex-start;
    flex-direction: column;
  }
  .analytics-grid {
    grid-template-columns: 1fr;
  }
  .card-header-row {
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
  }
  .card-header-row .save-btn {
    width: 100%;
  }
  .profile-card {
    padding: 20px;
  }
  .profile-split-grid {
    grid-template-columns: 1fr;
  }
  .location-unavailable {
    min-height: 220px;
  }
  .form-row {
    grid-template-columns: 1fr;
  }
}
</style>

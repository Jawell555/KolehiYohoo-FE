<script setup>
import { computed, nextTick, onBeforeUnmount, onUnmounted, reactive, ref, watch } from 'vue'
import { useAdmin } from '../../composables/useAdmin'
import { useToast } from '../../composables/useToast'
import { useDialogFocus } from '../../composables/useDialogFocus'
import { loadLeaflet } from '../../utils/leaflet'
import { loadCloudinary } from '../../utils/cloudinary'
import { geocodeAddress, nearestPlaceName } from '../../utils/geo'
import AppSelect from '../AppSelect.vue'
import RouteManager from '../RouteManager.vue'
import UniversityProgramsPanel from '../university/UniversityProgramsPanel.vue'
import UniversityRequirementsPanel from '../university/UniversityRequirementsPanel.vue'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  school: {
    type: Object,
    default: null,
  },
  isCreate: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['close'])

const {
  updateSchool,
  createSchool,
  courses,
  hasFetchedCourses,
  fetchCourses,
  requirementTypes,
  hasFetchedRequirementTypes,
  fetchRequirementTypes,
} = useAdmin()
const { showToast } = useToast()

const INSTITUTION_TYPE_OPTIONS = [
  { value: 'Public (State University)', label: 'Public (State University)' },
  { value: 'Public (Local University/College)', label: 'Public (Local University/College)' },
  { value: 'Private', label: 'Private' },
]

const isSavingSchool = ref(false)

const editForm = reactive({
  name: '',
  abbreviation: '',
  institution_type: 'Private',
  address: '',
  website: '',
  cover_image_url: '',
  cover_image_public_id: '',
  graduate_programs: '',
  latitude: null,
  longitude: null,
  programs: [],
  requirements: [],
})

// Leaflet map refs & state
const mapEl = ref(null)
const isMapLoading = ref(true)
const mapLoadError = ref('')
let leaflet = null
let map = null
let marker = null
let resizeObserver = null
let addressSearchTimer = null
let addressSearchRequest = 0
let reverseGeocodeRequest = 0
let suppressNextAddressSearch = false
const originalAddress = ref('')
const addressSearchStatus = ref('')

async function fillAddressFromPin(latlng) {
  const requestId = ++reverseGeocodeRequest
  try {
    const resolved = await nearestPlaceName(latlng.lat, latlng.lng)
    if (requestId !== reverseGeocodeRequest || !props.isOpen || !resolved) return
    suppressNextAddressSearch = true
    editForm.address = resolved.slice(0, 150)
    nextTick(() => {
      suppressNextAddressSearch = false
    })
  } catch {
    // Keep existing address if reverse geocoding is temporarily unavailable
  }
}

function updateMarkerPosition(latlng) {
  editForm.latitude = Number(latlng.lat.toFixed(7))
  editForm.longitude = Number(latlng.lng.toFixed(7))

  if (!leaflet || !map) return

  if (marker) {
    marker.setLatLng(latlng)
    return
  }

  marker = leaflet.marker(latlng, { draggable: true }).addTo(map)
  marker.on('dragend', () => {
    const pos = marker.getLatLng()
    editForm.latitude = Number(pos.lat.toFixed(7))
    editForm.longitude = Number(pos.lng.toFixed(7))
    fillAddressFromPin(pos)
  })
}

function clearPin() {
  editForm.latitude = null
  editForm.longitude = null
  if (marker && map) {
    map.removeLayer(marker)
    marker = null
  }
}

async function initMap() {
  if (!mapEl.value) return

  isMapLoading.value = true
  mapLoadError.value = ''

  try {
    leaflet = await loadLeaflet()

    if (map) {
      map.remove()
      map = null
      marker = null
    }

    const hasCoords = editForm.latitude != null && editForm.longitude != null
    const centerLat = hasCoords ? editForm.latitude : 14.3369
    const centerLng = hasCoords ? editForm.longitude : 121.0806
    const initialZoom = hasCoords ? 16 : 13

    map = leaflet.map(mapEl.value, { zoomControl: true }).setView([centerLat, centerLng], initialZoom)

    leaflet
      .tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        subdomains: ['a', 'b', 'c'],
        attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
      })
      .addTo(map)

    map.on('click', (e) => {
      updateMarkerPosition(e.latlng)
      fillAddressFromPin(e.latlng)
    })

    if (hasCoords) {
      updateMarkerPosition({ lat: editForm.latitude, lng: editForm.longitude })
    }

    if (typeof ResizeObserver !== 'undefined' && mapEl.value) {
      resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const { width, height } = entry.contentRect
          if (width > 0 && height > 0 && map) {
            map.invalidateSize()
          }
        }
      })
      resizeObserver.observe(mapEl.value)
    }

    setTimeout(() => {
      if (map) map.invalidateSize()
    }, 200)
  } catch (err) {
    console.error('Failed to load Leaflet map for school edit modal:', err)
    mapLoadError.value = 'Could not load map. Please check your connection.'
  } finally {
    isMapLoading.value = false
  }
}

function destroyMap() {
  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  }
  if (map) {
    map.remove()
    map = null
    marker = null
  }
}

function clearAddressSearch() {
  if (addressSearchTimer) {
    clearTimeout(addressSearchTimer)
    addressSearchTimer = null
  }
  addressSearchRequest += 1
  reverseGeocodeRequest += 1
  suppressNextAddressSearch = false
  addressSearchStatus.value = ''
}

async function locateAddress(address) {
  const query = address?.trim()
  if (!props.isOpen || !query || query.length < 4) {
    addressSearchStatus.value = ''
    return
  }

  if (!map) {
    addressSearchStatus.value = 'Locating address...'
    addressSearchTimer = setTimeout(() => locateAddress(query), 300)
    return
  }

  const requestId = ++addressSearchRequest
  addressSearchStatus.value = 'Locating address...'

  try {
    const place = await geocodeAddress(query)
    if (requestId !== addressSearchRequest || !props.isOpen || !map) return

    if (place) {
      map.setView([place.lat, place.lng], 17)
      updateMarkerPosition({ lat: place.lat, lng: place.lng })
      addressSearchStatus.value = `Map moved to ${place.label}`
    } else {
      addressSearchStatus.value = 'Address not found. Move or zoom the map manually.'
    }
  } catch {
    if (requestId === addressSearchRequest) {
      addressSearchStatus.value = 'Could not locate the address.'
    }
  }
}

function scheduleAddressSearch(address) {
  if (!props.isOpen) return
  if (suppressNextAddressSearch) {
    suppressNextAddressSearch = false
    return
  }
  if (address?.trim() === originalAddress.value.trim()) {
    clearAddressSearch()
    return
  }
  if (addressSearchTimer) clearTimeout(addressSearchTimer)
  addressSearchRequest += 1
  addressSearchStatus.value = ''

  const query = address?.trim()
  if (!query) return

  addressSearchTimer = setTimeout(() => locateAddress(query), 700)
}

watch(
  () => [props.school, props.isCreate],
  ([school, isCreate]) => {
    if (isCreate || !school) {
      clearAddressSearch()
      originalAddress.value = ''
      editForm.name = ''
      editForm.abbreviation = ''
      editForm.institution_type = 'Public (State University)'
      editForm.address = ''
      editForm.website = ''
      editForm.cover_image_url = ''
      editForm.cover_image_public_id = ''
      editForm.graduate_programs = ''
      editForm.latitude = null
      editForm.longitude = null
      editForm.programs = []
      editForm.requirements = []
    } else {
      clearAddressSearch()
      originalAddress.value = school.address || ''
      editForm.name = school.name || ''
      editForm.abbreviation = school.abbreviation || ''
      editForm.institution_type = school.institution_type || 'Private'
      editForm.address = school.address || ''
      editForm.website = school.website || ''
      editForm.cover_image_url = school.cover_image_url || ''
      editForm.cover_image_public_id = ''
      editForm.graduate_programs = school.graduate_programs || ''
      editForm.latitude = school.latitude != null ? Number(school.latitude) : null
      editForm.longitude = school.longitude != null ? Number(school.longitude) : null
      editForm.programs = Array.isArray(school.courses)
        ? school.courses.map((course) => ({
            id: course.id,
            code: course.code || '',
            name: course.name,
          }))
        : []
      editForm.requirements = Array.isArray(school.requirements)
        ? school.requirements.map((req) => ({
            id: req.id,
            name: req.name,
          }))
        : []

      if (props.isOpen) {
        nextTick(() => {
          initMap()
        })
      }
    }
  },
  { immediate: true },
)

watch(
  () => props.isOpen,
  (open) => {
    schoolNameError.value = ''
    isSchoolNameTouched.value = false
    if (open) {
      clearAddressSearch()
      if (!hasFetchedCourses.value) fetchCourses()
      if (!hasFetchedRequirementTypes.value) fetchRequirementTypes()
      nextTick(() => {
        initMap()
      })
    } else {
      clearAddressSearch()
      resetWidgetLoading()
      destroyMap()
    }
  },
)

watch(
  () => editForm.address,
  (address) => {
    scheduleAddressSearch(address)
  },
)

const schoolNameError = ref('')
const isSchoolNameTouched = ref(false)

function validateSchoolName() {
  if (!editForm.name || !editForm.name.trim()) {
    schoolNameError.value = 'University name is required.'
    return false
  }
  schoolNameError.value = ''
  return true
}

function handleAddProgramLocal(course) {
  editForm.programs.push(course)
}

function handleRemoveProgramLocal(index) {
  editForm.programs.splice(index, 1)
}

function handleProgramAcronymUpdated({ id, code }) {
  const program = editForm.programs.find((item) => String(item.id) === String(id))
  if (program) program.code = code
}

function handleAddRequirementLocal(requirement) {
  editForm.requirements.push(requirement)
}

function handleRemoveRequirementLocal(index) {
  editForm.requirements.splice(index, 1)
}

async function handleSaveSchool() {
  isSchoolNameTouched.value = true
  if (!validateSchoolName()) return
  isSavingSchool.value = true

  const payload = {
    name: editForm.name,
    abbreviation: editForm.abbreviation,
    institution_type: editForm.institution_type,
    address: editForm.address,
    website: editForm.website,
    cover_image_url: editForm.cover_image_url || null,
    cover_image_public_id: editForm.cover_image_public_id || null,
    graduate_programs: editForm.graduate_programs,
    latitude: editForm.latitude,
    longitude: editForm.longitude,
    course_ids: editForm.programs.map((program) => program.id),
    course_acronyms: Object.fromEntries(
      editForm.programs.map((program) => [program.id, program.code?.trim() || null]),
    ),
    requirement_ids: editForm.requirements.map((req) => req.id),
  }

  const result = props.isCreate
    ? await createSchool(payload)
    : props.school
      ? await updateSchool(props.school.id, payload)
      : null

  isSavingSchool.value = false

  if (result?.success) {
    showToast(
      props.isCreate ? `Added ${editForm.name}` : `Updated ${editForm.name}`,
      props.isCreate ? 'University Added' : 'School Information Saved',
    )
    if (result.institutionNotified === false) {
      showToast('Programs were saved, but the institution could not be notified by email.', 'Error')
    }
    emit('close')
  } else {
    showToast(result.message || 'Failed to update university details', 'Error')
  }
}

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

onBeforeUnmount(() => {
  clearAddressSearch()
  destroyMap()
})

onUnmounted(() => {
  clearAddressSearch()
  resetWidgetLoading()
  destroyMap()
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
  if (isWidgetOpening.value) return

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

    widgetTimeoutTimer = setTimeout(() => {
      resetWidgetLoading()
    }, 6000)

    if (!cloudinaryWidget) {
      cloudinaryWidget = cloudinary.createUploadWidget(
        {
          cloudName,
          uploadPreset,
          folder: 'kolehiyohoo/schools',
          tags: ['temp_upload', 'school_cover'],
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
              let url = result.info.secure_url
              if (result.info.coordinates?.custom?.length) {
                url = url.replace('/upload/', '/upload/c_crop,g_custom/')
              }
              editForm.cover_image_url = url
              editForm.cover_image_public_id = result.info.public_id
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

const dialogRef = ref(null)
const routeSchool = computed(() => {
  if (props.isCreate || !props.school?.id) return null
  return {
    ...props.school,
    name: editForm.name || props.school.name,
    latitude: editForm.latitude ?? props.school.latitude,
    longitude: editForm.longitude ?? props.school.longitude,
  }
})
function handleClose() {
  if (isSavingSchool.value) return
  emit('close')
}
useDialogFocus(dialogRef, computed(() => props.isOpen && (props.isCreate || !!props.school)), handleClose)
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isOpen && (school || isCreate)"
      class="admin-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="editSchoolModalTitle"
      @click.self="handleClose"
    >
      <div
        ref="dialogRef"
        tabindex="-1"
        class="admin-modal-card"
      >
        <div class="modal-header">
          <div>
            <h3 id="editSchoolModalTitle">{{ isCreate ? 'Add University' : 'Edit University Information' }}</h3>
            <p class="modal-subtitle">
              {{ isCreate ? 'Create a university profile, programs, and campus location.' : 'Update university profile, cover banner, and campus location pinning.' }}
            </p>
          </div>
          <button
            type="button"
            class="modal-close-btn"
            aria-label="Close modal"
            @click="handleClose"
          >
            ✕
          </button>
        </div>

        <form novalidate class="modal-form" @submit.prevent="handleSaveSchool">
          <!-- Cover Banner Upload Section (Identical UI to Institution Portal) -->
          <div class="banner-upload-section">
            <label class="section-label">University Cover Banner</label>

            <!-- Banner Preview -->
            <div v-if="editForm.cover_image_url" class="cover-preview-wrapper">
              <img
                :src="editForm.cover_image_url"
                alt="University cover banner preview"
                class="cover-preview-img"
              />
              <button
                type="button"
                class="btn-remove-cover"
                title="Remove image"
                @click="editForm.cover_image_url = ''; editForm.cover_image_public_id = ''"
              >
                ✕ Remove Banner
              </button>
            </div>

            <!-- Upload Row -->
            <div class="cover-input-row">
              <input
                v-model="editForm.cover_image_url"
                type="url"
                placeholder="https://res.cloudinary.com/..."
              />
              <button
                type="button"
                class="btn-upload"
                :class="{ 'is-loading': isWidgetOpening }"
                :disabled="isWidgetOpening"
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
            <span class="field-hint">Upload a 2.5:1 landscape cover photo. Recommended minimum resolution 1200×480.</span>
          </div>

          <!-- 2-Column Section below Banner: Left Fields + Right Interactive Map Pinning -->
          <div class="profile-split-grid">
            <!-- Left Column: University Fields -->
            <div class="fields-col">
              <div class="form-group">
                <label for="editSchoolName">University / Institution Name <span class="required-star">*</span></label>
                <input
                  id="editSchoolName"
                  v-model="editForm.name"
                  type="text"
                  maxlength="100"
                  :class="{ 'has-error': isSchoolNameTouched && schoolNameError }"
                  placeholder="e.g. University of Perpetual Help"
                  @blur="isSchoolNameTouched = true; validateSchoolName()"
                  @input="isSchoolNameTouched && validateSchoolName()"
                />
                <span v-if="isSchoolNameTouched && schoolNameError" class="field-error-msg" role="alert">{{ schoolNameError }}</span>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label for="editSchoolAbbr">Abbreviation</label>
                  <input
                    id="editSchoolAbbr"
                    v-model="editForm.abbreviation"
                    type="text"
                    maxlength="15"
                    placeholder="e.g. UPHSL"
                  />
                </div>

                <div class="form-group">
                  <label id="editSchoolTypeLabel">Institution Type <span class="required-star">*</span></label>
                  <AppSelect
                    v-model="editForm.institution_type"
                    :options="INSTITUTION_TYPE_OPTIONS"
                    aria-labelledby="editSchoolTypeLabel"
                  />
                </div>
              </div>

              <div class="form-group">
                <label for="editSchoolWebsite">Official Website URL</label>
                <input
                  id="editSchoolWebsite"
                  v-model="editForm.website"
                  type="url"
                  maxlength="120"
                  placeholder="https://www.example.edu.ph"
                />
              </div>

              <div class="form-group">
                <label for="editSchoolAddress">Campus Address</label>
                <input
                  id="editSchoolAddress"
                  v-model="editForm.address"
                  type="text"
                  maxlength="150"
                  placeholder="Campus address connected to maps"
                />
              </div>

              <div class="form-group">
                <label for="editSchoolGrad">Graduate & Professional Programs</label>
                <textarea
                  id="editSchoolGrad"
                  v-model="editForm.graduate_programs"
                  rows="3"
                  maxlength="2000"
                  placeholder="Master's, Doctorate, Juris Doctor, or professional degrees offered..."
                ></textarea>
              </div>
            </div>

            <!-- Right Column: Interactive Map Pinning -->
            <div class="map-col">
              <div class="map-card-panel">
                <div class="map-panel-header">
                  <div class="map-title-row">
                    <span class="map-panel-title">Campus Location Pinning</span>
                    <span class="map-badge-tag">MAPS API</span>
                  </div>
                  <p class="map-desc-text">Click anywhere on the map to drop or drag the location pin.</p>
                </div>

                <div class="map-container-box">
                  <div ref="mapEl" class="map-canvas"></div>
                  <div v-if="isMapLoading" class="map-overlay-loading">
                    <span class="btn-spinner"></span>
                    <span>Loading interactive map...</span>
                  </div>
                  <div v-else-if="mapLoadError" class="map-overlay-error">
                    {{ mapLoadError }}
                  </div>
                  <div v-else-if="addressSearchStatus" class="address-search-status" role="status">
                    {{ addressSearchStatus }}
                  </div>
                </div>

                <div class="map-panel-footer">
                  <div class="coords-display">
                    <span class="pin-symbol">📍</span>
                    <template v-if="editForm.latitude != null && editForm.longitude != null">
                      <strong>{{ editForm.latitude.toFixed(5) }}, {{ editForm.longitude.toFixed(5) }}</strong>
                    </template>
                    <template v-else>
                      <span class="no-pin-text">No location pinned yet</span>
                    </template>
                  </div>

                  <button
                    v-if="editForm.latitude != null || editForm.longitude != null"
                    type="button"
                    class="btn-clear-pin"
                    title="Remove pinned coordinates"
                    @click="clearPin"
                  >
                    Clear Pin
                  </button>
                </div>
              </div>
            </div>
          </div>

          <UniversityProgramsPanel
            :programs="editForm.programs"
            :course-catalog="courses"
            :is-detail="false"
            :select-for-removal="true"
            @add-local="handleAddProgramLocal"
            @remove-local="handleRemoveProgramLocal"
            @program-acronym-updated="handleProgramAcronymUpdated"
          />

          <UniversityRequirementsPanel
            :requirements="editForm.requirements"
            :requirement-catalog="requirementTypes"
            :is-detail="false"
            @add-local="handleAddRequirementLocal"
            @remove-local="handleRemoveRequirementLocal"
          />

          <!-- Bottom Actions -->
          <div class="modal-actions">
            <button
              type="button"
              class="btn-cancel"
              @click="$emit('close')"
            >
              Cancel
            </button>
            <button
              type="submit"
              class="btn-save"
              :disabled="isSavingSchool"
            >
              <span v-if="isSavingSchool" class="btn-spinner"></span>
              <span>{{ isSavingSchool ? 'Saving...' : (isCreate ? 'Add University' : 'Save Changes') }}</span>
            </button>
          </div>
        </form>

        <!-- Verified Commute Routes Section (Saved independently) -->
        <div v-if="routeSchool" class="modal-routes-section">
          <RouteManager :school="routeSchool" :auto-load="true" />
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.admin-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.6);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1100;
  padding: 20px;
  overscroll-behavior: contain;
}

.admin-modal-card {
  background: var(--surface-elevated);
  border: 1px solid var(--border);
  border-radius: 20px;
  width: 100%;
  max-width: 980px;
  max-height: 92vh;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  transform: translateZ(0);
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
  animation: modalEnter 0.2s ease-out;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 22px 28px;
  border-bottom: 1px solid var(--border);
}

.modal-header h3 {
  font-size: 19px;
  font-weight: 700;
  color: var(--blue-dark, #12345b);
  margin: 0 0 4px;
}

.modal-subtitle {
  font-size: 13px;
  color: var(--muted, #64748b);
  margin: 0;
}

.modal-close-btn {
  background: none;
  border: none;
  font-size: 18px;
  color: var(--muted, #64748b);
  cursor: pointer;
  padding: 6px 10px;
  border-radius: 6px;
  transition: all 0.2s;
}

.modal-close-btn:hover {
  background: var(--surface-hover);
  color: var(--text);
}

.modal-form {
  padding: 24px 28px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.modal-routes-section {
  padding: 0 28px 28px;
  border-top: 1px solid var(--border);
}

.modal-routes-section :deep(.route-manager) {
  margin-top: 20px;
}

/* Banner Upload Section */
.banner-upload-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-bottom: 20px;
  border-bottom: 1px solid #f1f5f9;
}

.section-label {
  color: var(--text);
  font-size: 13px;
  font-weight: 600;
}

.cover-preview-wrapper {
  position: relative;
  width: 100%;
  height: 180px;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--border);
  background: var(--pale);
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
  padding: 6px 12px;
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
  padding: 10px 14px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 14px;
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
  display: inline-flex;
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

.field-hint {
  display: block;
  color: var(--muted, #64748b);
  font-size: 12px;
}

.btn-upload.is-loading {
  cursor: wait;
  background: var(--surface-hover);
  border-color: var(--blue);
}

/* 2-Column Grid Layout */
.profile-split-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(320px, 0.85fr);
  gap: 24px;
  align-items: stretch;
}

.fields-col {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-group label {
  font-size: 13px;
  font-weight: 600;
  color: var(--blue-dark, #12345b);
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
.form-group textarea {
  padding: 10px 14px;
  border: 1px solid var(--border, #cbd5e1);
  border-radius: 8px;
  font-size: 14px;
  font-family: inherit;
  outline: none;
  background: var(--input-bg, #ffffff);
  color: var(--text, inherit);
  transition: all 0.2s;
}

.form-group input:focus,
.form-group textarea:focus {
  border-color: var(--blue, #1a56db);
  box-shadow: 0 0 0 3px rgba(37, 99, 166, 0.15);
}

/* Right Column: Map Pinning Panel */
.map-col {
  display: flex;
  flex-direction: column;
}

.map-card-panel {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}

.map-panel-header {
  padding: 14px 16px;
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
}

.map-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
}

.map-panel-title {
  font-size: 13px;
  font-weight: 700;
  color: var(--blue-dark, #12345b);
}

.map-badge-tag {
  background: #e0f2fe;
  color: #0369a1;
  border: 1px solid #bae6fd;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 700;
  padding: 2px 8px;
  letter-spacing: 0.5px;
}

.map-desc-text {
  font-size: 12px;
  color: var(--muted, #64748b);
  margin: 0;
}

.map-container-box {
  position: relative;
  flex: 1;
  min-height: 280px;
  background: #f1f5f9;
}

.map-canvas {
  width: 100%;
  height: 100%;
  min-height: 280px;
}

.map-overlay-loading,
.map-overlay-error {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: rgba(255, 255, 255, 0.88);
  font-size: 13px;
  color: var(--muted, #64748b);
  z-index: 500;
}

.map-overlay-error {
  color: #dc2626;
  padding: 16px;
  text-align: center;
}

.address-search-status {
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: 12px;
  z-index: 600;
  padding: 8px 10px;
  border: 1px solid rgba(148, 163, 184, 0.45);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.12);
  color: var(--text, #1e293b);
  font-size: 12px;
  text-align: center;
  pointer-events: none;
}

.map-panel-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  background: #ffffff;
  border-top: 1px solid #e2e8f0;
  gap: 12px;
}

.coords-display {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--blue-dark, #12345b);
}

.pin-symbol {
  font-size: 14px;
}

.no-pin-text {
  color: var(--muted, #64748b);
  font-style: italic;
}

.btn-clear-pin {
  background: none;
  border: 1px solid #cbd5e1;
  color: #dc2626;
  border-radius: 6px;
  font-size: 11.5px;
  font-weight: 600;
  padding: 4px 10px;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-clear-pin:hover {
  background: #fef2f2;
  border-color: #fca5a5;
}

/* Modal Bottom Actions */
.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--border, #f1f5f9);
}

.btn-cancel {
  padding: 10px 20px;
  background: var(--surface-hover, #f1f5f9);
  border: 1px solid var(--border, #cbd5e1);
  border-radius: 8px;
  color: var(--text, var(--muted, #64748b));
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-cancel:hover {
  background: var(--input-bg, #e2e8f0);
  color: var(--text);
}

.btn-save {
  padding: 10px 24px;
  background: var(--blue, #1a56db);
  border: none;
  border-radius: 8px;
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  transition: all 0.2s;
}

.btn-save:hover:not(:disabled) {
  background: var(--blue-dark, #12345b);
}

.btn-save:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: btnSpin 0.7s linear infinite;
  display: inline-block;
}

.btn-upload .btn-spinner,
.map-overlay-loading .btn-spinner {
  border-color: rgba(18, 52, 91, 0.2);
  border-top-color: var(--blue-dark, #12345b);
}

@keyframes btnSpin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes modalEnter {
  from {
    opacity: 0;
    transform: scale(0.96) translateY(-8px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

@media (max-width: 820px) {
  .profile-split-grid {
    grid-template-columns: 1fr;
  }
  .form-row {
    grid-template-columns: 1fr;
  }
  .map-container-box {
    min-height: 240px;
  }
}

/* ==================== Dark Theme Overrides ==================== */
[data-theme='dark'] .modal-card {
  background: var(--surface-elevated);
  border: 1px solid var(--border-modal, var(--border));
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
}

[data-theme='dark'] .modal-header h3 {
  color: var(--text);
}

[data-theme='dark'] .cover-preview-wrapper {
  background: var(--input-bg);
  border-color: var(--border);
}

[data-theme='dark'] .cover-input-row input {
  background: var(--input-bg);
  border-color: var(--border);
  color: var(--text);
}

[data-theme='dark'] .map-card-panel {
  background: var(--surface);
  border-color: var(--border);
}

[data-theme='dark'] .map-panel-header {
  background: var(--surface-hover);
  border-color: var(--border);
}

[data-theme='dark'] .map-panel-title {
  color: var(--text);
}

[data-theme='dark'] .map-badge-tag {
  background: rgba(3, 105, 161, 0.2);
  color: #7dd3fc;
  border-color: rgba(125, 211, 252, 0.3);
}

[data-theme='dark'] .map-pin-status-bar {
  background: var(--surface-hover);
  border-color: var(--border);
}

[data-theme='dark'] .pin-coords-text {
  color: var(--text);
}

[data-theme='dark'] .map-panel-footer {
  background: var(--surface-hover);
  border-color: var(--border);
}

[data-theme='dark'] .coords-display {
  color: var(--text);
}

[data-theme='dark'] .btn-clear-pin {
  border-color: rgba(220, 38, 38, 0.4);
  color: #f87171;
}

[data-theme='dark'] .btn-clear-pin:hover {
  background: rgba(220, 38, 38, 0.15);
}
</style>

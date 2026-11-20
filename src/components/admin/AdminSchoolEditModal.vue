<script setup>
import { onUnmounted, reactive, ref, watch } from 'vue'
import { useAdmin } from '../../composables/useAdmin'
import { useToast } from '../../composables/useToast'
import AppSelect from '../AppSelect.vue'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  school: {
    type: Object,
    default: null,
  },
})

const emit = defineEmits(['close'])

const { updateSchool } = useAdmin()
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
})

watch(
  () => props.school,
  (school) => {
    if (school) {
      editForm.name = school.name || ''
      editForm.abbreviation = school.abbreviation || ''
      editForm.institution_type = school.institution_type || 'Private'
      editForm.address = school.address || ''
      editForm.website = school.website || ''
      editForm.cover_image_url = school.cover_image_url || ''
      editForm.cover_image_public_id = ''
      editForm.graduate_programs = school.graduate_programs || ''
    }
  },
  { immediate: true },
)

async function handleSaveSchool() {
  if (!props.school) return
  isSavingSchool.value = true

  const result = await updateSchool(props.school.id, {
    name: editForm.name,
    abbreviation: editForm.abbreviation,
    institution_type: editForm.institution_type,
    address: editForm.address,
    website: editForm.website,
    cover_image_url: editForm.cover_image_url || null,
    cover_image_public_id: editForm.cover_image_public_id || null,
    graduate_programs: editForm.graduate_programs,
  })

  isSavingSchool.value = false

  if (result.success) {
    showToast(`Updated ${editForm.name}`, 'School Information Saved')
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

watch(
  () => props.isOpen,
  (open) => {
    if (!open) {
      resetWidgetLoading()
    }
  },
)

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

function openCloudinaryWidget() {
  if (isWidgetOpening.value) return

  if (!window.cloudinary) {
    showToast('Cloudinary widget is still loading. Please try again in a moment.', 'Warning')
    return
  }

  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_PRESET

  if (!cloudName || !uploadPreset) {
    showToast('Cloudinary credentials missing in .env', 'Error')
    return
  }

  isWidgetOpening.value = true

  widgetTimeoutTimer = setTimeout(() => {
    resetWidgetLoading()
  }, 6000)

  try {
    if (!cloudinaryWidget) {
      cloudinaryWidget = window.cloudinary.createUploadWidget(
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
              // If custom crop coordinates exist, apply them to the URL:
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
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isOpen && school"
      class="admin-modal-overlay"
      @click.self="$emit('close')"
    >
      <div class="admin-modal-card">
        <div class="modal-header">
          <h3>Edit University Information</h3>
          <button
            type="button"
            class="modal-close-btn"
            @click="$emit('close')"
          >
            ✕
          </button>
        </div>

        <form class="modal-form" @submit.prevent="handleSaveSchool">
          <div class="form-group">
            <label for="editSchoolName">University / Institution Name</label>
            <input
              id="editSchoolName"
              v-model="editForm.name"
              type="text"
              maxlength="100"
              required
            />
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
              <label id="editSchoolTypeLabel">Institution Type</label>
              <AppSelect
                v-model="editForm.institution_type"
                :options="INSTITUTION_TYPE_OPTIONS"
                aria-labelledby="editSchoolTypeLabel"
              />
            </div>
          </div>

          <div class="form-group">
            <label for="editSchoolAddress">Campus Address</label>
            <textarea
              id="editSchoolAddress"
              v-model="editForm.address"
              rows="2"
              maxlength="150"
              placeholder="Barangay, Biñan City, Laguna"
            ></textarea>
          </div>

          <div class="form-group">
            <label for="editSchoolWebsite">Official Website URL</label>
            <input
              id="editSchoolWebsite"
              v-model="editForm.website"
              type="url"
              maxlength="120"
              placeholder="https://..."
            />
          </div>

          <div class="form-group">
            <label>School Cover / Logo</label>

            <!-- Image Preview if available -->
            <div v-if="editForm.cover_image_url" class="cover-preview-wrapper">
              <img
                :src="editForm.cover_image_url"
                alt="Cover preview"
                class="cover-preview-img"
              />
              <button
                type="button"
                class="btn-remove-cover"
                title="Remove image"
                @click="editForm.cover_image_url = ''; editForm.cover_image_public_id = ''"
              >
                ✕ Remove
              </button>
            </div>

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
                <span>{{ isWidgetOpening ? 'Opening Uploader...' : 'Upload Image' }}</span>
              </button>
            </div>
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
              <span>{{ isSavingSchool ? 'Saving...' : 'Save Changes' }}</span>
            </button>
          </div>
        </form>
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
}

.admin-modal-card {
  background: var(--surface-elevated);
  border: 1px solid var(--border);
  border-radius: 20px;
  width: 100%;
  max-width: 600px;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
  animation: modalEnter 0.2s ease-out;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 24px;
  border-bottom: 1px solid var(--border);
}

.modal-header h3 {
  font-size: 18px;
  font-weight: 700;
  color: var(--text);
  margin: 0;
}

.modal-close-btn {
  background: none;
  border: none;
  font-size: 18px;
  color: var(--muted);
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
  transition: all 0.2s;
}

.modal-close-btn:hover {
  background: var(--surface-hover);
  color: var(--text);
}

.modal-form {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-row {
  display: flex;
  gap: 16px;
}

.form-row > * {
  flex: 1;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-group label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
}

.form-group input,
.form-group textarea {
  padding: 10px 14px;
  background: var(--input-bg);
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 14px;
  font-family: inherit;
  outline: none;
  transition: all 0.2s;
}

.form-group input:focus,
.form-group textarea:focus {
  border-color: var(--blue);
  box-shadow: 0 0 0 3px rgba(37, 99, 166, 0.15);
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 8px;
  padding-top: 16px;
  border-top: 1px solid var(--border);
}

.btn-cancel {
  background: var(--white);
  border: 1px solid var(--border);
  color: var(--text);
  font-size: 13px;
  font-weight: 600;
  padding: 9px 18px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-cancel:hover {
  background: var(--surface-hover);
}

.btn-save {
  background: var(--blue);
  border: none;
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  padding: 9px 20px;
  border-radius: 8px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  transition: all 0.2s;
}

.btn-save:hover {
  background: var(--blue-dark);
}

.btn-save:disabled {
  opacity: 0.75;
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
  margin-right: 4px;
}

@keyframes modalEnter {
  from {
    opacity: 0;
    transform: scale(0.95);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes btnSpin {
  to {
    transform: rotate(360deg);
  }
}

.cover-preview-wrapper {
  position: relative;
  width: 100%;
  height: 100px;
  border-radius: 8px;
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
  top: 8px;
  right: 8px;
  background: rgba(15, 23, 42, 0.75);
  color: #ffffff;
  border: none;
  font-size: 11px;
  font-weight: 600;
  padding: 4px 10px;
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
  border-color: rgba(37, 99, 235, 0.25);
  border-top-color: #2563eb;
}
</style>

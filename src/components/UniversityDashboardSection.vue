<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useAuth } from '../composables/useAuth'
import { useNavigation } from '../composables/useNavigation'
import { useToast } from '../composables/useToast'

const { currentUser } = useAuth()
const { universityTab } = useNavigation()
const { showToast } = useToast()

const universities = ref([])
const courseCatalog = ref([])
const isLoading = ref(true)
const isSaving = ref(false)
const errorMessage = ref('')
const schoolId = ref(null)

const form = reactive({
  name: '',
  abbreviation: '',
  type: 'Public',
  website: '',
  address: '',
})

const programs = ref([])
const isAddProgramOpen = ref(false)
const newProgram = reactive({ courseId: '' })
const selectedUniversity = ref(null)
const universityToDelete = ref(null)
const deleteConfirmation = ref('')
const isDeleting = ref(false)
const isInstitution = computed(
  () => currentUser.value?.role === 'institution' || currentUser.value?.role_id === 2,
)

const institutionName = computed(
  () => currentUser.value?.institution?.institution_name || currentUser.value?.name || 'Your institution',
)

const profileCompleteness = computed(() => {
  const fields = [form.name, form.abbreviation, form.type, form.website, form.address]
  return Math.round((fields.filter((field) => field?.trim()).length / fields.length) * 100)
})

const isNewSubmission = computed(() => universityTab.value === 'apply')
const pendingUniversityCount = computed(
  () => universities.value.filter((university) => university.status === 'pending').length,
)
const submissionLimitReached = computed(() => pendingUniversityCount.value >= 3)

function addProgram() {
  if (!newProgram.courseId) return
  const course = courseCatalog.value.find((item) => String(item.id) === String(newProgram.courseId))
  if (!course || programs.value.some((item) => String(item.id) === String(course.id))) return
  if (isNewSubmission.value) {
    programs.value.push({
      id: course.id,
      code: course.code || '',
      name: course.name,
    })
  } else {
    saveCourse(course.id)
  }
  newProgram.courseId = ''
  isAddProgramOpen.value = false
}

async function removeProgram(program, index) {
  if (!schoolId.value || !program.id) {
    programs.value.splice(index, 1)
    return
  }

  try {
    const response = await apiRequest(`/institution/my-school/courses/${program.id}`, { method: 'DELETE' })
    programs.value = normalizeCourses(response.courses)
    showToast('Program removed successfully.', 'Success')
  } catch (error) {
    showError(error)
  }
}

function selectUniversity(university) {
  selectedUniversity.value = university
  setSchool(university)
  universityTab.value = 'detail'
}

function openDeleteConfirmation(university) {
  universityToDelete.value = university
  deleteConfirmation.value = ''
}

function closeDeleteConfirmation() {
  universityToDelete.value = null
  deleteConfirmation.value = ''
}

async function deleteUniversity() {
  if (
    !universityToDelete.value ||
    deleteConfirmation.value.trim() !== universityToDelete.value.name ||
    isDeleting.value
  ) {
    return
  }

  isDeleting.value = true
  try {
    await apiRequest(`/institution/my-schools/${universityToDelete.value.id}`, { method: 'DELETE' })
    universities.value = universities.value.filter(
      (university) => university.id !== universityToDelete.value.id,
    )
    if (selectedUniversity.value?.id === universityToDelete.value.id) {
      selectedUniversity.value = null
      universityTab.value = 'manage'
    }
    showToast('University deleted successfully.', 'Success')
    closeDeleteConfirmation()
  } catch (error) {
    showError(error)
  } finally {
    isDeleting.value = false
  }
}

function resetSubmissionForm() {
  form.name = ''
  form.abbreviation = ''
  form.type = 'Public'
  form.website = ''
  form.address = ''
  schoolId.value = null
  selectedUniversity.value = null
  programs.value = []
}

async function submitUniversity() {
  if (isSaving.value || submissionLimitReached.value) return
  isSaving.value = true
  try {
    const payload = {
        name: form.name,
        website: form.website,
        address: form.address,
        abbreviation: form.abbreviation,
        institution_type: form.type,
        course_ids: programs.value.map((program) => program.id),
    }
    if (isNewSubmission.value) {
      const response = await apiRequest('/institution/university', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      universities.value.unshift({
        ...response.university,
        statusClass: statusClass(response.university.status),
      })
      universityTab.value = 'manage'
      showToast('University request submitted for review.', 'Success')
    } else {
      const response = await apiRequest('/institution/my-school', {
        method: 'PUT',
        body: JSON.stringify(payload),
      })
      setSchool(response.university)
      showToast('University details saved successfully.', 'Success')
    }
  } catch (error) {
    showError(error)
  } finally {
    isSaving.value = false
  }
}

function authHeaders() {
  const token = localStorage.getItem('token')
  return {
    Accept: 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

async function apiRequest(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: {
      ...authHeaders(),
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.message || `Request failed (${response.status})`)
  }
  return data
}

function normalizeCourses(courses = []) {
  return courses.map((course) => ({
    id: course.id,
    code: course.code || '',
    name: course.name,
  }))
}

function statusClass(status) {
  return status === 'approved' ? 'approved' : status === 'rejected' ? 'declined' : 'pending'
}

function setSchool(school, replaceList = false) {
  if (!school) {
    schoolId.value = null
    universities.value = []
    return
  }
  schoolId.value = school.id
  form.name = school.name || ''
  form.abbreviation = school.abbreviation || ''
  form.type = school.institution_type || 'Public'
  form.website = school.website || ''
  form.address = school.address || ''
  programs.value = normalizeCourses(school.courses)
  if (replaceList) {
    universities.value = [{
      ...school,
      status: school.status || 'approved',
      statusClass: statusClass(school.status || 'approved'),
    }]
  }
}

function showError(error) {
  errorMessage.value = error.message
  showToast(error.message, 'Error')
}

async function saveCourse(courseId) {
  if (!schoolId.value) return
  try {
    const response = await apiRequest('/institution/my-school/courses', {
      method: 'POST',
      body: JSON.stringify({ course_id: courseId, university_id: schoolId.value }),
    })
    programs.value = normalizeCourses(response.university)
    showToast('Program added successfully.', 'Success')
  } catch (error) {
    showError(error)
  }
}

async function loadDashboard() {
  const token = localStorage.getItem('token')
  if (!isInstitution.value || !token) {
    isLoading.value = false
    errorMessage.value = ''
    schoolId.value = null
    universities.value = []
    return
  }

  isLoading.value = true
  errorMessage.value = ''
  try {
    const [schoolsResponse, coursesResponse] = await Promise.all([
      apiRequest('/institution/my-schools'),
      apiRequest('/courses'),
    ])
    courseCatalog.value = coursesResponse.data || []
    universities.value = (schoolsResponse.universities || []).map((university) => ({
      ...university,
      statusClass: statusClass(university.status),
      status: university.status || (university.is_approved ? 'approved' : 'pending'),
    }))
    const firstApproved = universities.value.find((university) => university.is_approved)
    if (firstApproved) setSchool(firstApproved)
  } catch (error) {
    showError(error)
  } finally {
    isLoading.value = false
  }
}

watch(
  () => [currentUser.value?.id, currentUser.value?.role, currentUser.value?.role_id],
  loadDashboard,
  { immediate: true },
)

watch(
  universityTab,
  (tab) => {
    if (tab === 'apply') resetSubmissionForm()
  },
)
</script>

<template>
  <section class="university-dashboard">
    <div v-if="isLoading" class="dashboard-message">Loading university details...</div>
    <div v-else-if="errorMessage && !schoolId" class="dashboard-message dashboard-error">
      {{ errorMessage }}
    </div>
    <template v-else>
      <div v-if="universityTab === 'manage'" class="university-view">
      <div class="university-heading">
        <div>
          <p class="eyebrow">INSTITUTION PORTAL</p>
          <h1>Manage your university</h1>
          <p>Review your institution listings and their verification status.</p>
        </div>
        <button type="button" class="primary-btn submit-university-btn" @click="universityTab = 'apply'">
          <span aria-hidden="true">+</span> Submit University
        </button>
      </div>

      <div class="university-list-card">
        <div class="list-card-heading">
          <h2>Your Universities</h2>
          <span>{{ universities.length }} listings</span>
        </div>
        <div class="university-list">
          <article v-for="university in universities" :key="university.id" class="university-row">
            <div>
              <h3>{{ university.name }}</h3>
              <span class="university-status" :class="university.statusClass">
                {{ university.status }}
              </span>
            </div>
            <div class="university-row-actions">
              <button type="button" class="text-btn" @click="selectUniversity(university)">View</button>
              <button type="button" class="danger-text-btn" @click="openDeleteConfirmation(university)">
                Delete
              </button>
            </div>
          </article>
        </div>
      </div>

        </div>

        <div v-else-if="universityTab === 'detail'" class="university-view detail-view">
          <div class="university-heading">
            <div>
              <button type="button" class="back-btn" @click="universityTab = 'manage'">
                ← Back to Universities
              </button>
              <p class="eyebrow">UNIVERSITY PROFILE</p>
              <h1>{{ selectedUniversity?.name || form.name }}</h1>
              <p>Edit university information and review its current offering analytics.</p>
            </div>
            <span class="profile-status" :class="selectedUniversity?.statusClass">
              {{ selectedUniversity?.status || 'Connected' }}
            </span>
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

          <form class="university-form-card detail-form-card" @submit.prevent="submitUniversity">
            <div class="detail-form-heading">
              <div>
                <h2>University information</h2>
                <p>Changes are saved to your institution profile.</p>
              </div>
              <button type="submit" class="primary-btn" :disabled="isSaving || submissionLimitReached">
                {{ isSaving ? 'Saving...' : 'Save Changes' }}
              </button>
            </div>
            <div class="university-form-fields">
              <div class="form-group form-group-wide">
                <label for="detail-university-name">University Name</label>
                <input id="detail-university-name" v-model="form.name" required />
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label for="detail-abbreviation">Abbreviation</label>
                  <input id="detail-abbreviation" v-model="form.abbreviation" />
                </div>
                <div class="form-group">
                  <label for="detail-institution-type">Institution Type</label>
                  <select id="detail-institution-type" v-model="form.type">
                    <option>Public</option>
                    <option>Private</option>
                    <option>Community College</option>
                  </select>
                </div>
              </div>
              <div class="form-group form-group-wide">
                <label for="detail-website">University Website</label>
                <input id="detail-website" v-model="form.website" type="url" placeholder="https://" />
              </div>
              <div class="form-group form-group-wide">
                <label for="detail-address">Address</label>
                <input id="detail-address" v-model="form.address" />
              </div>
            </div>
          </form>

          <div class="programs-panel detail-programs-panel">
            <div class="programs-heading">
              <div>
                <h2>Programs offered</h2>
                <p>Manage the courses listed for this university.</p>
              </div>
              <button type="button" class="primary-btn add-program-btn" @click="isAddProgramOpen = !isAddProgramOpen">
                + Add Program
              </button>
            </div>
            <div v-if="isAddProgramOpen" class="add-program-form">
              <select v-model="newProgram.courseId" aria-label="Program">
                <option value="" disabled>Select a course</option>
                <option v-for="course in courseCatalog" :key="course.id" :value="course.id">
                  {{ course.code || 'Program' }} — {{ course.name }}
                </option>
              </select>
              <button type="button" class="primary-btn" @click="addProgram">Add</button>
            </div>
            <div v-if="programs.length" class="program-list">
              <div v-for="(program, index) in programs" :key="`${program.id}-${index}`" class="program-row">
                <span>{{ program.code }}</span>
                <span>{{ program.name }}</span>
                <button type="button" aria-label="Remove program" @click="removeProgram(program, index)">×</button>
              </div>
            </div>
            <p v-else class="empty-programs">No programs have been added yet.</p>
          </div>
        </div>

        <div v-else class="university-view apply-view">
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

      <form v-if="schoolId || isNewSubmission" class="university-form-card" @submit.prevent="submitUniversity">
        <div class="university-form-fields">
          <div class="form-group form-group-wide">
            <label for="university-name">University Name</label>
            <input
              id="university-name"
              v-model="form.name"
              required
              placeholder="University name"
              :disabled="submissionLimitReached"
            />
          </div>

          <div class="form-row">
            <div class="form-group">
              <label for="university-abbreviation">University Abbreviation</label>
              <input
                id="university-abbreviation"
                v-model="form.abbreviation"
                placeholder="Abbreviation"
                :disabled="submissionLimitReached"
              />
            </div>
            <div class="form-group">
              <label for="institution-type">Institution Type</label>
              <select id="institution-type" v-model="form.type" :disabled="submissionLimitReached">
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
              placeholder="https://"
              :disabled="submissionLimitReached"
            />
          </div>

          <div class="form-group form-group-wide">
            <label for="university-address">Address</label>
            <input
              id="university-address"
              v-model="form.address"
              placeholder="Address connected to maps"
              :disabled="submissionLimitReached"
            />
          </div>
        </div>

        <div class="map-placeholder">
          <span class="map-label">MAPS API</span>
          <p>Location selection / pinning</p>
          <span class="map-pin" aria-hidden="true">⌖</span>
        </div>

        <div class="programs-panel">
          <div class="programs-heading">
            <h2>Programs</h2>
            <button
              type="button"
              class="primary-btn add-program-btn"
              :disabled="submissionLimitReached"
              @click="isAddProgramOpen = !isAddProgramOpen"
            >
              + Add Program
            </button>
          </div>
          <div v-if="isAddProgramOpen" class="add-program-form">
            <select v-model="newProgram.courseId" aria-label="Program" :disabled="submissionLimitReached">
              <option value="" disabled>Select a course from the catalog</option>
              <option v-for="course in courseCatalog" :key="course.id" :value="course.id">
                {{ course.code ? `${course.code} — ` : '' }}{{ course.name }}
              </option>
            </select>
            <button type="button" class="primary-btn" :disabled="submissionLimitReached" @click="addProgram">
              Add
            </button>
          </div>
          <div v-if="programs.length" class="program-list">
            <div v-for="(program, index) in programs" :key="`${program.id}-${index}`" class="program-row">
              <span>{{ program.code || '—' }}</span>
              <span>{{ program.name }}</span>
              <button type="button" aria-label="Remove program" @click="removeProgram(program, index)">×</button>
            </div>
          </div>
          <p v-else class="empty-programs">Add the programs offered by this university.</p>
        </div>

        <div class="form-actions">
          <span>Applying as {{ institutionName }}</span>
          <button type="submit" class="primary-btn" :disabled="isSaving">
            {{ isSaving ? 'Submitting...' : 'Submit University Request' }}
          </button>
        </div>
      </form>
      </div>
    </template>
    <div v-if="universityToDelete" class="delete-modal-overlay" role="presentation" @click.self="closeDeleteConfirmation">
      <div class="delete-modal" role="dialog" aria-modal="true" aria-labelledby="delete-university-title">
        <h2 id="delete-university-title">Delete university?</h2>
        <p>
          This permanently removes <strong>{{ universityToDelete.name }}</strong> and its course links.
          Type the exact university name to confirm.
        </p>
        <input
          v-model="deleteConfirmation"
          :placeholder="universityToDelete.name"
          aria-label="University name confirmation"
          @keyup.enter="deleteUniversity"
        />
        <div class="delete-modal-actions">
          <button type="button" class="secondary-modal-btn" @click="closeDeleteConfirmation">Cancel</button>
          <button
            type="button"
            class="danger-modal-btn"
            :disabled="deleteConfirmation.trim() !== universityToDelete.name || isDeleting"
            @click="deleteUniversity"
          >
            {{ isDeleting ? 'Deleting...' : 'Delete University' }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.university-dashboard {
  min-height: calc(100vh - 75px);
  padding: 54px 7% 80px;
}

.dashboard-message {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 12px;
  color: var(--muted);
  margin: 0 auto;
  max-width: 760px;
  padding: 22px 24px;
  text-align: center;
}

.dashboard-error {
  border-color: #f3c7cb;
  color: #b4232d;
}

.submission-limit-notice {
  background: #fff8ec;
  border: 1px solid #f1d39b;
  border-radius: 12px;
  color: #785421;
  margin: 0 auto 22px;
  max-width: 1080px;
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
}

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

.university-heading h1 {
  color: var(--blue-dark);
  font-family: 'Playfair Display', serif;
  font-size: clamp(32px, 4vw, 44px);
  margin-bottom: 8px;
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
  background: #eaf9f1;
  border-radius: 999px;
  color: #16814c;
  font-size: 13px;
  font-weight: 700;
  padding: 8px 14px;
  white-space: nowrap;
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

.analytics-note,
.detail-form-heading p,
.programs-heading p {
  color: var(--muted);
  font-size: 13px;
}

.detail-form-card {
  display: block;
  margin-bottom: 22px;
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

.detail-programs-panel {
  background: var(--white);
}

.university-heading > div > p:last-child {
  color: var(--muted);
}

.submit-university-btn {
  white-space: nowrap;
}

.university-list-card,
.university-form-card {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 16px;
  box-shadow: 0 10px 28px rgba(18, 52, 91, 0.06);
}

.university-list-card {
  padding: 28px;
}

.list-card-heading,
.programs-heading,
.form-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.list-card-heading {
  margin-bottom: 18px;
}

.list-card-heading h2,
.programs-heading h2 {
  color: var(--blue-dark);
  font-size: 19px;
}

.list-card-heading span {
  color: var(--muted);
  font-size: 13px;
}

.university-list {
  display: grid;
  gap: 12px;
}

.university-row {
  align-items: center;
  background: #f8fbff;
  border: 1px solid #e3edf7;
  border-radius: 12px;
  display: flex;
  justify-content: space-between;
  gap: 20px;
  padding: 20px 22px;
}

.university-row-actions {
  align-items: center;
  display: flex;
  flex-shrink: 0;
  gap: 18px;
}

.danger-text-btn {
  background: none;
  border: 0;
  color: #c83b46;
  cursor: pointer;
  font: 700 14px 'DM Sans', sans-serif;
}

.delete-modal-overlay {
  align-items: center;
  background: rgba(18, 52, 91, 0.35);
  display: flex;
  inset: 0;
  justify-content: center;
  padding: 20px;
  position: fixed;
  z-index: 300;
}

.delete-modal {
  background: var(--white);
  border-radius: 16px;
  box-shadow: 0 20px 60px rgba(18, 52, 91, 0.22);
  max-width: 480px;
  padding: 28px;
  width: 100%;
}

.delete-modal h2 {
  color: var(--blue-dark);
  font-size: 21px;
  margin-bottom: 10px;
}

.delete-modal p {
  color: var(--muted);
  font-size: 14px;
  line-height: 1.6;
  margin-bottom: 18px;
}

.delete-modal input {
  margin-bottom: 20px;
}

.delete-modal-actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
}

.secondary-modal-btn,
.danger-modal-btn {
  border-radius: 8px;
  cursor: pointer;
  font: 700 13px 'DM Sans', sans-serif;
  padding: 11px 16px;
}

.secondary-modal-btn {
  background: var(--white);
  border: 1px solid var(--border);
  color: var(--muted);
}

.danger-modal-btn {
  background: #c83b46;
  border: 1px solid #c83b46;
  color: var(--white);
}

.danger-modal-btn:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.university-row h3 {
  color: var(--text);
  font-size: 16px;
  margin-bottom: 8px;
}

.university-status {
  font-size: 13px;
  font-weight: 700;
}

.university-status.approved { color: #20a765; }
.university-status.pending { color: #d88a27; }
.university-status.declined { color: #dc4d58; }

.text-btn,
.close-detail-btn {
  background: none;
  border: 0;
  color: var(--blue);
  cursor: pointer;
  font: 700 14px 'DM Sans', sans-serif;
}

.university-detail {
  align-items: center;
  background: #eef6ff;
  border: 1px solid #cfe2f7;
  border-radius: 12px;
  display: flex;
  justify-content: space-between;
  gap: 16px;
  margin-top: 16px;
  padding: 16px 20px;
}

.detail-label {
  color: var(--muted);
  display: block;
  font-size: 11px;
  margin-bottom: 4px;
  text-transform: uppercase;
}

.university-form-card {
  display: grid;
  gap: 24px;
  grid-template-columns: minmax(0, 1.15fr) minmax(280px, 0.85fr);
  padding: 30px;
}

.university-form-fields {
  display: grid;
  gap: 2px;
}

.form-group-wide {
  grid-column: 1 / -1;
}

.form-group label {
  color: var(--blue-dark);
}

.map-placeholder {
  background: #f4f8fc;
  border: 1px dashed #b7cbe0;
  border-radius: 12px;
  min-height: 244px;
  padding: 22px;
  position: relative;
}

.map-label {
  color: var(--blue-dark);
  font-size: 12px;
  font-weight: 700;
}

.map-placeholder p {
  color: var(--muted);
  font-size: 13px;
  margin-top: 6px;
}

.map-pin {
  color: var(--blue);
  display: block;
  font-size: 58px;
  left: 50%;
  position: absolute;
  top: 50%;
  transform: translate(-50%, -35%);
}

.programs-panel {
  border: 1px solid var(--border);
  border-radius: 12px;
  grid-column: 1 / -1;
  overflow: hidden;
}

.programs-heading {
  border-bottom: 1px solid var(--border);
  padding: 12px 16px;
}

.add-program-btn {
  font-size: 12px;
  padding: 9px 15px;
}

.add-program-form {
  background: #f8fbff;
  border-bottom: 1px solid var(--border);
  display: grid;
  gap: 10px;
  grid-template-columns: 0.35fr 1fr auto;
  padding: 12px 16px;
}

.add-program-form input {
  padding: 9px 11px;
}

.add-program-form .primary-btn {
  padding: 9px 16px;
}

.program-row {
  align-items: center;
  border-bottom: 1px solid #edf3f8;
  display: grid;
  gap: 16px;
  grid-template-columns: 0.35fr 1fr auto;
  padding: 14px 16px;
}

.program-row:last-child { border-bottom: 0; }
.program-row span:first-child { color: var(--blue-dark); font-weight: 700; }
.program-row span:nth-child(2) { color: var(--muted); font-size: 14px; }
.program-row button { background: none; border: 0; color: var(--muted); cursor: pointer; font-size: 20px; }
.empty-programs { color: var(--muted); font-size: 14px; padding: 20px 16px; }

.form-actions {
  align-items: center;
  grid-column: 1 / -1;
}

.form-actions span {
  color: var(--muted);
  font-size: 13px;
}

@media (max-width: 760px) {
  .university-dashboard { padding: 36px 20px 60px; }
  .university-heading { align-items: flex-start; flex-direction: column; }
  .university-form-card { display: flex; flex-direction: column; padding: 20px; }
  .add-program-form { grid-template-columns: 1fr; }
  .form-actions { align-items: flex-start; flex-direction: column; }
  .analytics-grid { grid-template-columns: 1fr; }
  .detail-form-heading { align-items: flex-start; flex-direction: column; }
  .university-row { align-items: flex-start; flex-direction: column; }
  .university-row-actions { width: 100%; }
}
</style>

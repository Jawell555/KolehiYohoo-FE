<script setup>
import { computed, reactive, ref } from 'vue'
import { useAuth } from '../../composables/useAuth'
import { useAdmin } from '../../composables/useAdmin'
import { useDialogFocus } from '../../composables/useDialogFocus'
import { useUniversityDashboard } from '../../composables/useUniversityDashboard'
import { useToast } from '../../composables/useToast'
import { normalizeCourseName, parseBulkCourses } from '../../utils/parseBulkCourses'

const props = defineProps({
  programs: {
    type: Array,
    default: () => [],
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  isDetail: {
    type: Boolean,
    default: false,
  },
  schoolId: {
    type: [Number, String],
    default: null,
  },
  isPending: {
    type: Boolean,
    default: false,
  },
  liveCount: {
    type: Number,
    default: null,
  },
  courseCatalog: {
    type: Array,
    default: null,
  },
  selectForRemoval: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits([
  'add-local',
  'remove-local',
  'programs-updated',
  'program-acronym-updated',
  'missing-programs',
])

const {
  courseCatalog: institutionCourseCatalog,
  linkProgram,
  bulkLinkPrograms,
  unlinkProgram,
  updateUniversity,
} = useUniversityDashboard()
const availableCourseCatalog = computed(() => props.courseCatalog || institutionCourseCatalog.value)
const { showToast } = useToast()
const { currentUser } = useAuth()
const { bulkCreateCourses, fetchCourses } = useAdmin()
const isAdmin = computed(() => currentUser.value?.role === 'admin' || currentUser.value?.role_id === 3)
const isInstitution = computed(
  () => currentUser.value?.role === 'institution' || currentUser.value?.role_id === 2,
)

const isAddProgramOpen = ref(false)
const newProgram = reactive({ courseId: '' })
const isAddingProgram = ref(false)
const removingProgramId = ref(null)
const savingAcronymProgramId = ref(null)
const selectedProgramIds = ref([])
const isBulkAddOpen = ref(false)
const bulkProgramText = ref('')
const isBulkAddingPrograms = ref(false)
const bulkProgramDialogRef = ref(null)
const bulkProgramPreview = computed(() => parseBulkCourses(bulkProgramText.value))

function closeBulkProgramModal(force = false) {
  if (force || !isBulkAddingPrograms.value) isBulkAddOpen.value = false
}

useDialogFocus(bulkProgramDialogRef, isBulkAddOpen, closeBulkProgramModal)

async function onAddProgram() {
  if (!newProgram.courseId || isAddingProgram.value) return
  const course = availableCourseCatalog.value.find((item) => String(item.id) === String(newProgram.courseId))
  if (!course || props.programs.some((item) => String(item.id) === String(course.id))) return

  if (!props.isDetail || !props.schoolId) {
    emit('add-local', {
      id: course.id,
      code: course.code || '',
      name: course.name,
    })
    newProgram.courseId = ''
    isAddProgramOpen.value = false
    showToast('Program added.', 'Success')
  } else {
    isAddingProgram.value = true
    const result = await linkProgram(props.schoolId, course.id)
    isAddingProgram.value = false
    if (result.success) {
      newProgram.courseId = ''
      isAddProgramOpen.value = false
      emit('programs-updated', result.courses)
    }
  }
}

async function onRemoveProgram(program, index) {
  if (props.disabled) return

  if (!props.isDetail || !props.schoolId) {
    emit('remove-local', index)
    showToast('Program removed.', 'Success')
    return
  }

  if (removingProgramId.value) return
  removingProgramId.value = program.id

  const result = await unlinkProgram(props.schoolId, program.id)
  removingProgramId.value = null
  if (result.success) {
    emit('programs-updated', result.courses)
  }
}

function toggleProgramRemoval(programId, isSelected) {
  const id = String(programId)
  selectedProgramIds.value = isSelected
    ? [...new Set([...selectedProgramIds.value, id])]
    : selectedProgramIds.value.filter((selectedId) => selectedId !== id)
}

function removeSelectedPrograms() {
  const selectedIds = new Set(selectedProgramIds.value)
  const indexes = props.programs
    .map((program, index) => (selectedIds.has(String(program.id)) ? index : -1))
    .filter((index) => index >= 0)
    .sort((left, right) => right - left)

  for (const index of indexes) emit('remove-local', index)
  selectedProgramIds.value = []
  if (indexes.length) {
    showToast(`Removed ${indexes.length} program${indexes.length === 1 ? '' : 's'}.`, 'Success')
  }
}

function removeAllPrograms() {
  const count = props.programs.length
  for (let index = count - 1; index >= 0; index -= 1) {
    emit('remove-local', index)
  }
  selectedProgramIds.value = []
  showToast(`Removed ${count} program${count === 1 ? '' : 's'}.`, 'Success')
}

async function onProgramAcronymChange(program, event) {
  const acronym = event.target.value.trim() || null
  const currentAcronym = program.code || null
  if (acronym === currentAcronym) return

  if (props.isDetail && props.schoolId && isInstitution.value) {
    if (savingAcronymProgramId.value !== null) return
    savingAcronymProgramId.value = program.id
    const result = await updateUniversity(props.schoolId, {
      course_acronyms: { [program.id]: acronym },
    })
    savingAcronymProgramId.value = null
    if (!result.success) {
      event.target.value = program.code || ''
      return
    }

    emit(
      'programs-updated',
      props.programs.map((item) =>
        String(item.id) === String(program.id) ? { ...item, code: acronym || '' } : item,
      ),
    )
    return
  }

  emit('program-acronym-updated', { id: program.id, code: acronym || '' })
}

function openBulkProgramModal() {
  bulkProgramText.value = ''
  isBulkAddOpen.value = true
}

function catalogByName() {
  const catalog = new Map()
  for (const course of availableCourseCatalog.value) {
    const key = normalizeCourseName(course.name)
    if (key && !catalog.has(key)) catalog.set(key, course)
  }
  return catalog
}

function addProgramLocally(course) {
  emit('add-local', {
    id: course.id,
    code: course.code || '',
    name: course.name,
  })
}

async function onBulkAddPrograms() {
  if (isBulkAddingPrograms.value || props.disabled) return

  const parsedPrograms = bulkProgramPreview.value
  if (parsedPrograms.length === 0) {
    showToast('Paste at least one program to add.', 'Error')
    return
  }

  const currentNames = new Set(props.programs.map((program) => normalizeCourseName(program.name)))
  const seenNames = new Set()
  const existingPrograms = []
  const missingPrograms = []
  let duplicateCount = 0
  let catalog = catalogByName()

  for (const program of parsedPrograms) {
    const key = normalizeCourseName(program.course_name)
    if (!key || seenNames.has(key) || currentNames.has(key)) {
      duplicateCount++
      continue
    }
    seenNames.add(key)

    const existing = catalog.get(key)
    if (existing) {
      existingPrograms.push(existing)
    } else {
      missingPrograms.push(program)
    }
  }

  isBulkAddingPrograms.value = true
  try {
    if (isAdmin.value) {
      let importResult = { created: 0, skipped: 0 }
      if (missingPrograms.length > 0) {
        importResult = await bulkCreateCourses(missingPrograms)
        if (!importResult.success) {
          showToast(importResult.message || 'Could not add missing programs to the course catalog.', 'Error')
          return
        }
        await fetchCourses(true)
        catalog = catalogByName()
      }

      const programsToAdd = [
        ...existingPrograms,
        ...missingPrograms.map((program) => catalog.get(normalizeCourseName(program.course_name))),
      ].filter(Boolean)

      for (const course of programsToAdd) {
        addProgramLocally(course)
      }

      const notFound = missingPrograms.filter(
        (program) => !catalog.has(normalizeCourseName(program.course_name)),
      )
      if (notFound.length > 0) {
        showToast(
          `Could not match ${notFound.length} imported program(s) to the refreshed catalog.`,
          'Error',
        )
        return
      }

      closeBulkProgramModal(true)
      showToast(
        `Added ${programsToAdd.length} program(s) to the university form; ${importResult.created} new course(s) added to the catalog and ${duplicateCount + importResult.skipped} duplicate(s) skipped. Save the university to apply the links.`,
        'Success',
      )
      return
    }

    if (!isInstitution.value) {
      showToast('Only institution and admin users can bulk add university programs.', 'Error')
      return
    }

    if (props.isDetail && props.schoolId) {
      const result = await bulkLinkPrograms(
        props.schoolId,
        existingPrograms.map((course) => course.id),
        missingPrograms,
      )
      if (result.success) {
        if (result.courses) emit('programs-updated', result.courses)
        closeBulkProgramModal(true)
      }
      return
    }

    for (const course of existingPrograms) {
      addProgramLocally(course)
    }
    emit('missing-programs', missingPrograms)
    closeBulkProgramModal(true)
    showToast(
      `Added ${existingPrograms.length} existing program(s). ${missingPrograms.length} new program request(s) will be sent for admin review with the university submission; ${duplicateCount} duplicate(s) skipped.`,
      'Success',
    )
  } finally {
    isBulkAddingPrograms.value = false
  }
}
</script>

<template>
  <div class="programs-panel">
    <div class="programs-heading">
      <div>
        <div class="programs-title-row">
          <h2>Programs offered</h2>
          <span v-if="isPending" class="pending-field-pill">
            Course Changes Pending Approval
          </span>
        </div>
        <p v-if="isDetail">Manage the courses listed for this university.</p>
        <span
          v-if="isPending && liveCount !== null"
          class="live-diff-note"
        >
          Currently published live programs: {{ liveCount }} course{{ liveCount === 1 ? '' : 's' }}
        </span>
      </div>
      <div class="programs-heading-actions">
        <button
          type="button"
          class="primary-btn add-program-btn bulk-add-program-btn"
          :disabled="disabled"
          @click="openBulkProgramModal"
        >
          Bulk Add Programs
        </button>
        <button
          type="button"
          class="primary-btn add-program-btn"
          :disabled="disabled"
          @click="isAddProgramOpen = !isAddProgramOpen"
        >
          + Add Program
        </button>
      </div>
    </div>

    <div v-if="isAddProgramOpen" class="add-program-form">
      <select
        v-model="newProgram.courseId"
        class="program-select"
        aria-label="Program"
        :disabled="disabled || isAddingProgram"
      >
        <option value="" disabled>Select a course</option>
        <option v-for="course in availableCourseCatalog" :key="course.id" :value="course.id">
          {{ course.code ? `${course.code} — ` : '' }}{{ course.name }}
        </option>
      </select>
      <button
        type="button"
        class="primary-btn btn-add-program"
        :disabled="disabled || isAddingProgram || !newProgram.courseId"
        @click="onAddProgram"
      >
        <span v-if="isAddingProgram" class="btn-spinner" aria-hidden="true"></span>
        <span>{{ isAddingProgram ? 'Adding...' : 'Add' }}</span>
      </button>
    </div>

    <div v-if="programs.length" class="program-list">
      <div v-if="selectForRemoval" class="program-selection-toolbar">
        <span>Check programs you want to remove.</span>
        <div class="program-selection-actions">
          <button
            type="button"
            class="program-selection-remove"
            :disabled="disabled || selectedProgramIds.length === 0"
            @click="removeSelectedPrograms"
          >
            Remove selected{{ selectedProgramIds.length ? ` (${selectedProgramIds.length})` : '' }}
          </button>
          <button
            type="button"
            class="program-selection-remove"
            :disabled="disabled"
            @click="removeAllPrograms"
          >
            Remove all
          </button>
        </div>
      </div>
      <div v-for="(program, index) in programs" :key="`${program.id}-${index}`" class="program-row">
        <input
          v-if="isAdmin || isInstitution"
          class="program-acronym-input"
          :value="program.code || ''"
          :aria-label="`Acronym for ${program.name}`"
          :placeholder="isDetail ? 'Acronym' : 'Add acronym'"
          maxlength="50"
          :disabled="disabled || savingAcronymProgramId !== null"
          @change="onProgramAcronymChange(program, $event)"
        />
        <span v-else>{{ program.code || '—' }}</span>
        <span>{{ program.name }}</span>
        <input
          v-if="selectForRemoval"
          type="checkbox"
          class="program-removal-checkbox"
          :checked="selectedProgramIds.includes(String(program.id))"
          :aria-label="`Select ${program.name} for removal`"
          :disabled="disabled"
          @change="toggleProgramRemoval(program.id, $event.target.checked)"
        />
        <button
          v-else
          type="button"
          class="program-remove-btn"
          :disabled="disabled || removingProgramId === program.id"
          aria-label="Remove program"
          @click="onRemoveProgram(program, index)"
        >
          <span v-if="removingProgramId === program.id" class="mini-spinner" aria-hidden="true"></span>
          <span v-else>×</span>
        </button>
      </div>
    </div>
    <p v-else class="empty-programs">
      {{ isDetail ? 'No programs have been added yet.' : 'Add the programs offered by this university.' }}
    </p>

    <Teleport to="body">
      <div
        v-if="isBulkAddOpen"
        class="bulk-program-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bulk-program-title"
        @click.self="closeBulkProgramModal"
      >
        <div
          ref="bulkProgramDialogRef"
          class="bulk-program-modal"
          tabindex="-1"
        >
          <h3 id="bulk-program-title">Bulk Add Programs</h3>
          <p>
            Paste section headings followed by one program per line. The heading becomes the course category.
            Existing programs are matched without regard to case or extra spaces, and duplicates are skipped.
          </p>
          <p v-if="isInstitution" class="bulk-program-notice">
            Programs missing from the catalog will be sent to the admin review queue.
          </p>
          <p v-else-if="isAdmin" class="bulk-program-notice">
            Missing programs will be added to the catalog under their section heading. Save the university to link them.
          </p>
          <textarea
            v-model="bulkProgramText"
            class="bulk-program-textarea"
            aria-label="Program list"
            placeholder="College of Computer Studies&#10;Bachelor of Science in Computer Science&#10;Bachelor of Science in Information Technology"
            :disabled="disabled || isBulkAddingPrograms"
          ></textarea>
          <span class="bulk-program-preview">
            {{ bulkProgramPreview.length }} program{{ bulkProgramPreview.length === 1 ? '' : 's' }} detected
          </span>
          <div class="bulk-program-actions">
            <button
              type="button"
              class="bulk-program-cancel"
              :disabled="isBulkAddingPrograms"
              @click="closeBulkProgramModal"
            >
              Cancel
            </button>
            <button
              type="button"
              class="primary-btn bulk-program-submit"
              :disabled="disabled || isBulkAddingPrograms || bulkProgramPreview.length === 0"
              @click="onBulkAddPrograms"
            >
              <span v-if="isBulkAddingPrograms" class="btn-spinner" aria-hidden="true"></span>
              <span>{{ isBulkAddingPrograms ? 'Adding...' : 'Add Programs' }}</span>
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.programs-panel {
  border: 1px solid var(--border);
  border-radius: 12px;
  grid-column: 1 / -1;
  overflow: hidden;
  background: var(--white);
}

.programs-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  border-bottom: 1px solid var(--border);
  padding: 12px 16px;
}

.programs-heading-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
}

.programs-heading h2 {
  color: var(--blue-dark);
  font-size: 19px;
  margin: 0;
}

.programs-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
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

[data-theme='dark'] .pending-field-pill {
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  border-color: rgba(245, 158, 11, 0.35);
}

.live-diff-note {
  display: inline-block;
  font-size: 11.5px;
  color: #92400e;
  background: #fffbeb;
  border: 1px dashed #fde68a;
  border-radius: 6px;
  padding: 3px 8px;
  margin-top: 5px;
}

[data-theme='dark'] .live-diff-note {
  background: rgba(245, 158, 11, 0.12);
  color: #fde68a;
  border-color: rgba(245, 158, 11, 0.35);
}

.programs-heading p {
  color: var(--muted);
  font-size: 13px;
  margin: 2px 0 0;
}

.add-program-btn {
  font-size: 12px;
  padding: 9px 15px;
}

.bulk-add-program-btn {
  background: #15803d;
}

.bulk-add-program-btn:hover:not(:disabled) {
  background: #166534;
}

.bulk-program-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1300;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.6);
}

.bulk-program-modal {
  width: min(100%, 620px);
  max-height: calc(100dvh - 40px);
  overflow-y: auto;
  padding: 24px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--surface-elevated, var(--white));
  color: var(--text);
  outline: none;
  box-shadow: 0 24px 48px rgba(15, 23, 42, 0.25);
}

.bulk-program-modal h3 {
  margin: 0 0 8px;
  color: var(--blue-dark);
  font-size: 19px;
}

.bulk-program-modal p {
  margin: 0 0 10px;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.5;
}

.bulk-program-modal .bulk-program-notice {
  color: var(--blue-dark);
  font-weight: 600;
}

.bulk-program-textarea {
  width: 100%;
  min-height: 260px;
  box-sizing: border-box;
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--input-bg);
  color: var(--text);
  font: inherit;
  font-size: 13px;
  line-height: 1.5;
  resize: vertical;
}

.bulk-program-preview {
  display: block;
  margin-top: 6px;
  color: var(--muted);
  font-size: 12px;
}

.bulk-program-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 18px;
}

.bulk-program-actions button {
  min-height: 38px;
  padding: 8px 14px;
  border-radius: 8px;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.bulk-program-cancel {
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
}

.bulk-program-actions button:disabled {
  cursor: not-allowed;
  opacity: 0.65;
}

.bulk-program-submit {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border: 0;
}

.add-program-form {
  background: var(--pale);
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  width: 100%;
  box-sizing: border-box;
}

.add-program-form .program-select {
  flex: 1 1 auto;
  min-width: 0;
  width: 100%;
  padding: 8px 14px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--input-bg);
  font-size: 13.5px;
  color: var(--text);
  height: 38px;
}

.add-program-form .btn-add-program {
  align-items: center;
  border-radius: 8px;
  display: inline-flex;
  flex: 0 0 auto;
  font-size: 12.5px;
  font-weight: 700;
  gap: 6px;
  height: 36px;
  justify-content: center;
  min-width: 74px;
  padding: 6px 16px;
  white-space: nowrap;
}

.add-program-form .btn-add-program:disabled,
.primary-btn:disabled {
  cursor: not-allowed;
  opacity: 0.65;
  transform: none !important;
}

.program-list {
  display: flex;
  flex-direction: column;
}

.program-selection-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--border);
  color: var(--muted);
  font-size: 12px;
}

.program-selection-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 8px;
}

.program-selection-remove {
  flex: 0 0 auto;
  padding: 6px 10px;
  border: 1px solid #fecaca;
  border-radius: 6px;
  background: var(--surface-elevated, #fff);
  color: #b91c1c;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.program-selection-remove:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.program-row {
  align-items: center;
  border-bottom: 1px solid var(--border);
  display: grid;
  gap: 16px;
  grid-template-columns: 0.35fr 1fr auto;
  padding: 14px 16px;
}

.program-removal-checkbox {
  width: 18px;
  height: 18px;
  margin: 0;
  accent-color: #dc2626;
  cursor: pointer;
}

.program-removal-checkbox:disabled {
  cursor: not-allowed;
}

.program-acronym-input {
  width: 110px;
  min-width: 70px;
  padding: 5px 7px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--input-bg);
  color: var(--text);
  font: inherit;
  font-size: 12px;
}

.program-row:last-child {
  border-bottom: 0;
}

.program-row span:first-child {
  color: var(--blue-dark);
  font-weight: 700;
}

.program-row span:nth-child(2) {
  color: var(--text);
  opacity: 0.92;
  font-size: 14px;
}

.program-remove-btn {
  align-items: center;
  background: none;
  border: 0;
  border-radius: 6px;
  color: var(--muted);
  cursor: pointer;
  display: inline-flex;
  font-size: 20px;
  height: 28px;
  justify-content: center;
  padding: 0;
  transition: all 0.2s ease;
  width: 28px;
}

.program-remove-btn:hover:not(:disabled) {
  background: #fee2e2;
  color: #dc2626;
}

[data-theme='dark'] .program-remove-btn:hover:not(:disabled) {
  background: rgba(239, 68, 68, 0.2);
  color: #fca5a5;
}

.program-remove-btn:disabled {
  cursor: not-allowed;
  opacity: 0.7;
}

.empty-programs {
  color: var(--muted);
  font-size: 14px;
  padding: 20px 16px;
  margin: 0;
}

.primary-btn {
  background: var(--blue, #1a56db);
  color: #ffffff;
  border: none;
  border-radius: 8px;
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

.btn-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #ffffff;
  border-radius: 50%;
  display: inline-block;
  animation: btnSpin 0.7s linear infinite;
  flex-shrink: 0;
}

.mini-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(180, 35, 45, 0.3);
  border-top-color: #b4232d;
  border-radius: 50%;
  display: inline-block;
  animation: btnSpin 0.7s linear infinite;
  flex-shrink: 0;
}

@keyframes btnSpin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 760px) {
  .add-program-form {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }
  .add-program-form .btn-add-program {
    width: 100%;
    height: 38px;
  }

  .programs-heading-actions {
    flex-direction: column-reverse;
    align-items: stretch;
  }

  .programs-heading-actions .add-program-btn {
    width: 100%;
  }
}
</style>

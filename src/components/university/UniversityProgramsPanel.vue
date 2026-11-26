<script setup>
import { computed, reactive, ref } from 'vue'
import { useUniversityDashboard } from '../../composables/useUniversityDashboard'
import { useToast } from '../../composables/useToast'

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
})

const emit = defineEmits(['add-local', 'remove-local', 'programs-updated'])

const { courseCatalog: institutionCourseCatalog, linkProgram, unlinkProgram } = useUniversityDashboard()
const availableCourseCatalog = computed(() => props.courseCatalog || institutionCourseCatalog.value)
const { showToast } = useToast()

const isAddProgramOpen = ref(false)
const newProgram = reactive({ courseId: '' })
const isAddingProgram = ref(false)
const removingProgramId = ref(null)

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
      <button
        type="button"
        class="primary-btn add-program-btn"
        :disabled="disabled"
        @click="isAddProgramOpen = !isAddProgramOpen"
      >
        + Add Program
      </button>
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
      <div v-for="(program, index) in programs" :key="`${program.id}-${index}`" class="program-row">
        <span>{{ program.code || '—' }}</span>
        <span>{{ program.name }}</span>
        <button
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

.program-row {
  align-items: center;
  border-bottom: 1px solid var(--border);
  display: grid;
  gap: 16px;
  grid-template-columns: 0.35fr 1fr auto;
  padding: 14px 16px;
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
}
</style>

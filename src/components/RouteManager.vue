<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useRouting } from '../composables/useRouting'
import { useToast } from '../composables/useToast'
import MapPicker from './MapPicker.vue'
import RouteDeleteModal from './RouteDeleteModal.vue'

const props = defineProps({
  school: { type: Object, required: true },
  disabled: { type: Boolean, default: false },
  autoLoad: { type: Boolean, default: false },
})

const { verifiedRaw, isLoadingVerified, manageError, loadVerified, createRoute, updateRoute, removeRoute } =
  useRouting()
const { showToast } = useToast()

const MAX_LEGS = 12

const MODES = [
  { value: 'jeepney', label: 'Jeepney' },
  { value: 'tricycle', label: 'Tricycle' },
  { value: 'bus', label: 'Bus / UV' },
  { value: 'train', label: 'LRT / MRT' },
  { value: 'walk', label: 'Walk' },
]

function blankLeg() {
  return { mode: 'jeepney', to_name: '', to_lat: null, to_lng: null, endsAtSchool: false, minutes: '', fare: '', line: '' }
}

function blankForm() {
  return {
    title: '',
    notes: '',
    total_fare: '',
    total_minutes: '',
    start: { name: '', lat: null, lng: null },
    legs: [blankLeg()],
  }
}

const isOpen = ref(false)
const editingRouteId = ref(null)
const isSaving = ref(false)
const routeToDelete = ref(null)
const isDeleting = ref(false)
const deleteError = ref('')
const formError = ref('')
const picking = ref(null)
const formEl = ref(null)
const form = reactive(blankForm())

const isEditing = computed(() => editingRouteId.value !== null)
const editingRoute = computed(() => verifiedRaw.value.find((r) => r.id === editingRouteId.value) || null)
const schoolHasCoords = computed(() => props.school.latitude != null && props.school.longitude != null)

const pickerCenter = computed(() => {
  if (picking.value?.kind === 'start' && form.start.lat != null && form.start.lng != null) {
    return { lat: Number(form.start.lat), lng: Number(form.start.lng) }
  }
  if (picking.value?.kind === 'leg') {
    const leg = form.legs[picking.value.index]
    if (leg?.to_lat != null && leg?.to_lng != null) {
      return { lat: Number(leg.to_lat), lng: Number(leg.to_lng) }
    }
  }
  if (schoolHasCoords.value) return { lat: Number(props.school.latitude), lng: Number(props.school.longitude) }
  return undefined
})

const pickerInitialPin = computed(() => {
  if (picking.value?.kind === 'start' && form.start.lat != null && form.start.lng != null) {
    return { lat: Number(form.start.lat), lng: Number(form.start.lng) }
  }
  if (picking.value?.kind === 'leg') {
    const leg = form.legs[picking.value.index]
    if (leg?.to_lat != null && leg?.to_lng != null) {
      return { lat: Number(leg.to_lat), lng: Number(leg.to_lng) }
    }
  }
  return null
})

const pickerTitle = computed(() => {
  if (picking.value?.kind === 'start') {
    const name = String(form.start.name ?? '').trim()
    return name ? `Start location: ${name}` : 'Pin where the trip starts'
  }
  if (picking.value?.kind === 'leg') {
    const idx = picking.value.index
    const name = String(form.legs[idx]?.to_name ?? '').trim()
    return name ? `Step ${idx + 1} destination: ${name}` : `Pin where step ${idx + 1} ends`
  }
  return ''
})

function resetForm() {
  Object.assign(form, blankForm())
  editingRouteId.value = null
  picking.value = null
  formError.value = ''
}

function closeForm() {
  resetForm()
  isOpen.value = false
}

function toggleCreateForm() {
  if (props.disabled || isSaving.value || isDeleting.value) return
  if (isOpen.value) {
    closeForm()
    return
  }
  resetForm()
  manageError.value = ''
  isOpen.value = true
}

function matchesSchoolStop(leg) {
  if (!schoolHasCoords.value || leg.to_lat == null || leg.to_lng == null) return false
  const sameCoords =
    Math.abs(Number(leg.to_lat) - Number(props.school.latitude)) < 1e-5 &&
    Math.abs(Number(leg.to_lng) - Number(props.school.longitude)) < 1e-5
  const sameName =
    String(leg.to_name ?? '').trim().toLowerCase() === String(props.school.name ?? '').trim().toLowerCase()
  return sameCoords && sameName
}

async function startEdit(route) {
  if (props.disabled || isSaving.value || isDeleting.value) return
  manageError.value = ''
  formError.value = ''
  picking.value = null

  const routeLegs = Array.isArray(route.legs) ? route.legs : []
  const firstLeg = routeLegs[0]

  form.title = route.title ?? ''
  form.notes = route.notes ?? ''
  form.total_fare = route.total_fare ?? ''
  form.total_minutes = route.total_minutes != null ? String(route.total_minutes) : ''
  form.start = firstLeg
    ? {
        name: firstLeg.from_name ?? '',
        lat: firstLeg.from_lat != null ? Number(firstLeg.from_lat) : null,
        lng: firstLeg.from_lng != null ? Number(firstLeg.from_lng) : null,
      }
    : { name: '', lat: null, lng: null }
  form.legs = routeLegs.length
    ? routeLegs.map((leg) => ({
        mode: leg.mode || 'jeepney',
        to_name: leg.to_name ?? '',
        to_lat: leg.to_lat != null ? Number(leg.to_lat) : null,
        to_lng: leg.to_lng != null ? Number(leg.to_lng) : null,
        endsAtSchool: matchesSchoolStop(leg),
        minutes: leg.minutes != null ? String(leg.minutes) : '',
        fare: leg.fare ?? '',
        line: leg.line ?? '',
      }))
    : [blankLeg()]

  editingRouteId.value = route.id
  isOpen.value = true

  await nextTick()
  formEl.value?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
}

watch(
  () => [props.school?.id, props.autoLoad],
  ([schoolId, shouldAutoLoad]) => {
    closeForm()
    routeToDelete.value = null
    isDeleting.value = false
    deleteError.value = ''
    manageError.value = ''
    if (shouldAutoLoad && schoolId) {
      loadVerified(schoolId)
    }
  },
  { immediate: true },
)

watch(
  () => props.disabled,
  (isDisabled) => {
    if (isDisabled) {
      closeForm()
      routeToDelete.value = null
      deleteError.value = ''
    }
  },
)

function addLeg() {
  if (form.legs.length >= MAX_LEGS) return
  form.legs.push(blankLeg())
}

function removeLeg(index) {
  if (form.legs.length === 1) return
  form.legs.splice(index, 1)
  if (picking.value?.kind === 'leg') {
    if (picking.value.index === index) picking.value = null
    else if (picking.value.index > index) picking.value = { kind: 'leg', index: picking.value.index - 1 }
  }
}

function toggleEndsAtSchool(leg, index) {
  if (leg.endsAtSchool && schoolHasCoords.value) {
    leg.to_name = props.school.name
    leg.to_lat = Number(props.school.latitude)
    leg.to_lng = Number(props.school.longitude)
    if (picking.value?.kind === 'leg' && picking.value.index === index) {
      picking.value = null
    }
  }
}

function openPicker(target) {
  picking.value = picking.value && JSON.stringify(picking.value) === JSON.stringify(target) ? null : target
}

function handlePicked(point) {
  const target = picking.value
  if (target?.kind === 'start') {
    form.start.lat = point.lat
    form.start.lng = point.lng
  } else if (target?.kind === 'leg') {
    const leg = form.legs[target.index]
    leg.to_lat = point.lat
    leg.to_lng = point.lng
  }
  picking.value = null
}

function coordsText(lat, lng) {
  return lat == null ? 'Not set' : `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`
}

function parseOptionalMinutes(raw, label) {
  const str = String(raw ?? '').trim()
  if (!str) return null
  const num = Number(str)
  if (!Number.isInteger(num) || num < 1 || num > 1440) {
    throw new Error(`${label} must be a whole number between 1 and 1440 minutes.`)
  }
  return num
}

function buildPayload() {
  const title = String(form.title ?? '').trim()
  if (!title) throw new Error('Give the route a title.')

  const startName = String(form.start.name ?? '').trim()
  if (!startName || form.start.lat == null || form.start.lng == null) {
    throw new Error('Set the starting terminal name and pin its location on the map.')
  }

  let from = { name: startName, lat: Number(form.start.lat), lng: Number(form.start.lng) }
  const legs = form.legs.map((leg, i) => {
    const toName = String(leg.to_name ?? '').trim()
    if (!toName || leg.to_lat == null || leg.to_lng == null) {
      throw new Error(`Set the name and map location where step ${i + 1} ends.`)
    }
    const payload = {
      mode: leg.mode,
      from_name: from.name,
      from_lat: from.lat,
      from_lng: from.lng,
      to_name: toName,
      to_lat: Number(leg.to_lat),
      to_lng: Number(leg.to_lng),
      minutes: parseOptionalMinutes(leg.minutes, `Step ${i + 1} travel time`),
      fare: String(leg.fare ?? '').trim() || null,
      line: leg.mode === 'train' ? String(leg.line ?? '').trim() || null : null,
    }
    from = { name: payload.to_name, lat: payload.to_lat, lng: payload.to_lng }
    return payload
  })

  return {
    title,
    notes: String(form.notes ?? '').trim() || null,
    total_fare: String(form.total_fare ?? '').trim() || null,
    total_minutes: parseOptionalMinutes(form.total_minutes, 'Total travel time'),
    legs,
  }
}

async function submit() {
  if (props.disabled || isSaving.value || isDeleting.value) return
  formError.value = ''
  manageError.value = ''
  let payload
  try {
    payload = buildPayload()
  } catch (error) {
    formError.value = error.message
    return
  }
  isSaving.value = true
  const wasEditing = isEditing.value
  const ok = wasEditing
    ? await updateRoute(props.school.id, editingRouteId.value, payload)
    : await createRoute(props.school.id, payload)
  isSaving.value = false
  if (ok) {
    closeForm()
    showToast(
      wasEditing ? 'Verified route updated.' : 'Verified route saved.',
      wasEditing ? 'Route Updated' : 'Route Added',
    )
  }
}

function promptDelete(route) {
  if (props.disabled || isSaving.value || isDeleting.value) return
  deleteError.value = ''
  manageError.value = ''
  routeToDelete.value = route
}

function closeDeleteModal() {
  if (isDeleting.value) return
  routeToDelete.value = null
  deleteError.value = ''
}

async function confirmDelete() {
  const target = routeToDelete.value
  if (props.disabled || !target || isDeleting.value) return
  deleteError.value = ''
  isDeleting.value = true
  const ok = await removeRoute(props.school.id, target.id)
  isDeleting.value = false
  if (ok) {
    routeToDelete.value = null
    if (editingRouteId.value === target.id) {
      closeForm()
    }
    showToast('Verified route removed.', 'Route Deleted')
  } else {
    deleteError.value = manageError.value || 'Could not delete the route. Please try again.'
    manageError.value = ''
  }
}
</script>

<template>
  <section class="route-manager">
    <div class="manager-head">
      <div>
        <h2>Manage verified routes</h2>
        <p>Add the real jeepney, tricycle, bus and train routes to this school. Students see them first.</p>
      </div>
      <button
        type="button"
        class="mgr-btn"
        :disabled="disabled || isSaving || isDeleting"
        @click="toggleCreateForm"
      >
        {{ isOpen ? 'Close form' : 'Add a route' }}
      </button>
    </div>

    <p v-if="manageError" class="mgr-error" role="alert">{{ manageError }}</p>

    <p v-if="isLoadingVerified && !verifiedRaw.length" class="mgr-empty">Loading verified routes…</p>
    <ul v-else-if="verifiedRaw.length" class="mgr-list">
      <li
        v-for="route in verifiedRaw"
        :key="route.id"
        :class="{ editing: editingRouteId === route.id }"
      >
        <span class="mgr-item-info">
          <strong>{{ route.title }}</strong>
          <small>
            {{ route.legs.length }} step{{ route.legs.length === 1 ? '' : 's' }}
            <template v-if="route.total_fare"> · {{ route.total_fare }}</template>
          </small>
        </span>
        <div class="mgr-item-actions">
          <button
            type="button"
            class="mgr-link"
            :disabled="disabled || isSaving || isDeleting"
            @click="editingRouteId === route.id ? closeForm() : startEdit(route)"
          >
            {{ editingRouteId === route.id ? 'Cancel' : 'Edit' }}
          </button>
          <button
            type="button"
            class="mgr-link danger"
            :disabled="disabled || isSaving || isDeleting"
            @click="promptDelete(route)"
          >
            Delete
          </button>
        </div>
      </li>
    </ul>
    <p v-else class="mgr-empty">No verified routes yet for this school.</p>

    <div v-if="isOpen && !disabled" ref="formEl" class="mgr-form">
      <div class="mgr-form-head">
        <h3>{{ isEditing ? 'Edit verified route' : 'Add a verified route' }}</h3>
        <span v-if="isEditing && editingRoute" class="mgr-editing-badge">
          Editing: {{ editingRoute.title }}
        </span>
      </div>
      <div class="mgr-grid">
        <label class="mgr-field">
          <span class="mgr-field-label">Route title</span>
          <input v-model="form.title" type="text" maxlength="150" placeholder="Example: Biñan Crossing to campus" />
        </label>
        <label class="mgr-field">
          <span class="mgr-field-label">Total fare <span class="mgr-optional">(optional)</span></span>
          <input v-model="form.total_fare" type="text" maxlength="60" placeholder="Example: ₱25 total" />
        </label>
        <label class="mgr-field">
          <span class="mgr-field-label">Total travel time in minutes <span class="mgr-optional">(optional)</span></span>
          <input v-model="form.total_minutes" type="number" min="1" max="1440" placeholder="Example: 35" />
        </label>
      </div>
      <label class="mgr-field">
        <span class="mgr-field-label">Notes <span class="mgr-optional">(optional)</span></span>
        <textarea v-model="form.notes" rows="2" maxlength="1000" placeholder="Landmarks, peak hours, where to get off"></textarea>
      </label>

      <fieldset class="mgr-step">
        <legend>Where the trip starts</legend>
        <div class="mgr-row">
          <input v-model="form.start.name" type="text" maxlength="150" placeholder="Terminal or stop name" />
          <span class="mgr-coords">{{ coordsText(form.start.lat, form.start.lng) }}</span>
          <button type="button" class="mgr-btn ghost" @click="openPicker({ kind: 'start' })">Pin on map</button>
        </div>
      </fieldset>

      <fieldset v-for="(leg, i) in form.legs" :key="i" class="mgr-step">
        <legend>Step {{ i + 1 }}</legend>
        <div class="mgr-row">
          <select v-model="leg.mode" aria-label="Transport type">
            <option v-for="m in MODES" :key="m.value" :value="m.value">{{ m.label }}</option>
            <option v-if="leg.mode && !MODES.some((m) => m.value === leg.mode)" :value="leg.mode">
              {{ leg.mode === 'other' ? 'Other' : leg.mode }}
            </option>
          </select>
          <input
            v-model="leg.to_name"
            type="text"
            maxlength="150"
            placeholder="Where this step ends (terminal, stop or school)"
            :disabled="leg.endsAtSchool"
          />
          <span class="mgr-coords">{{ coordsText(leg.to_lat, leg.to_lng) }}</span>
          <button
            type="button"
            class="mgr-btn ghost"
            :disabled="leg.endsAtSchool"
            @click="openPicker({ kind: 'leg', index: i })"
          >
            Pin on map
          </button>
        </div>
        <div class="mgr-row small">
          <label class="check">
            <input
              v-model="leg.endsAtSchool"
              type="checkbox"
              :disabled="!schoolHasCoords"
              @change="toggleEndsAtSchool(leg, i)"
            />
            Ends at the school
          </label>
          <input v-model="leg.minutes" type="number" min="1" max="1440" placeholder="Minutes" aria-label="Minutes" />
          <input v-model="leg.fare" type="text" maxlength="40" placeholder="Fare, e.g. ₱13" aria-label="Fare" />
          <input
            v-if="leg.mode === 'train'"
            v-model="leg.line"
            type="text"
            maxlength="30"
            placeholder="Line, e.g. LRT-1"
            aria-label="Train line"
          />
          <button v-if="form.legs.length > 1" type="button" class="mgr-link danger" @click="removeLeg(i)">
            Remove step
          </button>
        </div>
      </fieldset>

      <MapPicker
        v-if="picking"
        :key="JSON.stringify(picking)"
        :center="pickerCenter"
        :initial-pin="pickerInitialPin"
        :title="pickerTitle"
        @pick="handlePicked"
        @close="picking = null"
      />

      <p v-if="formError" class="mgr-error" role="alert">{{ formError }}</p>

      <div class="mgr-actions">
        <button type="button" class="mgr-btn ghost" :disabled="form.legs.length >= MAX_LEGS || isSaving || isDeleting" @click="addLeg">
          Add another step
        </button>
        <div class="mgr-action-buttons">
          <button type="button" class="mgr-btn ghost" :disabled="isSaving || isDeleting" @click="closeForm">
            Cancel
          </button>
          <button type="button" class="mgr-btn" :disabled="isSaving || isDeleting || disabled" @click="submit">
            {{ isSaving ? (isEditing ? 'Updating…' : 'Saving…') : isEditing ? 'Save changes' : 'Save route' }}
          </button>
        </div>
      </div>
    </div>

    <RouteDeleteModal
      :route="routeToDelete"
      :is-deleting="isDeleting"
      :error="deleteError"
      @close="closeDeleteModal"
      @confirm="confirmDelete"
    />
  </section>
</template>

<style scoped>
.route-manager {
  margin-top: 28px;
  padding: 22px;
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 15px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.manager-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.manager-head h2 {
  margin: 0 0 4px;
  font-size: 18px;
  color: var(--blue-dark);
}

.manager-head p {
  margin: 0;
  font-size: 13px;
  color: var(--muted);
}

.mgr-btn {
  height: 40px;
  padding: 0 16px;
  border-radius: 8px;
  border: 1px solid var(--blue);
  background: var(--blue);
  color: #fff;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.mgr-btn.ghost {
  background: var(--input-bg);
  color: var(--text);
  border-color: var(--border);
}

.mgr-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.mgr-link {
  border: none;
  background: none;
  padding: 0;
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  color: var(--blue);
  text-decoration: underline;
  cursor: pointer;
}

.mgr-link.danger {
  color: #b42318;
}

.mgr-link:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.mgr-error {
  margin: 0;
  color: #b42318;
  font-size: 13px;
}

.mgr-empty {
  margin: 0;
  font-size: 13px;
  color: var(--muted);
}

.mgr-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.mgr-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 14px;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease;
}

.mgr-list li.editing {
  border-color: var(--blue);
  background: var(--surface-hover);
}

.mgr-item-info {
  min-width: 0;
}

.mgr-item-actions {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-shrink: 0;
}

.mgr-list small {
  display: block;
  color: var(--muted);
  font-size: 12px;
}

.mgr-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--border);
}

.mgr-form-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.mgr-form-head h3 {
  margin: 0;
  font-size: 15px;
  color: var(--blue-dark);
}

.mgr-editing-badge {
  font-size: 12px;
  font-weight: 600;
  color: var(--blue);
  background: var(--pale);
  border: 1px solid var(--border);
  border-radius: 999px;
  padding: 3px 10px;
}

.mgr-form label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  font-size: 13px;
  font-weight: 700;
  color: var(--blue-dark);
}

.mgr-field-label {
  display: flex;
  align-items: baseline;
  gap: 5px;
  flex-wrap: wrap;
  line-height: 1.3;
  color: var(--blue-dark);
  font-weight: 700;
}

.mgr-optional {
  color: var(--muted);
  font-weight: 400;
}

.mgr-form input,
.mgr-form select,
.mgr-form textarea {
  width: 100%;
  box-sizing: border-box;
  height: 42px;
  padding: 0 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font: inherit;
  font-size: 14px;
  font-weight: 400;
  background: var(--input-bg);
  color: var(--text);
}

.mgr-form textarea {
  height: auto;
  padding: 10px 12px;
  resize: vertical;
}

.mgr-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  align-items: end;
}

.mgr-step {
  margin: 0;
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: 10px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.mgr-step legend {
  padding: 0 6px;
  font-size: 12px;
  font-weight: 700;
  color: var(--blue-dark);
}

.mgr-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.mgr-row input[type='text'] {
  width: auto;
  flex: 1 1 200px;
}

.mgr-row select {
  width: auto;
  min-width: 130px;
  flex: 0 0 auto;
}

.mgr-row.small input {
  width: auto;
  flex: 0 1 140px;
}

.mgr-coords {
  font-size: 12px;
  color: var(--muted);
  white-space: nowrap;
}

.mgr-form label.check {
  flex-direction: row;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  white-space: nowrap;
}

.mgr-form label.check input {
  width: 18px;
  height: 18px;
  padding: 0;
}

.mgr-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.mgr-action-buttons {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

@media (max-width: 800px) {
  .mgr-grid {
    grid-template-columns: 1fr;
  }
}
</style>

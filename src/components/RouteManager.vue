<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useRouting } from '../composables/useRouting'
import { useToast } from '../composables/useToast'
import MapPicker from './MapPicker.vue'

const props = defineProps({
  school: { type: Object, required: true },
  disabled: { type: Boolean, default: false },
  autoLoad: { type: Boolean, default: false },
})

const { verifiedRaw, isLoadingVerified, manageError, loadVerified, createRoute, removeRoute } = useRouting()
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
const isSaving = ref(false)
const formError = ref('')
const picking = ref(null)
const form = reactive(blankForm())

const schoolHasCoords = computed(() => props.school.latitude != null && props.school.longitude != null)

const pickerCenter = computed(() => {
  if (picking.value?.kind === 'start' && form.start.lat != null) return { lat: form.start.lat, lng: form.start.lng }
  if (picking.value?.kind === 'leg') {
    const leg = form.legs[picking.value.index]
    if (leg?.to_lat != null) return { lat: leg.to_lat, lng: leg.to_lng }
  }
  if (schoolHasCoords.value) return { lat: props.school.latitude, lng: props.school.longitude }
  return undefined
})

function resetForm() {
  Object.assign(form, blankForm())
  picking.value = null
  formError.value = ''
}

watch(
  () => [props.school?.id, props.autoLoad],
  ([schoolId, shouldAutoLoad]) => {
    resetForm()
    isOpen.value = false
    manageError.value = ''
    if (shouldAutoLoad && schoolId) {
      loadVerified(schoolId)
    }
  },
  { immediate: true },
)

function addLeg() {
  if (form.legs.length >= MAX_LEGS) return
  form.legs.push(blankLeg())
}

function removeLeg(index) {
  if (form.legs.length === 1) return
  form.legs.splice(index, 1)
}

function toggleEndsAtSchool(leg) {
  if (leg.endsAtSchool && schoolHasCoords.value) {
    leg.to_name = props.school.name
    leg.to_lat = props.school.latitude
    leg.to_lng = props.school.longitude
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

function buildPayload() {
  if (!form.title.trim()) throw new Error('Give the route a title.')
  if (!form.start.name.trim() || form.start.lat == null) {
    throw new Error('Set the starting terminal name and pin its location on the map.')
  }
  let from = { name: form.start.name.trim(), lat: form.start.lat, lng: form.start.lng }
  const legs = form.legs.map((leg, i) => {
    if (!leg.to_name.trim() || leg.to_lat == null) {
      throw new Error(`Set the name and map location where step ${i + 1} ends.`)
    }
    const payload = {
      mode: leg.mode,
      from_name: from.name,
      from_lat: from.lat,
      from_lng: from.lng,
      to_name: leg.to_name.trim(),
      to_lat: leg.to_lat,
      to_lng: leg.to_lng,
      minutes: leg.minutes ? Number(leg.minutes) : null,
      fare: leg.fare.trim() || null,
      line: leg.mode === 'train' ? leg.line.trim() || null : null,
    }
    from = { name: payload.to_name, lat: payload.to_lat, lng: payload.to_lng }
    return payload
  })
  return {
    title: form.title.trim(),
    notes: form.notes.trim() || null,
    total_fare: form.total_fare.trim() || null,
    total_minutes: form.total_minutes ? Number(form.total_minutes) : null,
    legs,
  }
}

async function submit() {
  if (props.disabled) return
  formError.value = ''
  let payload
  try {
    payload = buildPayload()
  } catch (error) {
    formError.value = error.message
    return
  }
  isSaving.value = true
  const ok = await createRoute(props.school.id, payload)
  isSaving.value = false
  if (ok) {
    resetForm()
    isOpen.value = false
    showToast('Verified route saved.', 'Route Added')
  }
}

async function remove(route) {
  if (props.disabled) return
  if (!window.confirm(`Delete the route "${route.title}"?`)) return
  const ok = await removeRoute(props.school.id, route.id)
  if (ok) {
    showToast('Verified route removed.', 'Route Deleted')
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
        :disabled="disabled"
        @click="isOpen = !isOpen"
      >
        {{ isOpen ? 'Close form' : 'Add a route' }}
      </button>
    </div>

    <p v-if="manageError" class="mgr-error" role="alert">{{ manageError }}</p>

    <p v-if="isLoadingVerified && !verifiedRaw.length" class="mgr-empty">Loading verified routes…</p>
    <ul v-else-if="verifiedRaw.length" class="mgr-list">
      <li v-for="route in verifiedRaw" :key="route.id">
        <span>
          <strong>{{ route.title }}</strong>
          <small>
            {{ route.legs.length }} step{{ route.legs.length === 1 ? '' : 's' }}
            <template v-if="route.total_fare"> · {{ route.total_fare }}</template>
          </small>
        </span>
        <button
          type="button"
          class="mgr-link danger"
          :disabled="disabled"
          @click="remove(route)"
        >
          Delete
        </button>
      </li>
    </ul>
    <p v-else class="mgr-empty">No verified routes yet for this school.</p>

    <div v-if="isOpen && !disabled" class="mgr-form">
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
              @change="toggleEndsAtSchool(leg)"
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
        @pick="handlePicked"
        @close="picking = null"
      />

      <p v-if="formError" class="mgr-error" role="alert">{{ formError }}</p>

      <div class="mgr-actions">
        <button type="button" class="mgr-btn ghost" :disabled="form.legs.length >= MAX_LEGS" @click="addLeg">
          Add another step
        </button>
        <button type="button" class="mgr-btn" :disabled="isSaving || disabled" @click="submit">
          {{ isSaving ? 'Saving…' : 'Save route' }}
        </button>
      </div>
    </div>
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
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  text-decoration: underline;
  cursor: pointer;
}

.mgr-link.danger {
  color: #b42318;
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
  padding-top: 6px;
  border-top: 1px solid var(--border);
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
  gap: 12px;
  flex-wrap: wrap;
}

@media (max-width: 800px) {
  .mgr-grid {
    grid-template-columns: 1fr;
  }
}
</style>

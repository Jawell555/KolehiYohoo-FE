<script setup>
defineProps({
  school: {
    type: Object,
    required: true,
  },
  isSaved: {
    type: Boolean,
    default: false,
  },
  tag: {
    type: String,
    default: 'University',
  },
  isSavedView: {
    type: Boolean,
    default: false,
  },
  distanceKm: {
    type: Number,
    default: null,
  },
})

function formatDistance(km) {
  return km < 1 ? `${Math.round(km * 1000)} m away` : `${km.toFixed(1)} km away`
}

defineEmits(['view', 'toggle-save'])
</script>

<template>
  <div class="school-card">
    <div class="school-cover">{{ school.abbreviation }}</div>
    <div class="school-body">
      <span class="school-tag">{{ tag }}</span>
      <span v-if="distanceKm != null" class="school-distance">📍 {{ formatDistance(distanceKm) }}</span>
      <h3>{{ school.name }}</h3>
      <p>{{ school.address || 'Address not yet available' }}</p>
      <p>
        <template v-if="school.institution_type">{{ school.institution_type }} · </template>
        {{ school.courses_count ?? school.courses?.length ?? 0 }} program{{ (school.courses_count ?? school.courses?.length ?? 0) === 1 ? '' : 's' }} offered
      </p>
      <div class="card-actions">
        <button type="button" class="view-btn" @click="$emit('view', school)">View School</button>
        <button
          type="button"
          class="save-btn"
          :class="{ saved: isSaved }"
          @click="$emit('toggle-save', school.id)"
        >
          <template v-if="isSavedView">Remove</template>
          <template v-else>{{ isSaved ? 'Saved' : 'Save School' }}</template>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.school-distance {
  align-self: flex-start;
  margin: 2px 0 4px;
  padding: 3px 9px;
  border-radius: 999px;
  background: var(--pale);
  color: var(--blue-dark);
  font-size: 12px;
  font-weight: 700;
}
.school-tag {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>

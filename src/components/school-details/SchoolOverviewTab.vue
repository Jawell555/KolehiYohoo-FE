<script setup>
import { useSchools } from '../../composables/useSchools'
import { safeExternalUrl } from '../../utils/links'

defineProps({
  school: {
    type: Object,
    required: true,
  },
  coursesCount: {
    type: Number,
    default: 0,
  },
  categoriesCount: {
    type: Number,
    default: 0,
  },
})

const emit = defineEmits(['view-programs', 'view-routes'])

const { isSchoolSaved, toggleSave } = useSchools()
</script>

<template>
  <div class="profile-body">
    <div class="profile-columns">
      <div>
        <h2>School Information</h2>
        <div v-if="school.institution_type" class="detail-item">
          <strong>Institution Type</strong>
          <p>{{ school.institution_type }}</p>
        </div>
        <div class="detail-item">
          <strong>Address</strong>
          <p>{{ school.address || 'Not yet available' }}</p>
        </div>
        <div v-if="safeExternalUrl(school.website)" class="detail-item">
          <strong>Official Website</strong>
          <p>
            <a
              class="official-link"
              :href="safeExternalUrl(school.website)"
              target="_blank"
              rel="noopener noreferrer"
            >
              Visit official website
            </a>
          </p>
        </div>
      </div>
      <div>
        <h2>Programs Offered</h2>
        <div class="detail-item">
          <strong>Undergraduate &amp; Other Programs</strong>
          <p>
            {{ coursesCount }} program{{ coursesCount === 1 ? '' : 's' }} across
            {{ categoriesCount }} categor{{ categoriesCount === 1 ? 'y' : 'ies' }}.
            <a href="#" class="official-link" @click.prevent="emit('view-programs')">
              Browse programs →
            </a>
          </p>
        </div>
        <div v-if="school.graduate_programs" class="detail-item">
          <strong>Graduate / Professional Programs</strong>
          <p>{{ school.graduate_programs }}</p>
        </div>
      </div>
    </div>
    <br />
    <div class="detail-actions">
      <button type="button" class="primary-btn" @click="toggleSave(school.id)">
        {{ isSchoolSaved(school.id) ? 'Remove from Saved' : 'Save School' }}
      </button>
      <button type="button" class="primary-btn secondary-btn" @click="emit('view-routes')">
        View Possible Routes
      </button>
    </div>
  </div>
</template>

<style scoped>
.detail-actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

@media (max-width: 900px) {
  .profile-columns {
    grid-template-columns: 1fr;
    gap: 24px;
  }
}

@media (max-width: 600px) {
  .profile-body {
    padding: 24px 20px 36px;
  }
}
</style>

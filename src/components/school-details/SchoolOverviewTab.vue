<script setup>
import { computed } from 'vue'
import { useSchools } from '../../composables/useSchools'
import { safeExternalUrl } from '../../utils/links'

const props = defineProps({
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

const requirementsList = computed(() =>
  Array.isArray(props.school?.requirements) ? props.school.requirements : [],
)
</script>

<template>
  <div class="profile-body">
    <div class="overview-two-cols">
      <!-- Left Column: University Information + Programs Offered + Actions -->
      <div class="overview-left-col">
        <div class="overview-section">
          <h2>University Information</h2>
          <div v-if="school.institution_type" class="detail-item">
            <strong>Institution Type</strong>
            <p>{{ school.institution_type }}</p>
          </div>
          <div class="detail-item">
            <strong>Address</strong>
            <p>{{ school.address || 'Not yet available' }}</p>
          </div>
        </div>

        <hr class="section-divider" />

        <div class="overview-section">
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
            <p class="pre-wrap-text">{{ school.graduate_programs }}</p>
          </div>
        </div>
      </div>

      <!-- Right Column: Admission Requirements (Vertical Bulleted List) + Actions -->
      <div class="overview-right-col">
        <h2>Admission Requirements</h2>
        <ul v-if="requirementsList.length" class="requirements-bullet-list">
          <li v-for="req in requirementsList" :key="req.id">
            {{ req.name }}
          </li>
        </ul>
        <p v-else class="muted-text">No admission requirements listed yet.</p>

        <p class="req-more-info">
          For more information, please visit the
          <a
            v-if="safeExternalUrl(school.website)"
            class="official-link"
            :href="safeExternalUrl(school.website)"
            target="_blank"
            rel="noopener noreferrer"
          >
            official website</a><template v-else>university's official website</template>.
        </p>

        <div class="detail-actions">
          <button type="button" class="primary-btn" @click="toggleSave(school.id)">
            {{ isSchoolSaved(school.id) ? 'Remove from Saved' : 'Save School' }}
          </button>
          <button type="button" class="primary-btn secondary-btn" @click="emit('view-routes')">
            View Possible Routes
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.overview-two-cols {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0;
  align-items: start;
}

.overview-left-col {
  padding-right: 48px;
}

.overview-right-col {
  padding-left: 48px;
  border-left: 1px solid var(--border);
}

.section-divider {
  border: 0;
  border-top: 1px solid var(--border);
  margin: 28px 0;
}

.overview-section .detail-item:last-child {
  margin-bottom: 0;
}

.pre-wrap-text {
  white-space: pre-line;
}

.muted-text {
  color: var(--muted);
}

.requirements-bullet-list {
  margin: 0;
  padding-left: 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  list-style-type: disc;
}

.requirements-bullet-list li {
  color: var(--text);
  font-size: 14.5px;
  line-height: 1.5;
}

.requirements-bullet-list li::marker {
  color: var(--blue);
}

.req-more-info {
  margin-top: 18px;
  font-size: 13.5px;
  color: var(--muted);
  line-height: 1.5;
}

.detail-actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 26px;
}

@media (max-width: 900px) {
  .overview-two-cols {
    grid-template-columns: 1fr;
    gap: 28px;
  }

  .overview-left-col {
    padding-right: 0;
  }

  .overview-right-col {
    padding-left: 0;
    padding-top: 24px;
    border-left: 0;
    border-top: 1px solid var(--border);
  }
}

@media (max-width: 600px) {
  .profile-body {
    padding: 24px 20px 36px;
  }
}
</style>

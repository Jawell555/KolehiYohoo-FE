<script>
const loadedCoverUrls = new Set()
</script>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'

const props = defineProps({
  school: {
    type: Object,
    required: true,
  },
  isSaved: {
    type: Boolean,
    default: false,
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

// Track if image failed or finished loading
const imgRef = ref(null)
const imageFailed = ref(false)
const imageLoaded = ref(false)

// Optimize Cloudinary URLs on the fly (auto-format, auto-quality, 2.5:1 ratio)
const optimizedCoverUrl = computed(() => {
  const url = props.school?.cover_image_url
  if (!url) return null
  if (url.includes('cloudinary.com') && url.includes('/upload/')) {
    // If the image was custom-cropped, scale the cropped area and optimize:
    if (url.includes('c_crop,g_custom')) {
      return url.replace('/upload/c_crop,g_custom/', '/upload/c_crop,g_custom/f_auto,q_auto,w_600,c_scale/')
    }
    // Fallback for uncropped legacy images:
    return url.replace('/upload/', '/upload/f_auto,q_auto,w_600,h_240,c_fill/')
  }
  return url
})

if (optimizedCoverUrl.value && loadedCoverUrls.has(optimizedCoverUrl.value)) {
  imageLoaded.value = true
}

function handleImageLoad() {
  if (optimizedCoverUrl.value) {
    loadedCoverUrls.add(optimizedCoverUrl.value)
  }
  imageLoaded.value = true
}

onMounted(() => {
  if (imgRef.value?.complete && imgRef.value?.naturalWidth > 0) {
    handleImageLoad()
  }
})

// Reset failure and loading states if the school cover changes
watch(
  optimizedCoverUrl,
  (url) => {
    imageFailed.value = false
    imageLoaded.value = Boolean(url && loadedCoverUrls.has(url))
  },
)
</script>

<template>
  <div
    class="school-card"
    role="button"
    tabindex="0"
    @click="$emit('view', school)"
    @keydown.enter.self="$emit('view', school)"
    @keydown.space.self.prevent="$emit('view', school)"
  >
    <div class="school-cover">
      <div v-if="optimizedCoverUrl && !imageLoaded && !imageFailed" class="school-cover-shimmer" />
      <img
        v-if="optimizedCoverUrl && !imageFailed"
        ref="imgRef"
        :src="optimizedCoverUrl"
        :alt="school.name + ' cover'"
        class="school-cover-img"
        :class="{ 'is-loaded': imageLoaded }"
        loading="lazy"
        decoding="async"
        @load="handleImageLoad"
        @error="imageFailed = true"
      />
      <span v-else class="school-cover-fallback">
        {{ school.abbreviation }}
      </span>
    </div>
    <div class="school-body">
      <span v-if="distanceKm != null" class="school-distance">📍 {{ formatDistance(distanceKm) }}</span>
      <h3>{{ school.name }}</h3>
      <p>{{ school.address || 'Address not yet available' }}</p>
      <p>
        <template v-if="school.institution_type">{{ school.institution_type }} · </template>
        {{ school.courses_count ?? school.courses?.length ?? 0 }} program{{ (school.courses_count ?? school.courses?.length ?? 0) === 1 ? '' : 's' }} offered
      </p>
      <div class="card-actions">
        <button type="button" class="view-btn" @click.stop="$emit('view', school)">View School</button>
        <button
          type="button"
          class="save-btn"
          :class="{ saved: isSaved }"
          @click.stop="$emit('toggle-save', school.id)"
        >
          <template v-if="isSavedView">Remove</template>
          <template v-else>{{ isSaved ? 'Saved' : 'Save School' }}</template>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.school-card {
  cursor: pointer;
}

.school-card:focus-visible {
  outline: 2px solid var(--border-focus);
  outline-offset: 2px;
}

.school-card:active {
  transform: scale(0.99);
}

.school-distance {
  align-self: flex-start;
  margin: 2px 0 8px;
  padding: 3px 9px;
  border-radius: 999px;
  background: var(--pale);
  color: var(--blue-dark);
  font-size: 12px;
  font-weight: 700;
}

.school-cover {
  position: relative;
  overflow: hidden;
}

.school-cover-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  opacity: 0;
  transition: opacity 0.3s ease-in, transform 0.4s ease;
}

.school-cover-img.is-loaded {
  opacity: 1;
}

.school-card:hover .school-cover-img.is-loaded {
  transform: scale(1.05);
}

.school-cover-fallback {
  user-select: none;
}

.school-cover-shimmer {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    90deg,
    rgba(255, 255, 255, 0) 0%,
    rgba(255, 255, 255, 0.18) 50%,
    rgba(255, 255, 255, 0) 100%
  );
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite;
}

@keyframes shimmer {
  0% {
    background-position: -200% 0;
  }
  100% {
    background-position: 200% 0;
  }
}
</style>

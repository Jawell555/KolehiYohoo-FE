<script setup>
import gercayoImg from '@/assets/team/image3.jpg'
import redondoImg from '@/assets/team/image4.jpg'
import sanLorenzoImg from '@/assets/team/image2.jpg'
import alforteImg from '@/assets/team/image5.jpg'
import deeImg from '@/assets/team/image6.jpg'

const teamMembers = [
  {
    firstName: 'Gericka Faye',
    surname: 'Alforte',
    image: alforteImg,
    imageStyle: {
      objectPosition: '50% 35%',
      transform: 'scale(1.06)',
      transformOrigin: '50% 45%',
    },
  },
  {
    firstName: 'Rafael Antonio',
    surname: 'Dee',
    image: redondoImg,
    imageStyle: {
      objectPosition: '50% 18%',
      transform: 'scale(1)',
      transformOrigin: '50% 25%',
    },
  },
  {
    firstName: 'Lorenzo Raphael',
    surname: 'Gercayo',
    image: gercayoImg,
    imageStyle: {
      objectPosition: '50% 14%',
      transform: 'scale(1.02)',
      transformOrigin: '50% 25%',
    },
  },
  {
    firstName: 'Kurt Paolo',
    surname: 'Redondo',
    image: deeImg,
    imageStyle: {
      objectPosition: '50% 10%',
      transform: 'scale(1.48)',
      transformOrigin: '50% 10%',
    },
  },
  {
    firstName: 'John Ruell',
    surname: 'San Lorenzo',
    image: sanLorenzoImg,
    imageStyle: {
      objectPosition: '50% 12%',
      transform: 'scale(1.45)',
      transformOrigin: '50% 14%',
    },
  },
]

const platformHighlights = [
  {
    title: 'Degree-Driven School Search',
    description:
      'Start with the degree program or major you want to pursue and immediately find accredited colleges and universities that offer it.',
  },
  {
    title: 'Commuter Route Visualizer',
    description:
      'Preview step-by-step transit and driving routes to campus so you can factor in daily travel time and accessibility before applying.',
  },
  {
    title: 'Saved Shortlist & Reviews',
    description:
      'Bookmark your top university choices to compare them easily and read community feedback from fellow students.',
  },
]
</script>

<template>
  <section id="aboutSection" class="section about-section">
    <!-- Meet the Team -->
    <div class="about-block">
      <div class="block-header">
        <span class="block-eyebrow">OUR TEAM</span>
        <h2>Meet the builders behind KolehiYohoo!</h2>
        <p>
          Five students from PUP Biñan Campus collaborating to help incoming college students
          decide with clarity.
        </p>
      </div>

      <div class="team-grid">
        <article
          v-for="member in teamMembers"
          :key="`${member.firstName} ${member.surname}`"
          class="team-card"
        >
          <div class="team-photo-wrap">
            <img
              :src="member.image"
              :alt="`${member.firstName} ${member.surname}`"
              class="team-photo"
              :style="member.imageStyle"
              loading="lazy"
            />
          </div>
          <div class="team-info">
            <h3>
              <span class="team-first-name">{{ member.firstName }}</span>
              <span class="team-surname">{{ member.surname }}</span>
            </h3>
          </div>
        </article>
      </div>
    </div>

    <!-- About KolehiYohoo! (Plain Text) -->
    <div class="about-hero-plain">
      <div class="block-header">
        <span class="block-eyebrow">ABOUT KOLEHIYOHOO!</span>
        <h2>Built by students who walked the same crossroads.</h2>
      </div>
      <p class="about-lead">
        We are aspiring college students from <strong>PUP Biñan Campus</strong> who experienced
        firsthand how overwhelming it can be to figure out where to study next—juggling scattered
        course lists, unclear admission requirements, and unfamiliar campus commute routes.
      </p>
      <p class="about-sublead">
        We created <strong>KolehiYohoo!</strong> to give incoming college students a single,
        reliable place to discover universities by degree, compare campus details, and plan how to
        get there with confidence.
      </p>
    </div>

    <!-- What the Website Is For (Plain Text) -->
    <div class="about-block">
      <div class="block-header">
        <span class="block-eyebrow">WHAT KOLEHIYOHOO! IS FOR</span>
        <h2>Everything you need to choose your campus</h2>
        <p>
          Whether you are choosing your first degree or comparing backup schools, KolehiYohoo!
          organizes the practical details that matter most to Filipino students.
        </p>
      </div>

      <div class="highlights-plain-grid">
        <div
          v-for="item in platformHighlights"
          :key="item.title"
          class="highlight-plain-item"
        >
          <h3>{{ item.title }}</h3>
          <p>{{ item.description }}</p>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.about-section {
  display: flex;
  flex-direction: column;
  gap: 64px;
  padding-bottom: 56px;
}

/* Plain Text Hero */
.about-hero-plain {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 14px;
  width: 100%;
}

.block-eyebrow {
  display: inline-block;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--blue);
}

.about-lead,
.about-sublead {
  margin: 0;
  width: 100%;
  text-align: left;
  font-size: 16px;
  line-height: 1.65;
  color: var(--text);
}

/* Blocks */
.about-block {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.block-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 6px;
}

.block-header h2 {
  margin: 0;
  font-family: 'Playfair Display', serif;
  font-size: 32px;
  font-weight: 700;
  line-height: 1.2;
  color: var(--blue-dark);
}

.block-header p {
  margin: 0;
  font-size: 15px;
  color: var(--muted);
  line-height: 1.6;
}

/* Plain Text Highlights */
.highlights-plain-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 24px;
  padding-top: 4px;
}

.highlight-plain-item {
  border-left: 3px solid var(--blue);
  padding-left: 16px;
}

.highlight-plain-item h3 {
  margin: 0 0 6px;
  font-size: 17px;
  font-weight: 700;
  color: var(--navy);
}

.highlight-plain-item p {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--muted);
}

/* Team */
.team-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 16px;
}

.team-card {
  display: flex;
  flex-direction: column;
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 14px;
  overflow: hidden;
  box-shadow: var(--shadow);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.team-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 12px 24px rgba(18, 52, 91, 0.12);
}

.team-photo-wrap {
  aspect-ratio: 1 / 1;
  width: 100%;
  background: #ffffff;
  overflow: hidden;
}

.team-photo {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.team-info {
  padding: 14px 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
}

.team-info h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 800;
  line-height: 1.3;
  color: var(--navy);
}

.team-first-name,
.team-surname {
  display: block;
}

@media (max-width: 1100px) {
  .team-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 860px) {
  .highlights-plain-grid {
    grid-template-columns: 1fr;
    gap: 18px;
  }

  .team-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 480px) {
  .team-grid {
    grid-template-columns: 1fr;
  }
}
</style>

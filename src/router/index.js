import { createRouter, createWebHistory } from 'vue-router'
import { useAuth } from '@/composables/useAuth'

// Top-level views (code-split for fast initial page load)
import HomeSection from '@/components/HomeSection.vue'
const SchoolFinderSection = () => import('@/components/SchoolFinderSection.vue')
const SavedSchoolsSection = () => import('@/components/SavedSchoolsSection.vue')
const SchoolDetailsSection = () => import('@/components/SchoolDetailsSection.vue')
const SettingsSection = () => import('@/components/SettingsSection.vue')
const ApplicationStatusSection = () => import('@/components/ApplicationStatusSection.vue')
const AboutSection = () => import('@/components/AboutSection.vue')

// Admin views (lazy-loaded for role-specific code splitting PERF-04)
const AdminSection = () => import('@/components/AdminSection.vue')
const AdminDashboardTab = () => import('@/components/admin/AdminDashboardTab.vue')
const AdminSchoolsTab = () => import('@/components/admin/AdminSchoolsTab.vue')
const AdminStudentsTab = () => import('@/components/admin/AdminStudentsTab.vue')
const AdminInstitutionsTab = () => import('@/components/admin/AdminInstitutionsTab.vue')
const AdminAccountRequestsTab = () => import('@/components/admin/AdminAccountRequestsTab.vue')
const AdminUniversityRequestsTab = () => import('@/components/admin/AdminUniversityRequestsTab.vue')
const AdminCoursesTab = () => import('@/components/admin/AdminCoursesTab.vue')
const AdminRequirementTypesTab = () => import('@/components/admin/AdminRequirementTypesTab.vue')

// Institution views (lazy-loaded for role-specific code splitting PERF-04)
const UniversityDashboardSection = () => import('@/components/UniversityDashboardSection.vue')
const UniversityHomeView = () => import('@/components/university/UniversityHomeView.vue')
const UniversityManageView = () => import('@/components/university/UniversityManageView.vue')
const UniversityApplyView = () => import('@/components/university/UniversityApplyView.vue')
const UniversityDetailView = () => import('@/components/university/UniversityDetailView.vue')

const routes = [
  //Public & Student Routes
  { path: '/', name: 'home', component: HomeSection },
  { path: '/schools', name: 'schools', component: SchoolFinderSection },
  { path: '/schools/:id', name: 'school-details', component: SchoolDetailsSection },
  {
    path: '/saved',
    name: 'saved-schools',
    component: SavedSchoolsSection,
    meta: { requiresAuth: true },
  },
  { path: '/settings', name: 'settings', component: SettingsSection, meta: { requiresAuth: true } },
  { path: '/about', name: 'about', component: AboutSection },
  { path: '/application-status', name: 'application-status', component: ApplicationStatusSection },

  //Admin Nested Routse
  {
    path: '/admin',
    component: AdminSection,
    meta: { requiresRole: 'admin' },
    children: [
      { path: '', redirect: '/admin/dashboard' },
      { path: 'dashboard', name: 'admin-dashboard', component: AdminDashboardTab },
      { path: 'schools', name: 'admin-schools', component: AdminSchoolsTab },
      { path: 'students', name: 'admin-students', component: AdminStudentsTab },
      { path: 'institutions', name: 'admin-institutions', component: AdminInstitutionsTab },
      { path: 'requests', name: 'admin-requests', component: AdminAccountRequestsTab },
      {
        path: 'university-requests',
        name: 'admin-university-requests',
        component: AdminUniversityRequestsTab,
      },
      { path: 'courses', name: 'admin-courses', component: AdminCoursesTab },
      {
        path: 'requirement-types',
        name: 'admin-requirement-types',
        component: AdminRequirementTypesTab,
      },
    ],
  },

  //Institution Nested Routes
  {
    path: '/institution',
    component: UniversityDashboardSection,
    meta: { requiresRole: 'institution' },
    children: [
      { path: '', redirect: '/institution/home' },
      { path: 'home', name: 'institution-home', component: UniversityHomeView },
      { path: 'manage', name: 'institution-manage', component: UniversityManageView },
      { path: 'apply', name: 'institution-apply', component: UniversityApplyView },
      { path: 'details/:id', name: 'institution-details', component: UniversityDetailView },
    ],
  },

  //Fallback 404: redirect to home
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

export const router = createRouter({
  history: createWebHistory(), // URLS without #
  routes,
  scrollBehavior() {
    return { top: 0 } //Always scrolls to top when navigating.
  },
})

router.beforeEach(async (to) => {
  const { currentUser, isPendingInstitution, initializeSession } = useAuth()
  await initializeSession()
  const user = currentUser.value
  const role =
    user?.role ||
    (user?.role_id === 2 ? 'institution' : user?.role_id === 3 ? 'admin' : user ? 'student' : null)

  // 1. Pending Institutions can only view status or settings
  if (isPendingInstitution.value && to.name !== 'application-status' && to.name !== 'settings') {
    return { name: 'application-status' }
  }

  // Redirect logged-in admin/institution visiting '/' to their portals
  if (to.path === '/') {
    if (role === 'admin') return '/admin/dashboard'
    if (role === 'institution') return '/institution/home'
  }

  // 2. Disable institution & admin access to '/schools' & '/saved-schools'
  if (to.name === 'schools' || to.name === 'saved-schools') {
    if (role === 'admin' || role === 'institution') {
      return { name: 'home' }
    }
  }

  // 3. Protect admin routes (allow unauthenticated guests to see the login page; block logged-in non-admins)
  if (to.meta.requiresRole === 'admin') {
    if (user && role !== 'admin') {
      return { name: 'home' }
    }
  }

  // 4. Protect institution Routes
  if (to.meta.requiresRole === 'institution' && role !== 'institution') {
    return { name: 'home' }
  }

  // 5. Protect general authenticated routes (like settings or saved schools)
  if (to.meta.requiresAuth && !user) {
    return { name: 'home' }
  }
})

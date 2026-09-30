import { createRouter, createWebHistory } from 'vue-router'
import { useAuth } from '../composables/useAuth'
import { useToast } from '../composables/useToast'
import { isFuture, isValidISODate, todayISO } from '../lib/date'

const DayView = () => import('../views/DayView.vue')
const Foods = () => import('../views/Foods.vue')
const History = () => import('../views/History.vue')
const Login = () => import('../views/Login.vue')
const Register = () => import('../views/Register.vue')

const routes = [
  { path: '/login', name: 'Login', component: Login, meta: { guest: true } },
  { path: '/register', name: 'Register', component: Register, meta: { guest: true } },
  {
    path: '/',
    name: 'Today',
    redirect: () => ({ name: 'Day', params: { date: todayISO() } }),
    meta: { auth: true },
  },
  {
    path: '/day/:date',
    name: 'Day',
    component: DayView,
    meta: { auth: true },
    beforeEnter: (to) => {
      const date = String(to.params.date ?? '')
      if (isValidISODate(date) && !isFuture(date)) return true

      // A future date and a nonsense date are different mistakes.
      const { info, error } = useToast()
      if (isValidISODate(date)) {
        info("You can't log a future day yet — showing today instead.")
      } else {
        error('That date is not valid — showing today instead.')
      }
      return { name: 'Day', params: { date: todayISO() }, replace: true }
    },
  },
  { path: '/foods', name: 'Foods', component: Foods, meta: { auth: true } },
  { path: '/history', name: 'History', component: History, meta: { auth: true } },
  { path: '/:pathMatch(.*)*', redirect: { name: 'Today' } },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach(async (to) => {
  const { isAuthenticated, ready } = useAuth()

  // Wait for the initial session to be restored before deciding.
  await ready

  if (to.meta.auth && !isAuthenticated.value) {
    return {
      name: 'Login',
      query: to.fullPath && to.fullPath !== '/' ? { redirect: to.fullPath } : {},
    }
  }

  if (to.meta.guest && isAuthenticated.value) {
    return { name: 'Today' }
  }

  return true
})

router.onError((error) => {
  console.error('Navigation failed:', error)
  useToast().error('Something went wrong while opening that page.')
})

export default router

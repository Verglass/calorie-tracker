import { createRouter, createWebHistory } from 'vue-router'
import { useAuth } from '../composables/useAuth'

const Dashboard = () => import('../views/Dashboard.vue')
const Foods = () => import('../views/Foods.vue')
const History = () => import('../views/History.vue')
const Login = () => import('../views/Login.vue')
const Register = () => import('../views/Register.vue')

const routes = [
  { path: '/login', name: 'Login', component: Login, meta: { guest: true } },
  { path: '/register', name: 'Register', component: Register, meta: { guest: true } },
  { path: '/', name: 'Dashboard', component: Dashboard, meta: { auth: true } },
  { path: '/foods', name: 'Foods', component: Foods, meta: { auth: true } },
  { path: '/history', name: 'History', component: History, meta: { auth: true } },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach(async (to) => {
  const { isAuthenticated, initializedPromise } = useAuth()

  // Wait for auth state to be resolved
  await initializedPromise

  if (to.meta.auth && !isAuthenticated.value) {
    return { name: 'Login' }
  }

  if (to.meta.guest && isAuthenticated.value) {
    return { name: 'Dashboard' }
  }
})

export default router

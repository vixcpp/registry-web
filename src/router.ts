import { createRouter, createWebHistory } from 'vue-router'
import HomePage from './pages/HomePage.vue'
import BrowsePage from './pages/BrowsePage.vue'
import PackagePage from './pages/PackagePage.vue'
import PublisherPage from './pages/PublisherPage.vue'
import DashboardPage from './pages/DashboardPage.vue'
import AuthorizePage from './pages/AuthorizePage.vue'
import DocsPage from './pages/DocsPage.vue'
import { routeSeoChanged } from './seo'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { name: 'home', path: '/', component: HomePage },
    { name: 'browse', path: '/packages', component: BrowsePage },
    { name: 'package', path: '/:publisher/:package', component: PackagePage },
    { name: 'package-version', path: '/:publisher/:package/versions/:version', component: PackagePage },
    { name: 'publisher', path: '/publishers/:name', component: PublisherPage },
    { name: 'dashboard', path: '/dashboard', component: DashboardPage },
    { name: 'authorize', path: '/authorize', component: AuthorizePage },
    { name: 'docs', path: '/docs/:topic?', component: DocsPage },
  ],
  scrollBehavior: () => ({ top: 0 }),
})
router.afterEach(to => routeSeoChanged(to))
export default router

import { createRouter, createWebHistory } from 'vue-router'
import HomePage from './pages/HomePage.vue'
import BrowsePage from './pages/BrowsePage.vue'
import PackagePage from './pages/PackagePage.vue'
import PublisherPage from './pages/PublisherPage.vue'
import DashboardPage from './pages/DashboardPage.vue'
import AuthorizePage from './pages/AuthorizePage.vue'
import DocsPage from './pages/DocsPage.vue'

export default createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: HomePage },
    { path: '/packages', component: BrowsePage },
    { path: '/:publisher/:package', component: PackagePage },
    { path: '/:publisher/:package/versions/:version', component: PackagePage },
    { path: '/publishers/:name', component: PublisherPage },
    { path: '/dashboard', component: DashboardPage },
    { path: '/authorize', component: AuthorizePage },
    { path: '/docs/:topic?', component: DocsPage },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

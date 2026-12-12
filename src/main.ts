import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import { refreshSession } from './session'
import './styles.css'

void refreshSession()
createApp(App).use(router).mount('#app')

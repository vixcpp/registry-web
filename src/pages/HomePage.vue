<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { api, type CatalogPage } from '../api'
import PackageList from '../components/PackageList.vue'
import HomeParticles from '../components/HomeParticles.vue'

const router = useRouter()
const search = ref('')
const popular = ref<CatalogPage | null>(null)
const recent = ref<CatalogPage | null>(null)
const alphabetical = ref<CatalogPage | null>(null)
const loading = ref(true)
const error = ref('')

async function loadRegistry() {
  loading.value = true
  error.value = ''
  try {
    ;[popular.value, recent.value, alphabetical.value] = await Promise.all([
      api<CatalogPage>('/api/v1/catalog?sort=popular'),
      api<CatalogPage>('/api/v1/catalog?sort=recent'),
      api<CatalogPage>('/api/v1/catalog')
    ])
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Registry unavailable'
  } finally {
    loading.value = false
  }
}

onMounted(() => { void loadRegistry() })
function submitSearch() {
  const query = search.value.trim()
  if (!query) return
  void router.push({ path: '/packages', query: { q: query } })
}
</script>

<template>
  <div class="home-page">
    <section class="home-hero" aria-labelledby="home-title">
      <HomeParticles />
      <div class="home-hero-content">
        <img class="home-logo" src="/assets/vix-logo.svg" alt="Vix.cpp fox logo" width="224" height="160" />
        <h1 id="home-title">Vix.cpp Registry</h1>
        <p class="home-hero-description">The package registry for the Vix.cpp ecosystem.</p>
        <div class="home-hero-links"><RouterLink to="/docs/install">Installation guide</RouterLink><RouterLink to="/docs/versions">Versions and locks</RouterLink></div>
        <form class="home-search" role="search" @submit.prevent="submitSearch">
          <label class="sr-only" for="home-search">Search Registry packages</label>
          <input id="home-search" v-model="search" type="search" placeholder="Search for packages" autocomplete="off" />
          <button type="submit" aria-label="Search packages" :disabled="!search.trim()"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 5 5" /></svg></button>
        </form>
        <RouterLink class="home-publish" to="/docs/publish"><span class="home-publish-plus" aria-hidden="true">+</span> Publish with Vix.cpp CLI</RouterLink>
      </div>
    </section>

    <div class="home-content">
      <section class="home-packages" aria-labelledby="home-packages-title">
        <h2 id="home-packages-title">Packages</h2>
        <p v-if="loading" class="home-feedback" role="status">Loading packages…</p>
        <div v-else-if="error" class="home-error" role="alert"><span>{{ error }} — package lists are temporarily unavailable.</span><button class="text-button" type="button" @click="loadRegistry">Retry</button></div>
        <div v-else class="home-package-grid">
          <section class="home-package-column" aria-labelledby="home-popular-title">
            <div class="home-column-heading"><h3 id="home-popular-title">Popular</h3><RouterLink to="/packages?sort=popular" aria-label="View all popular packages">View all →</RouterLink></div>
            <PackageList v-if="popular?.packages.length" :packages="popular.packages.slice(0, 7)" />
            <p v-else class="home-empty">No packages have been published yet.</p>
          </section>
          <section class="home-package-column" aria-labelledby="home-recent-title">
            <div class="home-column-heading"><h3 id="home-recent-title">Recently published</h3><RouterLink to="/packages?sort=recent" aria-label="View all recently published packages">View all →</RouterLink></div>
            <PackageList v-if="recent?.packages.length" :packages="recent.packages.slice(0, 7)" />
            <p v-else class="home-empty">New publications will appear here.</p>
          </section>
          <section class="home-package-column" aria-labelledby="home-name-title">
            <div class="home-column-heading"><h3 id="home-name-title">Browse by name</h3><RouterLink to="/packages" aria-label="Browse all packages by name">View all →</RouterLink></div>
            <PackageList v-if="alphabetical?.packages.length" :packages="alphabetical.packages.slice(0, 7)" />
            <p v-else class="home-empty">No packages are listed yet.</p>
          </section>
        </div>
      </section>

      <section class="home-why" aria-labelledby="home-why-title">
        <h2 id="home-why-title">Why Vix.cpp Registry?</h2>
        <div class="home-feature">
          <div class="home-feature-copy"><span class="home-feature-index">01 / Discover</span><h3>Discover C++ packages</h3><p>Explore published libraries in the Vix.cpp ecosystem. Review package descriptions, versions, dependencies, and source information before choosing one for your project.</p><RouterLink to="/packages">Explore packages →</RouterLink></div>
          <div class="home-feature-visual home-graph" aria-hidden="true"><div class="home-graph-top">registry / catalog</div><div class="home-graph-line"><span>publisher</span><i></i><span>package</span></div><div class="home-graph-line"><span>version</span><i></i><span>dependencies</span></div></div>
        </div>
        <div class="home-feature home-feature-reverse">
          <div class="home-feature-copy"><span class="home-feature-index">02 / Integrate</span><h3>Built for the Vix.cpp ecosystem</h3><p>Add Registry packages to a native project with the Vix.cpp CLI. The Registry provides package details and exact-version commands; the CLI handles installation and builds.</p><RouterLink to="/docs/install">Read the installation guide →</RouterLink></div>
          <div class="home-feature-visual home-terminal" aria-hidden="true"><p><span>$</span> vix add publisher/package</p><p><span>$</span> vix build</p><div class="home-terminal-cursor"></div></div>
        </div>
        <div class="home-feature">
          <div class="home-feature-copy"><span class="home-feature-index">03 / Publish</span><h3>Publish and manage packages</h3><p>Publish from the Vix.cpp CLI, review the exact publication request in your browser, and manage publishers, members, and scoped tokens from your account dashboard.</p><RouterLink to="/docs/publish">Read the publishing guide →</RouterLink></div>
          <div class="home-feature-visual home-steps" aria-hidden="true"><div><span>01</span>vix publish</div><div><span>02</span>review package + digest</div><div><span>03</span>manage publisher</div></div>
        </div>
      </section>

      <section class="home-closing" aria-labelledby="home-closing-title"><h2 id="home-closing-title">Explore the Vix.cpp ecosystem</h2><p>Find packages for your next native project.</p><div><RouterLink to="/packages">Browse packages →</RouterLink><RouterLink to="/docs">Registry documentation →</RouterLink></div></section>
    </div>
  </div>
</template>

<style scoped>
.home-page{min-width:0}
.home-page :where(h1,h2,h3){text-wrap:balance}
.home-hero{position:relative;isolation:isolate;display:grid;place-items:center;min-height:700px;overflow:hidden;padding:6.5rem 1.5rem 8rem;text-align:center}
.home-hero::after{position:absolute;inset:auto 0 0;height:125px;z-index:1;content:"";pointer-events:none;background:linear-gradient(to bottom,transparent,var(--canvas))}
.home-hero-content{position:relative;z-index:2;width:min(100%,700px);pointer-events:none}
.home-hero-content :is(a,button,input,form){pointer-events:auto}
.home-logo{display:block;width:clamp(170px,18vw,224px);height:auto;margin:0 auto 1.4rem;object-fit:contain}
.home-hero h1{margin:0;color:var(--accent);font-size:clamp(2rem,4.2vw,3.35rem);line-height:1.1;letter-spacing:-.045em;font-weight:700}
.home-hero-description{max-width:620px;margin:.75rem auto 0;color:var(--ink);font-size:clamp(1.1rem,2.15vw,1.45rem);line-height:1.42}
.home-hero-links{display:flex;justify-content:center;flex-wrap:wrap;gap:.4rem 1.5rem;margin-top:1.45rem;font-size:.9rem}
.home-hero-links a{color:var(--muted);text-decoration:underline;text-decoration-color:var(--line);text-underline-offset:4px}
.home-search{display:flex;align-items:center;width:min(100%,670px);margin:3rem auto 0;border:1px solid var(--line);border-radius:5px;background:var(--surface);text-align:left}
.home-search:focus-within{outline:2px solid var(--focus);outline-offset:2px}
.home-search input{min-width:0;min-height:62px;flex:1;padding:0 1.25rem;border:0;background:transparent;font-size:1.05rem}
.home-search input:focus-visible{outline:none}
.home-search button{display:grid;place-items:center;flex:none;width:54px;min-height:54px;margin-right:4px;border:0;border-radius:4px;background:var(--button-bg);color:var(--accent-ink);cursor:pointer;transition:filter .15s ease,opacity .15s ease}
.home-search button svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}
.home-search button:hover:not(:disabled){filter:brightness(.9)}
.home-search button:active:not(:disabled){filter:brightness(.82)}
.home-search button:disabled{opacity:.42;cursor:not-allowed}
.home-publish{display:inline-flex;align-items:center;justify-content:center;gap:.6rem;min-height:48px;margin-top:1.65rem;padding:.65rem 1.25rem;border:1px solid var(--button-bg);border-radius:5px;background:var(--button-bg);color:var(--accent-ink);font-weight:700;text-decoration:none;transition:filter .15s ease}
.home-publish:hover{filter:brightness(.9);text-decoration:none}
.home-publish:active{filter:brightness(.82)}
.home-publish-plus{font-size:1.35rem;font-weight:450;line-height:1}
.home-content{width:min(1180px,calc(100% - 3rem));margin:auto}
.home-error{display:flex;align-items:center;justify-content:center;gap:1rem;margin:0;padding:1rem 0;color:var(--error)}
.home-error .text-button{min-height:44px}
.home-packages{padding:3rem 0 7rem}
.home-packages>h2{margin:0 0 2.2rem;text-align:center;font-size:clamp(2rem,3.5vw,2.8rem);line-height:1.15;letter-spacing:-.04em}
.home-feedback{text-align:center;color:var(--muted)}
.home-package-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1.7rem}
.home-package-column{min-width:0}
.home-column-heading{display:flex;justify-content:space-between;align-items:center;gap:.5rem;margin-bottom:.75rem}
.home-column-heading h3{margin:0;font-size:1rem;font-weight:700}
.home-column-heading a{flex:none;font-size:.78rem}
.home-package-column :deep(.package-list){border:1px solid var(--line);border-radius:3px;overflow:hidden;background:var(--surface)}
.home-package-column :deep(.package-list li){position:relative;display:block;min-width:0;padding:.75rem .9rem;border-color:var(--line)}
.home-package-column :deep(.package-list li:last-child){border-bottom:0}
.home-package-column :deep(.package-list li:nth-child(even)){background:color-mix(in srgb,var(--surface) 85%,var(--canvas))}
.home-package-column :deep(.package-list li:hover),.home-package-column :deep(.package-list li:focus-within){background:var(--soft)}
.home-package-column :deep(.package-list li>div){min-width:0}
.home-package-column :deep(.package-name){display:block;overflow:hidden;max-width:100%;white-space:nowrap;text-overflow:ellipsis;font-size:.88rem;line-height:1.3}
.home-package-column :deep(.package-name::after){position:absolute;inset:0;content:""}
.home-package-column :deep(.package-list p){display:-webkit-box;overflow:hidden;-webkit-box-orient:vertical;-webkit-line-clamp:2;margin:.2rem 0;color:var(--muted);font-size:.76rem;line-height:1.35}
.home-package-column :deep(.package-meta){justify-content:start;gap:.5rem;white-space:normal;font-size:.72rem}
.home-package-column :deep(.package-meta span:nth-child(n+2)){display:none}
.home-empty{min-height:90px;padding:1rem;border:1px solid var(--line);color:var(--muted);font-size:.86rem}
.home-why{padding-top:4.5rem;border-top:1px solid var(--line)}
.home-why>h2{margin:0 0 2rem;font-size:clamp(2.6rem,6vw,5.3rem);line-height:1.05;letter-spacing:-.055em;text-align:center}
.home-feature{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center;gap:clamp(2rem,7vw,8rem);min-height:365px;padding:4rem 1.5rem;border-bottom:1px solid var(--line)}
.home-feature-reverse .home-feature-copy{grid-column:2;grid-row:1}
.home-feature-reverse .home-feature-visual{grid-column:1;grid-row:1}
.home-feature-copy{max-width:460px}
.home-feature-index{color:var(--accent);font:700 .76rem ui-monospace,SFMono-Regular,Consolas,monospace;letter-spacing:.08em}
.home-feature-copy h3{margin:.8rem 0 1rem;font-size:clamp(1.7rem,3vw,2.5rem);line-height:1.15;letter-spacing:-.04em}
.home-feature-copy p{margin:0 0 1.4rem;color:var(--muted);font-size:1.02rem;line-height:1.7}
.home-feature-copy a{font-weight:650}
.home-feature-visual{min-width:0;width:min(100%,440px);margin:auto;color:var(--muted);font:500 clamp(.8rem,1.4vw,.95rem) ui-monospace,SFMono-Regular,Consolas,monospace}
.home-graph{display:grid;gap:1.6rem}
.home-graph-top{padding-bottom:.65rem;border-bottom:1px solid var(--line);color:var(--accent)}
.home-graph-line{display:flex;align-items:center;gap:.75rem}
.home-graph-line span{flex:1;min-width:0;padding:.7rem .4rem;border:1px solid var(--line);text-align:center;overflow-wrap:anywhere}
.home-graph-line i{flex:none;width:clamp(20px,4vw,60px);border-top:1px dashed var(--accent)}
.home-terminal{padding:2rem 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line);overflow-wrap:anywhere}
.home-terminal p{margin:.3rem 0 1.1rem;color:var(--ink)}
.home-terminal p span{margin-right:.7rem;color:var(--accent)}
.home-terminal-cursor{width:9px;height:17px;background:var(--accent)}
.home-steps{display:grid;gap:0;border-top:1px solid var(--line)}
.home-steps div{display:flex;gap:1.8rem;padding:1.15rem 0;border-bottom:1px solid var(--line);color:var(--ink)}
.home-steps span{color:var(--accent)}
.home-closing{padding:8rem 1rem 9rem;text-align:center}
.home-closing h2{margin:0;font-size:clamp(2.2rem,4.6vw,3.8rem);line-height:1.1;letter-spacing:-.05em}
.home-closing p{margin:1rem 0 1.8rem;color:var(--muted);font-size:1.05rem}
.home-closing>div{display:flex;justify-content:center;flex-wrap:wrap;gap:1rem 2rem;font-weight:650}
@media(max-width:950px){.home-package-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.home-package-column:last-child{grid-column:1/-1}}
@media(max-width:650px){.home-hero{min-height:600px;padding:4.5rem 1rem 6rem}.home-logo{width:155px;margin-bottom:1rem}.home-search{margin-top:2.3rem}.home-content{width:calc(100% - 2rem)}.home-package-grid{grid-template-columns:1fr;gap:1.7rem}.home-package-column:last-child{grid-column:auto}.home-packages{padding:2.5rem 0 5rem}.home-why{padding-top:3.5rem}.home-feature{grid-template-columns:1fr;min-height:0;gap:2.5rem;padding:3.5rem .25rem}.home-feature-reverse .home-feature-copy,.home-feature-reverse .home-feature-visual{grid-column:1;grid-row:auto}.home-feature-visual{margin:0}.home-closing{padding:6rem 0}}
@media(max-width:375px){.home-hero h1{font-size:2rem}.home-hero-description{font-size:1.04rem}.home-search input{min-height:54px;padding:0 .8rem;font-size:.95rem}.home-search button{width:46px;min-height:46px}.home-error{align-items:center;flex-direction:column}}
@media(prefers-reduced-motion:reduce){.home-search button,.home-publish{transition:none}}
</style>

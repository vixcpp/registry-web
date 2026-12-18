<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

interface Particle { x: number; y: number; size: number; vx: number; vy: number }
const canvas = ref<HTMLCanvasElement | null>(null)
const particles: Particle[] = []
const pointer = { x: -1000, y: -1000 }
let frame = 0
let lastFrame = 0
let width = 0
let height = 0
let context: CanvasRenderingContext2D | null = null
let resizeObserver: ResizeObserver | null = null
let visibilityObserver: IntersectionObserver | null = null
let themeObserver: MutationObserver | null = null
let motion: MediaQueryList | null = null
let systemTheme: MediaQueryList | null = null
let inView = true
let accent = ''
let muted = ''

function particle(x = Math.random() * width, y = Math.random() * height): Particle {
  const size = Math.random() < .18 ? 9 + Math.random() * 6 : 3 + Math.random() * 6
  return { x, y, size, vx: (Math.random() - .5) * 4, vy: -(5 + Math.random() * 7) }
}

function colors() {
  const styles = getComputedStyle(document.documentElement)
  accent = styles.getPropertyValue('--accent').trim()
  muted = styles.getPropertyValue('--muted').trim()
  draw()
}

function resize() {
  if (!canvas.value || !context) return
  const bounds = canvas.value.getBoundingClientRect()
  width = bounds.width
  height = bounds.height
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  canvas.value.width = Math.round(width * ratio)
  canvas.value.height = Math.round(height * ratio)
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  const target = Math.min(56, Math.max(16, Math.round(56 * width * height / (1440 * 650))))
  while (particles.length < target) particles.push(particle())
  particles.length = target
  draw()
}

function draw() {
  if (!context || !width || !height) return
  context.clearRect(0, 0, width, height)
  for (let i = 0; i < particles.length; i++) {
    const a = particles[i]
    for (let j = i + 1; j < particles.length; j++) {
      const b = particles[j]
      const distance = Math.hypot(a.x - b.x, a.y - b.y)
      if (distance >= 160) continue
      context.globalAlpha = .3 * (1 - distance / 160)
      context.strokeStyle = accent
      context.lineWidth = 1
      context.beginPath()
      context.moveTo(a.x, a.y)
      context.lineTo(b.x, b.y)
      context.stroke()
    }
    const fromPointer = Math.hypot(a.x - pointer.x, a.y - pointer.y)
    if (fromPointer < 140 && !motion?.matches) {
      context.globalAlpha = .72 * (1 - fromPointer / 140)
      context.strokeStyle = accent
      context.beginPath()
      context.moveTo(a.x, a.y)
      context.lineTo(pointer.x, pointer.y)
      context.stroke()
    }
    context.globalAlpha = i % 5 === 0 ? .8 : .63
    context.fillStyle = i % 5 === 0 ? accent : muted
    context.fillRect(a.x - a.size / 2, a.y - a.size / 2, a.size, a.size)
  }
  context.globalAlpha = 1
}

function tick(now: number) {
  if (now - lastFrame >= 32) {
    const delta = Math.min((now - (lastFrame || now)) / 1000, .05)
    lastFrame = now
    for (const item of particles) {
      item.x += item.vx * delta
      item.y += item.vy * delta
      if (item.y < -10) item.y = height + 10
      if (item.x < -10) item.x = width + 10
      if (item.x > width + 10) item.x = -10
    }
    draw()
  }
  frame = requestAnimationFrame(tick)
}

function syncAnimation() {
  cancelAnimationFrame(frame)
  lastFrame = 0
  if (!document.hidden && inView && !motion?.matches) frame = requestAnimationFrame(tick)
  else draw()
}

function move(event: PointerEvent) {
  if (!canvas.value || event.pointerType === 'touch') return
  const bounds = canvas.value.getBoundingClientRect()
  pointer.x = event.clientX - bounds.left
  pointer.y = event.clientY - bounds.top
}
function leave() { pointer.x = pointer.y = -1000 }
function push(event: MouseEvent) {
  if (!canvas.value || motion?.matches || particles.length >= 72) return
  const bounds = canvas.value.getBoundingClientRect()
  particles.push(particle(event.clientX - bounds.left, event.clientY - bounds.top))
}

onMounted(() => {
  if (!canvas.value) return
  context = canvas.value.getContext('2d')
  if (!context) return
  motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  systemTheme = window.matchMedia('(prefers-color-scheme: dark)')
  motion.addEventListener('change', syncAnimation)
  systemTheme.addEventListener('change', colors)
  document.addEventListener('visibilitychange', syncAnimation)
  canvas.value.addEventListener('pointermove', move)
  canvas.value.addEventListener('pointerleave', leave)
  canvas.value.addEventListener('click', push)
  resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(canvas.value)
  visibilityObserver = new IntersectionObserver(entries => {
    inView = entries[0]?.isIntersecting ?? false
    syncAnimation()
  })
  visibilityObserver.observe(canvas.value)
  themeObserver = new MutationObserver(colors)
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  colors()
  resize()
  syncAnimation()
})

onUnmounted(() => {
  cancelAnimationFrame(frame)
  motion?.removeEventListener('change', syncAnimation)
  systemTheme?.removeEventListener('change', colors)
  document.removeEventListener('visibilitychange', syncAnimation)
  canvas.value?.removeEventListener('pointermove', move)
  canvas.value?.removeEventListener('pointerleave', leave)
  canvas.value?.removeEventListener('click', push)
  resizeObserver?.disconnect()
  visibilityObserver?.disconnect()
  themeObserver?.disconnect()
})
</script>

<template><canvas ref="canvas" class="home-particles" aria-hidden="true"></canvas></template>

<style scoped>
.home-particles{position:absolute;inset:0;width:100%;height:100%;display:block}
@media(prefers-reduced-motion:reduce){.home-particles{pointer-events:none}}
</style>

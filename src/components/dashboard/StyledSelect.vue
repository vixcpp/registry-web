<script setup lang="ts">
import { nextTick, onUnmounted, ref, useId, watch } from 'vue'

interface Option { value: string; label: string; description?: string }
const props = withDefaults(defineProps<{
  modelValue: string
  options: Option[]
  id?: string
  ariaLabel?: string
  disabled?: boolean
  compact?: boolean
}>(), { disabled: false, compact: false })
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const root = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const open = ref(false)
const above = ref(false)
const activeIndex = ref(0)
const listId = `select-${useId()}`
let typed = '', typeTimer: ReturnType<typeof setTimeout> | undefined

function selectedIndex() { return Math.max(0, props.options.findIndex(option => option.value === props.modelValue)) }
function optionAt(index: number) { return root.value?.querySelectorAll<HTMLElement>('[role="option"]')[index] }
function focusOption(index: number) {
  if (!props.options.length) return
  activeIndex.value = (index + props.options.length) % props.options.length
  void nextTick(() => optionAt(activeIndex.value)?.focus())
}
async function show() {
  if (props.disabled || !props.options.length) return
  activeIndex.value = selectedIndex()
  open.value = true
  above.value = false
  await nextTick()
  const box = root.value?.getBoundingClientRect()
  const list = root.value?.querySelector<HTMLElement>('[role="listbox"]')
  if (box && list) above.value = innerHeight - box.bottom < list.offsetHeight + 8 && box.top > list.offsetHeight + 8
  focusOption(activeIndex.value)
}
function hide(restore = false) {
  open.value = false
  typed = ''
  if (typeTimer) clearTimeout(typeTimer)
  if (restore) void nextTick(() => trigger.value?.focus())
}
function choose(index: number) {
  const option = props.options[index]
  if (!option) return
  emit('update:modelValue', option.value)
  hide(true)
}
function typeahead(key: string) {
  typed += key.toLocaleLowerCase()
  if (typeTimer) clearTimeout(typeTimer)
  typeTimer = setTimeout(() => { typed = '' }, 650)
  const match = props.options.findIndex(option => option.label.toLocaleLowerCase().startsWith(typed))
  if (match >= 0) { if (open.value) focusOption(match); else emit('update:modelValue', props.options[match].value) }
}
function onTriggerKeydown(event: KeyboardEvent) {
  if (props.disabled) return
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    void show()
  } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) typeahead(event.key)
}
function onListKeydown(event: KeyboardEvent) {
  if (event.key === 'ArrowDown') { event.preventDefault(); focusOption(activeIndex.value + 1) }
  else if (event.key === 'ArrowUp') { event.preventDefault(); focusOption(activeIndex.value - 1) }
  else if (event.key === 'Home') { event.preventDefault(); focusOption(0) }
  else if (event.key === 'End') { event.preventDefault(); focusOption(props.options.length - 1) }
  else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(activeIndex.value) }
  else if (event.key === 'Escape') { event.preventDefault(); hide(true) }
  else if (event.key === 'Tab') hide()
  else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) typeahead(event.key)
}
function outside(event: PointerEvent) { if (open.value && !root.value?.contains(event.target as Node)) hide() }
watch(() => props.disabled, value => { if (value) hide() })
watch(open, value => { if (value) document.addEventListener('pointerdown', outside); else document.removeEventListener('pointerdown', outside) })
onUnmounted(() => { document.removeEventListener('pointerdown', outside); if (typeTimer) clearTimeout(typeTimer) })
</script>

<template>
  <div ref="root" class="styled-select" :class="{ compact, 'is-open': open }">
    <button :id="id" ref="trigger" type="button" class="select-trigger" :disabled="disabled" :aria-label="ariaLabel"
      aria-haspopup="listbox" :aria-expanded="open" :aria-controls="open ? listId : undefined"
      @click="open ? hide() : show()" @keydown="onTriggerKeydown">
      <span>{{ options.find(option => option.value === modelValue)?.label || 'Select an option' }}</span>
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7 5 5 5-5" /></svg>
    </button>
    <div v-if="open" :id="listId" class="select-options" :class="{ above }" role="listbox" :aria-label="ariaLabel" @keydown="onListKeydown">
      <div v-for="(option, index) in options" :key="option.value" role="option" :aria-selected="option.value === modelValue"
        :tabindex="activeIndex === index ? 0 : -1" class="select-option" :class="{ highlighted: activeIndex === index }"
        @mouseenter="activeIndex = index" @click="choose(index)">
        <span><strong>{{ option.label }}</strong><small v-if="option.description">{{ option.description }}</small></span>
        <span v-if="option.value === modelValue" class="selected-mark" aria-hidden="true">✓</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.styled-select{position:relative;width:100%;min-width:0;font-weight:400}
.select-trigger{display:flex;align-items:center;justify-content:space-between;gap:.8rem;width:100%;min-height:40px;padding:.45rem .75rem;border:1px solid var(--line);border-radius:5px;background:var(--surface);color:var(--ink);text-align:left;line-height:1.3;cursor:pointer}
.select-trigger:hover{border-color:var(--accent)}
.select-trigger:focus-visible,.select-option:focus-visible{outline:2px solid var(--focus);outline-offset:2px}
.select-trigger:disabled{cursor:not-allowed;opacity:.55}
.select-trigger span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.select-trigger svg{flex:none;width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;transition:transform .15s ease}
.is-open .select-trigger svg{transform:rotate(180deg)}
.select-options{position:absolute;top:calc(100% + 4px);left:0;z-index:50;width:100%;max-height:min(300px,calc(100vh - 24px));overflow-y:auto;padding:4px;border:1px solid var(--line);border-radius:6px;background:var(--surface);box-shadow:0 12px 28px color-mix(in srgb,var(--ink) 14%,transparent)}
.select-options.above{top:auto;bottom:calc(100% + 4px)}
.select-option{display:flex;justify-content:space-between;align-items:center;gap:.6rem;min-height:38px;padding:.45rem .6rem;border-radius:3px;color:var(--ink);cursor:pointer;outline:none}
.select-option>span:first-child{min-width:0}
.select-option.highlighted,.select-option:hover{background:var(--soft)}
.select-option strong{display:block;font-size:.88rem;font-weight:600;line-height:1.25;overflow-wrap:anywhere}
.select-option small{display:block;margin-top:.15rem;color:var(--muted);font-size:.76rem;line-height:1.35}
.selected-mark{color:var(--accent);font-weight:700}
.compact{width:150px;max-width:100%}.compact .select-trigger{min-height:36px;padding:.35rem .55rem;font-size:.82rem}
</style>

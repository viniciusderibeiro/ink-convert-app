<script setup lang="ts">
defineProps<{ title: string; count?: number }>()
</script>

<template>
  <header class="flex h-12 shrink-0 items-center gap-3 border-b-2 border-ink px-4">
    <h1 class="title flex-1 truncate">{{ title }} <span v-if="count" class="text-soft">({{ count }})</span></h1>
    <slot />
  </header>
</template>

<template>
  <div class="flex h-full w-full flex-col overflow-hidden bg-[var(--bg-canvas)]">
    <AppTitlebar />

    <div v-if="state" class="flex min-h-0 flex-1">
      <AppSidebar v-model="activeTab" />

      <main class="themed-scroll min-h-0 flex-1 overflow-y-auto px-7 py-6">
        <div class="mx-auto max-w-[880px]">
          <OverviewTab v-if="activeTab === 'overview'" @navigate="activeTab = $event" />
          <StatsTab v-else-if="activeTab === 'stats'" />
          <SettingsTab v-else />
        </div>
      </main>
    </div>

    <div
      v-else
      class="flex flex-1 items-center justify-center text-sm text-[var(--text-muted)]"
    >
      正在同步健康节奏…
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useTitle } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import AppSidebar, { type NavTab } from '../components/AppSidebar.vue'
import AppTitlebar from '../components/AppTitlebar.vue'
import OverviewTab from '../components/OverviewTab.vue'
import SettingsTab from '../components/SettingsTab.vue'
import StatsTab from '../components/StatsTab.vue'
import { useAppStore } from '../stores/app'

useTitle('久坐提醒')

const app = useAppStore()
const { state } = storeToRefs(app)
const activeTab = ref<NavTab>('overview')

onMounted(() => {
  app.init()
})
</script>

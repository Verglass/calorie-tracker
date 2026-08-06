<template>
  <div class="space-y-6">
    <DailySummary />
    <FoodPicker />
    <TodayEntries />
  </div>
</template>

<script setup>
import DailySummary from '../components/DailySummary.vue'
import FoodPicker from '../components/FoodPicker.vue'
import TodayEntries from '../components/TodayEntries.vue'
</script>

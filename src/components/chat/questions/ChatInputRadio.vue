<script setup lang="ts">
import type { QuestionRadiogroupModel } from "survey-core";

const props = defineProps<{
  question: QuestionRadiogroupModel;
}>();

const emit = defineEmits<{
  submit: [value: unknown];
}>();

function choose(val: unknown) {
  emit("submit", val);
}
</script>

<template>
  <div class="flex flex-wrap justify-center gap-2.5 pt-2" role="group">
    <button
      v-for="item in question.visibleChoices"
      :key="String(item.value)"
      type="button"
      class="inline-flex min-h-11 items-center justify-center px-5 py-2.5 text-sm font-medium rounded-2xl border-2 border-blue-500/30 bg-blue-50/70 text-slate-800 hover:border-blue-600 hover:bg-blue-600 hover:text-white dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 dark:hover:border-blue-500 dark:hover:bg-blue-600 dark:hover:text-white transition-all shadow-sm active:scale-[0.97] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
      @click="choose(item.value)"
    >
      <span dir="auto">{{ item.text }}</span>
    </button>
  </div>
</template>

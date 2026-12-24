<script setup lang="ts">
import type { QuestionBooleanModel } from "survey-core";
import useLocalI18n from "../../../composables/useLocalI18n";
import { chat } from "../../../locales/index";

const props = defineProps<{
  question: QuestionBooleanModel;
}>();

const emit = defineEmits<{
  submit: [value: unknown];
}>();

const { t } = useLocalI18n(chat);

const labelTrue = props.question.labelTrue || t("yes");
const labelFalse = props.question.labelFalse || t("no");
</script>

<template>
  <div class="grid grid-cols-2 gap-2.5 pt-2 mx-auto max-w-md">
    <button
      type="button"
      class="inline-flex min-h-12 items-center justify-center px-5 py-3 text-sm font-semibold rounded-2xl border-2 border-emerald-500/30 bg-emerald-50/70 text-slate-800 hover:border-emerald-600 hover:bg-emerald-600 hover:text-white dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 dark:hover:border-emerald-500 dark:hover:bg-emerald-600 dark:hover:text-white transition-all shadow-sm active:scale-[0.97] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
      @click="emit('submit', question.getValueTrue())"
    >
      <span dir="auto">{{ labelTrue }}</span>
    </button>
    <button
      type="button"
      class="inline-flex min-h-12 items-center justify-center px-5 py-3 text-sm font-semibold rounded-2xl border-2 border-rose-500/30 bg-rose-50/70 text-slate-800 hover:border-rose-600 hover:bg-rose-600 hover:text-white dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 dark:hover:border-rose-500 dark:hover:bg-rose-600 dark:hover:text-white transition-all shadow-sm active:scale-[0.97] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500"
      @click="emit('submit', question.getValueFalse())"
    >
      <span dir="auto">{{ labelFalse }}</span>
    </button>
  </div>
</template>

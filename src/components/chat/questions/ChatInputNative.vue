<script setup lang="ts">
import { computed } from "vue";
import type { Question, SurveyModel } from "survey-core";
import { SvComponent, useBase } from "survey-vue3-ui";
import useLocalI18n from "../../../composables/useLocalI18n";
import { chat } from "../../../locales/index";

/**
 * A question the chat has no input of its own for (tables, dynamic panels, custom types), drawn by
 * SurveyJS as in the classic form. It writes the answer to the question as the user types; Confirm
 * checks it and moves on.
 */
const props = defineProps<{ question: Question }>();
const emit = defineEmits<{ submit: [value: unknown] }>();

const { t } = useLocalI18n(chat);
// SurveyJS updates the question's classes as they are read; this keeps that from rendering in a loop
useBase(() => props.question);
const survey = computed(() => props.question.survey as SurveyModel);
</script>

<template>
  <div class="flex flex-col gap-3 pt-2">
    <div class="sd-root-modern overflow-x-auto" :style="survey.themeVariables" :dir="survey.localeDir || undefined">
      <SvComponent
        :is="`survey-${question.getTemplate()}`"
        :question="question"
        :css="question.cssClasses"
      />
    </div>
    <button
      type="button"
      class="flex w-full min-h-12 items-center justify-center gap-2 rounded-2xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-md shadow-blue-600/25 transition-all hover:bg-blue-700 active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
      @click="emit('submit', question.value)"
    >
      {{ t("confirm") }}
    </button>
  </div>
</template>

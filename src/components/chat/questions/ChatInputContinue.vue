<script setup lang="ts">
import type { Question } from "survey-core";
import useLocalI18n from "../../../composables/useLocalI18n";
import { chat } from "../../../locales/index";

/** For a question that only shows something: it is read in its bubble, and this moves on. */
defineProps<{ question: Question }>();
const emit = defineEmits<{ submit: [value: undefined] }>();

const { t } = useLocalI18n(chat);
</script>

<template>
  <div class="pt-2">
    <button
      type="button"
      class="flex w-full min-h-12 items-center justify-center gap-2 rounded-2xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-md shadow-blue-600/25 transition-all hover:bg-blue-700 active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
      @click="emit('submit', undefined)"
    >
      {{ t("continue") }}
    </button>
  </div>
</template>

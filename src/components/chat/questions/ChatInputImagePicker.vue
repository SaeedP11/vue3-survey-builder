<script setup lang="ts">
import { ref } from "vue";
import type { QuestionImagePickerModel } from "survey-core";
import useLocalI18n from "../../../composables/useLocalI18n";
import { chat } from "../../../locales/index";

const props = defineProps<{
  question: QuestionImagePickerModel;
}>();

const emit = defineEmits<{
  submit: [value: unknown];
}>();

const { t } = useLocalI18n(chat);
const selected = ref<unknown[]>(
  props.question.multiSelect && Array.isArray(props.question.value) ? [...props.question.value] : [],
);

/** One image answers at once; with `multiSelect` they are picked first, then confirmed. */
function choose(val: unknown) {
  if (!props.question.multiSelect) emit("submit", val);
  else if (selected.value.includes(val)) selected.value = selected.value.filter((v) => v !== val);
  else selected.value.push(val);
}
</script>

<template>
  <div class="flex flex-col gap-3 pt-2">
    <div class="flex flex-wrap justify-center gap-3">
      <button
        v-for="item in question.visibleChoices"
        :key="String(item.value)"
        type="button"
        class="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 flex flex-col items-center p-2.5 rounded-2xl border-2 hover:border-blue-500 hover:shadow-md transition-all cursor-pointer group"
        :class="
          selected.includes(item.value)
            ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50'
            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
        "
        :aria-pressed="question.multiSelect ? selected.includes(item.value) : undefined"
        @click="choose(item.value)"
      >
        <img
          v-if="item.imageLink"
          :src="item.imageLink"
          :alt="item.text"
          class="w-28 h-28 object-cover rounded-xl mb-2"
        />
        <span class="text-sm font-medium text-slate-700 dark:text-slate-300 group-hover:text-blue-600 dark:group-hover:text-blue-400">
          {{ item.text }}
        </span>
      </button>
    </div>

    <button
      v-if="question.multiSelect"
      type="button"
      :disabled="selected.length === 0 && question.isRequired"
      class="flex w-full min-h-12 items-center justify-center gap-2 rounded-2xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-md shadow-blue-600/25 transition-all hover:bg-blue-700 active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
      @click="emit('submit', selected)"
    >
      {{ t("confirm") }}
    </button>
  </div>
</template>

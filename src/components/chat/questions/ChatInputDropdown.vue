<script setup lang="ts">
import { ref, computed } from "vue";
import type { ItemValue, QuestionDropdownModel } from "survey-core";
import useLocalI18n from "../../../composables/useLocalI18n";
import useOtherChoice from "../../../composables/useOtherChoice";
import { chat } from "../../../locales/index";
import { optionDescription } from "../../../utils/registerOptionDescriptions";
import ChatOtherInput from "./ChatOtherInput.vue";

const props = defineProps<{
  question: QuestionDropdownModel;
}>();

const emit = defineEmits<{
  submit: [value: unknown];
}>();

const { t } = useLocalI18n(chat);

const query = ref("");
const selectedValue = ref<unknown>(props.question.value ?? "");

const filteredChoices = computed(() => {
  const choices = props.question.visibleChoices || [];
  if (!query.value.trim()) return choices;
  const q = query.value.toLowerCase();
  return choices.filter(
    (c) =>
      c.text.toLowerCase().includes(q) ||
      String(c.value).toLowerCase().includes(q),
  );
});

const { otherText, isOther, setOther } = useOtherChoice(props.question);
const typingOther = ref(false);

function selectChoice(item: ItemValue) {
  selectedValue.value = item.value;
  typingOther.value = isOther(item);
  if (!typingOther.value) emit("submit", item.value);
}

function confirmOther() {
  if (otherText.value.trim()) emit("submit", setOther(props.question.otherItem.value));
}
</script>

<template>
  <div class="flex flex-col gap-2 pt-2 max-w-sm w-full mx-auto">
    <input
      v-if="question.visibleChoices.length > 5"
      v-model="query"
      type="text"
      dir="auto"
      :placeholder="t('searchPlaceholder')"
      class="w-full px-4 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500"
    />

    <div class="max-h-56 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 divide-y divide-slate-100 dark:divide-slate-700/60 shadow-xs">
      <button
        v-for="item in filteredChoices"
        :key="String(item.value)"
        type="button"
        class="w-full min-h-12 px-4 py-3 text-sm text-center hover:bg-blue-50 dark:hover:bg-slate-700 transition-colors cursor-pointer flex items-center justify-center"
        :class="selectedValue === item.value ? 'bg-blue-50 dark:bg-slate-700 font-semibold text-blue-600 dark:text-blue-400' : 'text-slate-700 dark:text-slate-300'"
        @click="selectChoice(item)"
      >
        <span class="flex min-w-0 flex-col gap-0.5 text-center">
          <span dir="auto">{{ item.text }}</span>
          <span
            v-if="optionDescription(item)"
            dir="auto"
            class="text-xs leading-relaxed font-normal whitespace-pre-line text-slate-600 dark:text-slate-300"
          >{{ optionDescription(item)?.text }}</span>
        </span>
      </button>
      <div v-if="filteredChoices.length === 0" class="p-3 text-xs text-center text-slate-400">
        {{ t("noOptionsFound") }}
      </div>
    </div>

    <template v-if="typingOther">
      <ChatOtherInput v-model="otherText" @confirm="confirmOther" />
      <button
        type="button"
        :disabled="!otherText.trim()"
        class="flex w-full min-h-12 items-center justify-center gap-2 rounded-2xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-md shadow-blue-600/25 transition-all hover:bg-blue-700 active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
        @click="confirmOther"
      >
        {{ t("confirm") }}
      </button>
    </template>
  </div>
</template>

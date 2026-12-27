<script setup lang="ts">
import { ref } from "vue";
import type { ItemValue, QuestionRadiogroupModel } from "survey-core";
import useLocalI18n from "../../../composables/useLocalI18n";
import useOtherChoice from "../../../composables/useOtherChoice";
import { chat } from "../../../locales/index";
import { hasOptionDescriptions } from "../../../utils/registerOptionDescriptions";
import ChatOptionCards from "./ChatOptionCards.vue";
import ChatOtherInput from "./ChatOtherInput.vue";

const props = defineProps<{
  question: QuestionRadiogroupModel;
}>();

const emit = defineEmits<{
  submit: [value: unknown];
}>();

const { t } = useLocalI18n(chat);
const { otherText, isOther, setOther } = useOtherChoice(props.question);
const typingOther = ref(false);

function choose(item: ItemValue) {
  typingOther.value = isOther(item);
  if (!typingOther.value) emit("submit", item.value);
}

function confirmOther() {
  if (otherText.value.trim()) emit("submit", setOther(props.question.otherItem.value));
}
</script>

<template>
  <div class="flex flex-col gap-3 pt-2">
    <ChatOptionCards
      v-if="hasOptionDescriptions(question.visibleChoices)"
      :choices="question.visibleChoices"
      @pick="choose"
    />
    <div v-else class="flex flex-wrap justify-center gap-2.5" role="group">
      <button
        v-for="item in question.visibleChoices"
        :key="String(item.value)"
        type="button"
        class="inline-flex min-h-11 items-center justify-center px-5 py-2.5 text-sm font-medium rounded-2xl border-2 border-blue-500/30 bg-blue-50/70 text-slate-800 hover:border-blue-600 hover:bg-blue-600 hover:text-white dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 dark:hover:border-blue-500 dark:hover:bg-blue-600 dark:hover:text-white transition-all shadow-sm active:scale-[0.97] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
        :aria-expanded="isOther(item) ? typingOther : undefined"
        @click="choose(item)"
      >
        <span dir="auto">{{ item.text }}</span>
      </button>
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

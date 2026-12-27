<script setup lang="ts">
import { computed, ref } from "vue";
import type { QuestionCheckboxModel } from "survey-core";
import { Check } from "lucide-vue-next";
import useLocalI18n from "../../../composables/useLocalI18n";
import useOtherChoice from "../../../composables/useOtherChoice";
import { chat } from "../../../locales/index";
import { hasOptionDescriptions } from "../../../utils/registerOptionDescriptions";
import ChatOptionCards from "./ChatOptionCards.vue";
import ChatOtherInput from "./ChatOtherInput.vue";

const props = defineProps<{
  question: QuestionCheckboxModel;
}>();

const emit = defineEmits<{
  submit: [value: unknown];
}>();

const { t } = useLocalI18n(chat);

const selected = ref<unknown[]>(
  Array.isArray(props.question.value) ? [...props.question.value] : [],
);

function toggle(val: unknown) {
  const index = selected.value.indexOf(val);
  if (index > -1) {
    selected.value.splice(index, 1);
    return;
  }
  // The "none" item excludes every other choice, and any other choice clears it
  const none = props.question.showNoneItem ? props.question.noneItem?.value : undefined;
  if (none !== undefined && val === none) {
    selected.value.splice(0, selected.value.length, val);
  } else {
    if (none !== undefined) selected.value = selected.value.filter((v) => v !== none);
    selected.value.push(val);
  }
}

const asCards = computed(() => hasOptionDescriptions(props.question.visibleChoices));

const { otherText, setOther } = useOtherChoice(props.question);
const typingOther = computed(
  () => props.question.showOtherItem && selected.value.includes(props.question.otherItem.value),
);

function confirm() {
  if (!typingOther.value) emit("submit", selected.value);
  else if (otherText.value.trim()) emit("submit", setOther([...selected.value]));
}
</script>

<template>
  <div class="flex flex-col gap-3 pt-2">
    <ChatOptionCards
      v-if="asCards"
      :choices="question.visibleChoices"
      :selected="selected"
      @pick="toggle($event.value)"
    />
    <div v-else class="flex flex-wrap justify-center gap-2.5">
      <button
        v-for="item in question.visibleChoices"
        :key="String(item.value)"
        type="button"
        class="inline-flex min-h-11 items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-2xl border-2 transition-all active:scale-[0.97] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
        :class="
          selected.includes(item.value)
            ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-blue-400'
        "
        @click="toggle(item.value)"
      >
        <Check v-if="selected.includes(item.value)" class="w-4 h-4" />
        <span dir="auto">{{ item.text }}</span>
      </button>
    </div>

    <ChatOtherInput v-if="typingOther" v-model="otherText" @confirm="confirm" />

    <!-- Cards are tall: Confirm stays in reach while they scroll -->
    <div :class="asCards && 'sticky -bottom-1 bg-white pt-1 pb-2 dark:bg-slate-900'">
      <button
        type="button"
        :disabled="(selected.length === 0 && question.isRequired) || (typingOther && !otherText.trim())"
        class="flex w-full min-h-12 items-center justify-center gap-2 px-6 py-3 text-sm font-semibold rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:pointer-events-none text-white shadow-md shadow-emerald-600/25 transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
        @click="confirm"
      >
        <span>{{ t("confirm") }}</span>
        <span v-if="selected.length > 0" class="text-xs bg-emerald-800/60 px-2 py-0.5 rounded-full">
          {{ selected.length }}
        </span>
      </button>
    </div>
  </div>
</template>

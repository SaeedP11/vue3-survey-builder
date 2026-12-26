<script setup lang="ts">
import type { SurveyModel } from "survey-core";
import { ref } from "vue";
import type { ChatBotPersona, ChatContinuation } from "../../types/chat";
import SurveyChat from "./SurveyChat.vue";

withDefaults(
  defineProps<{
    json?: object;
    model?: SurveyModel;
    persona?: ChatBotPersona;
    autoAdvanceOnSelect?: boolean;
    allowEditPastAnswers?: boolean;
    allowSkip?: boolean;
    showProgress?: boolean;
    persistKey?: string;
    completed?: boolean;
    direction?: "ltr" | "rtl";
  }>(),
  {
    autoAdvanceOnSelect: true,
    allowEditPastAnswers: true,
    allowSkip: true,
  },
);

const emit = defineEmits<{
  complete: [result: Record<string, unknown>];
  answer: [questionName: string, value: unknown];
  skip: [questionName: string];
  restart: [];
}>();

const chat = ref<InstanceType<typeof SurveyChat>>();
defineExpose({ continueWith: (previous?: ChatContinuation) => chat.value?.continueWith(previous) });
</script>

<template>
  <div class="survey-chat-inline-wrapper w-full h-full min-h-[420px] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col font-fb">
    <SurveyChat
      ref="chat"
      :json="json"
      :model="model"
      :persona="persona"
      :auto-advance-on-select="autoAdvanceOnSelect"
      :allow-edit-past-answers="allowEditPastAnswers"
      :allow-skip="allowSkip"
      :show-progress="showProgress"
      :persist-key="persistKey"
      :completed="completed"
      :direction="direction"
      @complete="(res) => emit('complete', res)"
      @answer="(name, val) => emit('answer', name, val)"
      @skip="(name) => emit('skip', name)"
      @restart="emit('restart')"
    >
      <template #header="slotProps">
        <slot name="header" v-bind="slotProps" />
      </template>
      <template #header-actions>
        <slot name="header-actions" />
      </template>
      <template v-if="$slots.result" #result="slotProps">
        <slot name="result" v-bind="slotProps" />
      </template>
    </SurveyChat>
  </div>
</template>

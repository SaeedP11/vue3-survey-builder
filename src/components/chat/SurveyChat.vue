<script setup lang="ts">
import { ref, shallowRef, computed, nextTick, onMounted, watch } from "vue";
import { DefaultDarkPanelless, DefaultLightPanelless } from "survey-core/themes";
// The survey's own Persian strings (buttons, errors); SurveyJS ships each language separately
import "survey-core/i18n/persian";
import { ArrowRight, Send, Pencil, Bot, User, AlertCircle, RefreshCw, Info, CircleCheck, TriangleAlert, OctagonAlert } from "lucide-vue-next";
import type { ChatContinuation, ChatMessage, ChatPastResult, SurveyChatProps } from "../../types/chat";
import { isDisplayOnly, useSurveyChat } from "../../composables/useSurveyChat";
import { chatQuestionRegistry } from "./registry";
import { registerBuiltInChatQuestions } from "./registerBuiltInQuestions";
import ChatInputDate from "./questions/ChatInputDate.vue";
import ChatInputContinue from "./questions/ChatInputContinue.vue";
import AttachmentImages from "./AttachmentImages.vue";
import AttachmentFiles from "./AttachmentFiles.vue";
import RenderResult from "../RenderResult.vue";
import useLocalI18n from "../../composables/useLocalI18n";
import useColorMode from "../../composables/useColorMode";
import localeDirection, { contentDirection } from "../../utils/localeDirection";
import { chat } from "../../locales/index";
import { isDateTimeQuestion } from "../../utils/dateTimeQuestion";
import immediateWatch from "../../utils/immediateWatch";
import { sanitizeHtml } from "../../utils/resultHtml";

registerBuiltInChatQuestions();

const props = withDefaults(defineProps<SurveyChatProps>(), {
  autoAdvanceOnSelect: true,
  allowEditPastAnswers: true,
  allowSkip: true,
});

defineSlots<{
  header?: (props: { persona?: SurveyChatProps["persona"]; isTyping: boolean }) => unknown;
  "header-actions"?: () => unknown;
  /** The result of a finished survey, drawn as the chat's last message in place of the built-in one. */
  result?: (props: { restart: () => void }) => unknown;
}>();

const emit = defineEmits<{
  complete: [result: Record<string, unknown>];
  answer: [questionName: string, value: unknown];
  skip: [questionName: string];
  restart: [];
}>();

const { t, locale } = useLocalI18n(chat);
const { isDark } = useColorMode();
// Classes are spelled out in full so Tailwind finds them.
const noteTones = {
  default: {
    icon: Info,
    text: "text-slate-500 dark:text-slate-400",
    iconColor: "text-amber-500 dark:text-amber-400",
    border: "border-amber-300 dark:border-amber-500/60",
  },
  info: {
    icon: Info,
    text: "text-blue-700 dark:text-blue-300",
    iconColor: "text-blue-500 dark:text-blue-400",
    border: "border-blue-300 dark:border-blue-500/60",
  },
  success: {
    icon: CircleCheck,
    text: "text-emerald-700 dark:text-emerald-300",
    iconColor: "text-emerald-500 dark:text-emerald-400",
    border: "border-emerald-300 dark:border-emerald-500/60",
  },
  warning: {
    icon: TriangleAlert,
    text: "text-amber-700 dark:text-amber-300",
    iconColor: "text-amber-500 dark:text-amber-400",
    border: "border-amber-300 dark:border-amber-500/60",
  },
  danger: {
    icon: OctagonAlert,
    text: "text-rose-700 dark:text-rose-300",
    iconColor: "text-rose-500 dark:text-rose-400",
    border: "border-rose-300 dark:border-rose-500/60",
  },
} as const;
const direction = computed(() => props.direction || localeDirection(locale.value));

const effectiveSurvey = computed(() => props.model || props.json || {});
const scrollContainerRef = ref<HTMLElement | null>(null);
// The survey being asked. It changes only on `continueWith`, never just because the prop did.
const session = shallowRef(effectiveSurvey.value);

const {
  survey,
  messages,
  activeQuestion,
  isTyping,
  isCompleted,
  errorMessage,
  startButtonLabel,
  progress,
  begin,
  start,
  next,
  restart: restartChat,
  submitAnswer,
  skipQuestion,
  editAnswer,
} = useSurveyChat(
  session,
  {
    persona: props.persona,
    autoAdvanceOnSelect: props.autoAdvanceOnSelect,
    allowEditPastAnswers: props.allowEditPastAnswers,
    persistKey: props.persistKey,
    completed: props.completed,
  },
  scrollContainerRef,
);

// A model built here from `json` follows the app; a host's own model is the host's to set up
if (!props.model) {
  immediateWatch([locale], () => (survey.value.locale = locale.value));
  immediateWatch([isDark], () => {
    survey.value.applyTheme(isDark.value ? DefaultDarkPanelless : DefaultLightPanelless);
  });
}

// What was said before `continueWith`: earlier forms' messages, their results and the lines between
type PastEntry = ChatMessage & { past: true; result?: ChatPastResult; divider?: string };
const past = shallowRef<PastEntry[]>([]);
const timeline = computed(() => [...past.value, ...(messages.value as (ChatMessage & Partial<PastEntry>)[])]);

// A bot message is the form author's HTML, and a title can carry an answer (`{name}`): neither may run script
const messageHtml = computed(() =>
  timeline.value.map((msg) => (msg.sender === "bot" ? sanitizeHtml(msg.text) : "")),
);

// Text input state for bottom input bar
// `v-model` gives a number for a number field
const textInputValue = ref<string | number>("");
const typedText = computed(() => String(textInputValue.value).trim());
// A question that already has a value (a default, or one the host set) starts from it
watch(activeQuestion, (question) => {
  const value = question?.value;
  textInputValue.value = typeof value === "string" || typeof value === "number" ? String(value) : "";
});
// Follows what is typed, and the interface direction while the field is empty.
const inputDirection = computed(() => contentDirection(typedText.value, direction.value));

// Active question component resolution
const activeQuestionRegistration = computed(() => {
  if (!activeQuestion.value) return undefined;
  return chatQuestionRegistry.get(activeQuestion.value.getType());
});

// The options tray: the question's registered input, shown in the footer
// A read-only question only asks to carry on, whatever its type
const readOnly = computed(() => !!activeQuestion.value?.isReadOnly);
const trayComponent = computed(() =>
  readOnly.value
    ? ChatInputContinue
    : (activeQuestionRegistration.value?.component ?? (isDateTimeQuestion(activeQuestion.value) ? ChatInputDate : undefined)),
);
// The composer is for typed answers only: text, comments and types without an input of their own
const showComposer = computed(
  () =>
    !!activeQuestion.value &&
    !readOnly.value &&
    !isDateTimeQuestion(activeQuestion.value) &&
    (!trayComponent.value || ["text", "comment"].includes(activeQuestion.value.getType())),
);
const showSkip = computed(
  () =>
    props.allowSkip && !!activeQuestion.value && !activeQuestion.value.isRequired && !isDisplayOnly(activeQuestion.value),
);
const showStart = computed(() => startButtonLabel.value !== null && !isTyping.value && !isCompleted.value);
const showFooter = computed(() => showStart.value || (!isCompleted.value && !!activeQuestion.value));
// Multi-line for comments and unregistered types; single line for text
const useTextarea = computed(() => activeQuestion.value?.getType() !== "text");

function handleTextSubmit() {
  if (!activeQuestion.value) return;
  const val = typedText.value;
  if (!val) return handleSkip();

  const currentQ = activeQuestion.value;
  submitAnswer(currentQ, val).then((success) => {
    if (success) {
      emit("answer", currentQ.name, val);
    }
  });
}

function handleSkip() {
  const question = activeQuestion.value;
  if (question && skipQuestion(question)) emit("skip", question.name);
}

function handleInlineSubmit(val: unknown) {
  if (!activeQuestion.value) return;
  const currentQ = activeQuestion.value;
  submitAnswer(currentQ, val).then((success) => {
    if (success && !isDisplayOnly(currentQ)) {
      emit("answer", currentQ.name, val);
    }
  });
}

// A chat that opens finished (`completed`) was completed before, and does not report it again
let reopened = props.completed;

// Watch completion to emit event
watch(isCompleted, (completed) => {
  if (completed && !reopened) {
    emit("complete", survey.value.data);
  }
});

// The result is read from its top, and whatever is said after it must not push that out of sight
const resultRef = ref<HTMLElement | null>(null);
watch(
  [resultRef, () => messages.value.length],
  () =>
    nextTick(() => {
      const stream = scrollContainerRef.value;
      if (!stream || !resultRef.value) return;
      stream.scrollTop += resultRef.value.getBoundingClientRect().top - stream.getBoundingClientRect().top - 12;
    }),
  { flush: "post" },
);

/**
 * Goes on to the form now in `model` (or `json`) below the conversation so far. Call it after that
 * form is loaded; the finished one's messages stay, with `result` under them.
 */
async function continueWith(previous: ChatContinuation = {}) {
  await nextTick();
  const at = past.value.length;
  const entry = (extra: Partial<PastEntry>, i: number): PastEntry => ({
    id: `past-${at}-${i}`,
    sender: "system",
    timestamp: Date.now(),
    text: "",
    ...extra,
    past: true,
  });
  past.value = [
    ...past.value,
    ...messages.value.map((msg, i) => entry({ ...msg, canEdit: false }, i)),
    ...(previous.result ? [entry({ result: previous.result }, messages.value.length)] : []),
    entry({ divider: previous.label ?? "" }, messages.value.length + 1),
  ];
  session.value = effectiveSurvey.value;
  reopened = false;
  next();
  nextTick(() => {
    const stream = scrollContainerRef.value;
    if (stream) stream.scrollTop = stream.scrollHeight;
  });
}

defineExpose({ continueWith });

function handleRestart() {
  reopened = false;
  restartChat();
  emit("restart");
}

onMounted(() => {
  start();
});
</script>

<template>
  <div
    class="survey-chat-container font-fb"
    :class="{ 'is-dark': isDark }"
    :dir="direction"
  >
    <!-- Header -->
    <header class="survey-chat-header border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md px-4 py-3 flex items-center justify-between shrink-0">
      <slot name="header" :persona="persona" :is-typing="isTyping">
        <div class="flex items-center gap-3">
          <div class="relative">
            <img
              v-if="persona?.avatarUrl"
              :src="persona.avatarUrl"
              :alt="persona?.name || 'Bot'"
              class="w-8 h-8 rounded-full object-cover ring-2 ring-blue-500/20"
            />
            <div
              v-else
              class="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-600 dark:text-blue-300 flex items-center justify-center font-semibold text-xs"
            >
              <Bot class="w-4 h-4" />
            </div>
            <span class="absolute bottom-0 end-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-white dark:border-slate-900 rounded-full"></span>
          </div>

          <div>
            <h3 class="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-tight">
              {{ persona?.name || survey.title || "Survey Assistant" }}
            </h3>
            <span class="text-[11px] text-slate-500 dark:text-slate-400">
              {{ isTyping ? t("typing") : t("online") }}
            </span>
          </div>
        </div>
      </slot>

      <div class="flex items-center gap-1">
        <slot name="header-actions">
          <button
            v-if="isCompleted"
            type="button"
            :title="t('restart')"
            :aria-label="t('restart')"
            class="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            @click="handleRestart"
          >
            <RefreshCw class="w-4 h-4" />
          </button>
        </slot>
      </div>
    </header>

    <div
      v-if="showProgress && progress.total > 0"
      class="survey-chat-progress flex shrink-0 items-center gap-3 px-4 py-2 border-b border-slate-200 dark:border-slate-800"
    >
      <div
        role="progressbar"
        class="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
        :aria-valuenow="progress.done"
        aria-valuemin="0"
        :aria-valuemax="progress.total"
        :aria-label="t('progress', { current: progress.done, total: progress.total })"
      >
        <div
          class="h-full rounded-full bg-blue-600 transition-[width] duration-300 ease-out motion-reduce:transition-none"
          :style="{ width: `${(progress.done / progress.total) * 100}%` }"
        ></div>
      </div>
      <span class="text-[11px] tabular-nums text-slate-600 dark:text-slate-300" aria-hidden="true">
        {{ t("progress", { current: progress.done, total: progress.total }) }}
      </span>
    </div>

    <!-- Message Stream -->
    <div
      ref="scrollContainerRef"
      class="survey-chat-stream flex-1 overflow-y-auto p-4 space-y-3.5 scroll-smooth"
    >
      <template v-for="(msg, idx) in timeline" :key="msg.id">
        <!-- Where the next form starts -->
        <div
          v-if="msg.divider !== undefined"
          class="survey-chat-divider flex items-center gap-3 py-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400"
          role="separator"
        >
          <span class="h-px flex-1 bg-slate-200 dark:bg-slate-700"></span>
          <span v-if="msg.divider" dir="auto">{{ msg.divider }}</span>
          <span class="h-px flex-1 bg-slate-200 dark:bg-slate-700"></span>
        </div>

        <!-- An earlier form's result, kept to read back: its buttons are off -->
        <div v-else-if="msg.result" class="survey-chat-past-result opacity-80" inert>
          <RenderResult
            :template-props="msg.result.template"
            :result="msg.result.answers"
            :variables="msg.result.variables"
            embedded
          />
        </div>

        <!-- A page of the survey starts: its title -->
        <div
          v-else-if="msg.pageName"
          class="survey-chat-page-title flex items-center gap-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
        >
          <span class="h-px flex-1 bg-slate-200 dark:bg-slate-700" aria-hidden="true"></span>
          <h4 dir="auto" class="survey-chat-html m-0 min-w-0 text-center break-words" v-html="messageHtml[idx]"></h4>
          <span class="h-px flex-1 bg-slate-200 dark:bg-slate-700" aria-hidden="true"></span>
        </div>

        <!-- Question hint (description) or option hint: a muted note, coloured by its tone, not a bubble -->
        <div
          v-else-if="msg.sender === 'bot' && msg.hint"
          class="flex items-start gap-1.5 w-fit max-w-[85%] text-[11px] leading-relaxed"
          :class="[
            msg.answerHint ? 'ml-auto -mt-2 pr-8.5' : 'pl-8.5 mr-auto',
            noteTones[msg.tone || 'default'].text,
          ]"
        >
          <component
            :is="noteTones[msg.tone || 'default'].icon"
            class="w-3.5 h-3.5 shrink-0 mt-px"
            :class="noteTones[msg.tone || 'default'].iconColor"
            aria-hidden="true"
          />
          <div
            dir="auto"
            class="survey-chat-html border-s-2 ps-2 break-words text-start"
            :class="noteTones[msg.tone || 'default'].border"
            v-html="messageHtml[idx]"
          ></div>
        </div>

        <!-- Bot Message Bubble -->
        <div
          v-else-if="msg.sender === 'bot'"
          dir="ltr"
          class="flex items-start gap-2.5 max-w-[85%] mr-auto"
        >
          <div class="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center text-[10px] shrink-0 mt-0.5">
            <Bot class="w-3.5 h-3.5" />
          </div>
          <div dir="auto" class="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-3.5 py-2.5 rounded-2xl rounded-tl-sm text-start min-w-0 text-xs leading-relaxed shadow-xs break-words">
            <div v-if="messageHtml[idx]" class="survey-chat-html" v-html="messageHtml[idx]"></div>
            <AttachmentImages v-if="msg.images?.length" :items="msg.images" :labelled="!!msg.files?.length" />
            <AttachmentFiles v-if="msg.files?.length" :items="msg.files" :labelled="!!msg.images?.length" />
          </div>
        </div>

        <!-- User Answer Bubble -->
        <div
          v-else-if="msg.sender === 'user'"
          dir="ltr"
          class="flex items-end justify-end gap-1.5 ml-auto max-w-[85%]"
        >
          <button
            v-if="msg.canEdit && !isCompleted"
            type="button"
            class="p-1 text-slate-400 hover:text-blue-500 rounded-full transition-colors opacity-70 hover:opacity-100 cursor-pointer"
            :title="t('editAnswer')"
            @click="editAnswer(idx - past.length)"
          >
            <Pencil class="w-3 h-3" />
          </button>

          <div dir="auto" class="bg-blue-600 text-white px-3.5 py-2 rounded-2xl rounded-tr-sm text-xs text-start shadow-xs break-words min-w-0">
            <span v-if="msg.skipped" class="italic opacity-80">{{ t("skipped") }}</span>
            <span v-else>{{ msg.renderedDisplayValue || msg.value }}</span>
          </div>

          <div class="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-300 flex items-center justify-center text-[10px] shrink-0 mb-0.5">
            <User class="w-3.5 h-3.5" />
          </div>
        </div>
      </template>

      <!-- Typing Indicator Dots -->
      <div v-if="isTyping" dir="ltr" class="flex items-center gap-2 max-w-[85%] mr-auto">
        <div class="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-500 flex items-center justify-center shrink-0">
          <Bot class="w-3.5 h-3.5" />
        </div>
        <div class="bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-2xl rounded-tl-sm flex items-center gap-1 shadow-xs">
          <span class="w-1.5 h-1.5 bg-slate-400 dark:bg-slate-500 rounded-full animate-bounce"></span>
          <span class="w-1.5 h-1.5 bg-slate-400 dark:bg-slate-500 rounded-full animate-bounce [animation-delay:0.2s]"></span>
          <span class="w-1.5 h-1.5 bg-slate-400 dark:bg-slate-500 rounded-full animate-bounce [animation-delay:0.4s]"></span>
        </div>
      </div>

      <!-- Error Message Notice -->
      <div v-if="errorMessage" class="flex items-center gap-2 text-rose-500 dark:text-rose-400 text-xs px-3 py-2 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-xl">
        <AlertCircle class="w-4 h-4 shrink-0" />
        <span>{{ errorMessage || t("invalidInput") }}</span>
      </div>

      <!-- The result of a finished survey: the chat's last message -->
      <div
        v-if="isCompleted && ($slots.result || (survey as any)?.resultTemplate)"
        ref="resultRef"
        dir="ltr"
        class="survey-chat-result flex items-start gap-2.5 has-[.survey-chat-result-body:empty]:hidden"
      >
        <div class="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0 mt-0.5">
          <Bot class="w-3.5 h-3.5" />
        </div>
        <div
          :dir="direction"
          class="survey-chat-result-body flex-1 min-w-0 rounded-2xl rounded-tl-sm border border-slate-200 dark:border-slate-800 p-2 text-start shadow-xs"
        ><slot name="result" :restart="handleRestart"><RenderResult
          :template-props="(survey as any).resultTemplate"
          :result="survey.data"
          :survey="survey"
          embedded
          @restart="handleRestart"
        /></slot></div>
      </div>
    </div>

    <!-- Footer: the options tray (the question's own input) above the composer -->
    <footer
      v-if="showFooter"
      class="survey-chat-bottom-bar border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0"
    >
      <!-- Start button: shown after the greeting when chatConfig.startButton is set -->
      <div v-if="showStart" class="p-3">
        <button
          type="button"
          class="group flex w-full min-h-12 items-center justify-center gap-2 rounded-2xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-md shadow-blue-600/25 transition-all hover:bg-blue-700 hover:shadow-lg active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
          @click="begin"
        >
          <span dir="auto">{{ startButtonLabel || t("start") }}</span>
          <ArrowRight class="h-4 w-4 transition-transform group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5" aria-hidden="true" />
        </button>
      </div>

      <div
        v-if="activeQuestion && trayComponent"
        dir="ltr"
        class="survey-chat-tray max-h-96 overflow-y-auto px-3 pb-1"
      >
        <component
          :is="trayComponent"
          :key="activeQuestion.name"
          :question="activeQuestion"
          @submit="handleInlineSubmit"
        />
      </div>

      <form v-if="showComposer" class="flex items-center gap-2 p-2.5" @submit.prevent="handleTextSubmit">
        <input
          v-if="!useTextarea"
          v-model="textInputValue"
          :type="(activeQuestion as any)?.inputType || 'text'"
          :step="(activeQuestion as any)?.step || 'any'"
          :placeholder="activeQuestion?.placeholder || t('typeYourAnswer')"
          class="flex-1 min-w-0 px-3.5 py-2 text-xs rounded-full bg-slate-100 dark:bg-slate-800 border-0 outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 transition-all"
          :dir="inputDirection"
        />

        <textarea
          v-else
          v-model="textInputValue"
          rows="1"
          :placeholder="activeQuestion?.placeholder || t('typeYourMessage')"
          class="flex-1 min-w-0 px-3.5 py-2 text-xs rounded-2xl bg-slate-100 dark:bg-slate-800 border-0 outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 resize-none transition-all"
          :dir="inputDirection"
          @keydown.enter.exact.prevent="handleTextSubmit"
        />

        <button
          type="submit"
          :disabled="!typedText && !!activeQuestion?.isRequired"
          class="p-2 rounded-full bg-blue-600 disabled:opacity-40 disabled:pointer-events-none text-white hover:bg-blue-700 transition-colors cursor-pointer shrink-0"
          :title="t('send')"
        >
          <Send class="w-3.5 h-3.5 rtl:rotate-180" />
        </button>
      </form>

      <div v-if="showSkip" class="flex justify-center px-3 pb-2">
        <button
          type="button"
          class="survey-chat-skip min-h-9 rounded-lg px-4 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
          @click="handleSkip"
        >
          {{ t("skip") }}
        </button>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.survey-chat-container {
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
  background-color: var(--color-formbilder-bg, #ffffff);
  color: var(--color-formbilder-text, #1e293b);
  border-radius: var(--radius-formbilder, 0.75rem);
  overflow: hidden;
}

/* Contained: a fixed or absolute element in the author's HTML stays inside its message */
.survey-chat-html {
  contain: content;
}

@container (max-width: 400px) {
  .survey-chat-header {
    padding: 0.5rem 0.75rem;
  }
}
</style>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from "vue";
import { type SurveyModel } from "survey-core";
import { useI18n } from "vue-i18n";
import useLocalI18n from "../composables/useLocalI18n";
import { chatSurvey } from "../locales";
import { useSurveyModel } from "../composables/useSurveyModel";
import localeDirection from "../utils/localeDirection";
import DOMPurify from "dompurify";
import PersianDateTimePicker from "./PersianDateTimePicker.vue";
import RenderResult from "./RenderResult.vue";
import { guideImageAltOf, guideImageOf } from "../utils/registerGuideImage";
import {
  AlertCircle,
  ArrowRight,
  Bot,
  Check,
  ChevronRight,
  Edit2,
  RotateCcw,
  Search,
  Send,
  User,
} from "lucide-vue-next";

export interface ChatSurveyProps {
  /** Survey JSON schema if creating a model internally. */
  json?: object;
  /** Existing SurveyModel instance. If provided, takes precedence over json. */
  model?: SurveyModel;
  /** Chat header title. Defaults to survey.title or localized default. */
  title?: string;
  /** Chat header subtitle / description. Defaults to survey.description. */
  description?: string;
  /** Display name of the bot. Defaults to localized "Survey Bot". */
  botName?: string;
  /** Bot avatar emoji or icon. Defaults to bot icon. */
  botAvatar?: string;
  /** Display name of the user. Defaults to localized "You". */
  userName?: string;
  /** User avatar emoji or icon. Defaults to user icon. */
  userAvatar?: string;
  /** Delay in milliseconds before bot asks the next question (typing simulation). */
  typingDelay?: number;
  /** Whether to show the top progress bar and question counter. */
  showProgressBar?: boolean;
  /** Whether users can edit previously submitted answers in the chat history. */
  allowEdit?: boolean;
  /** Whether to show a restart button in the header and completion view. */
  allowRestart?: boolean;
  /** Whether optional questions display a Skip button. */
  allowSkip?: boolean;
  /** Direction override ("ltr" | "rtl"). Defaults to locale direction. */
  dir?: "ltr" | "rtl";
}

const props = withDefaults(defineProps<ChatSurveyProps>(), {
  typingDelay: 200,
  showProgressBar: true,
  allowEdit: true,
  allowRestart: true,
  allowSkip: true,
});

const emit = defineEmits<{
  complete: [data: Record<string, unknown>, survey: SurveyModel];
  change: [data: Record<string, unknown>, question: any];
  answer: [question: any, value: any];
  restart: [];
  skip: [question: any];
  questionChange: [question: any];
}>();

const { t } = useLocalI18n(chatSurvey);
const { locale } = useI18n();

const internalSurvey = useSurveyModel(props.json ?? {});
const survey = computed<SurveyModel>(() => props.model ?? internalSurvey);

const direction = computed(() => props.dir ?? localeDirection(locale.value));

let purifier: ReturnType<typeof DOMPurify> | undefined;
function getPurifier() {
  if (purifier) return purifier;
  if (typeof window === "undefined") return undefined;
  purifier = DOMPurify(window);
  return purifier;
}

function sanitize(html: string | undefined | null): string {
  if (!html) return "";
  const p = getPurifier();
  return p ? p.sanitize(html) : html;
}

function isQuestionVisible(q: any): boolean {
  if (!q) return false;
  let curr: any = q;
  while (curr) {
    if (curr.isVisible === false) return false;
    curr = curr.parent;
  }
  return true;
}

export interface ChatMessage {
  id: string;
  sender: "bot" | "user";
  type: "question" | "answer" | "html" | "completion" | "greeting";
  text?: string;
  question?: any;
  questionName?: string;
  displayValue?: string;
  rawValue?: any;
  error?: string | null;
  timestamp: Date;
}

const messages = ref<ChatMessage[]>([]);
const activeQuestion = ref<any>(null);
const isTyping = ref(false);
// Set (to the label, "" for the default) while the start button holds the first question
const startLabel = ref<string | null>(null);
const isCompleted = ref(false);

// Local inputs for current active question
const inputText = ref("");
const selectedValues = ref<any[]>([]);
const otherText = ref("");
const searchQuery = ref("");
const currentError = ref<string | null>(null);

const chatScrollRef = ref<HTMLElement | null>(null);
const inputElRef = ref<HTMLInputElement | HTMLTextAreaElement | null>(null);

function scrollToBottom() {
  nextTick(() => {
    if (chatScrollRef.value) {
      if (typeof chatScrollRef.value.scrollTo === "function") {
        chatScrollRef.value.scrollTo({
          top: chatScrollRef.value.scrollHeight,
          behavior: "smooth",
        });
      } else {
        chatScrollRef.value.scrollTop = chatScrollRef.value.scrollHeight;
      }
    }
  });
}

const visibleQuestions = computed(() => {
  return survey.value.getAllQuestions().filter(isQuestionVisible);
});

const currentQuestionIndex = computed(() => {
  if (!activeQuestion.value) return visibleQuestions.value.length;
  const idx = visibleQuestions.value.findIndex(
    (q) => q.name === activeQuestion.value.name,
  );
  return idx >= 0 ? idx + 1 : visibleQuestions.value.length;
});

const progressPercent = computed(() => {
  if (isCompleted.value) return 100;
  const total = visibleQuestions.value.length;
  if (total === 0) return 100;
  return Math.min(100, Math.round(((currentQuestionIndex.value - 1) / total) * 100));
});

function initSurvey() {
  messages.value = [];
  isCompleted.value = false;
  activeQuestion.value = null;
  currentError.value = null;
  startLabel.value = null;

  // The survey's own greeting (`chatConfig.greeting`); `startButton` holds the first question until tapped
  const chatConfig = (
    survey.value as { chatConfig?: { greeting?: string; startButton?: boolean | string } | null }
  ).chatConfig;
  const greeting = chatConfig?.greeting;
  if (greeting) {
    messages.value.push({
      id: `bot-greeting-${Date.now()}`,
      sender: "bot",
      type: "greeting",
      text: greeting,
      timestamp: new Date(),
    });
    if (chatConfig?.startButton) {
      const label = chatConfig.startButton;
      startLabel.value = typeof label === "string" ? label : "";
      scrollToBottom();
      return;
    }
  }
  beginSurvey();
}

function beginSurvey() {
  startLabel.value = null;
  const firstQ = visibleQuestions.value[0];
  if (firstQ) {
    setActiveQuestion(firstQ);
  } else {
    finishSurvey();
  }
}

function setActiveQuestion(q: any) {
  activeQuestion.value = q;
  currentError.value = null;
  searchQuery.value = "";
  otherText.value = q.comment || "";

  const val = q.value;
  if (Array.isArray(val)) {
    selectedValues.value = [...val];
    inputText.value = "";
  } else if (val !== undefined && val !== null) {
    selectedValues.value = [val];
    inputText.value = String(val);
  } else {
    selectedValues.value = [];
    inputText.value = "";
  }

  // Push bot message for question if not already in messages
  const existingBotMsg = messages.value.find(
    (m) => m.sender === "bot" && m.questionName === q.name,
  );
  if (!existingBotMsg) {
    messages.value.push({
      id: `bot-q-${q.name}-${Date.now()}`,
      sender: "bot",
      type: q.getType() === "html" ? "html" : "question",
      question: q,
      questionName: q.name,
      timestamp: new Date(),
    });
  }

  scrollToBottom();
  emit("questionChange", q);
  nextTick(() => {
    inputElRef.value?.focus?.();
  });
}

function selectSingleOption(val: any, displayText?: string) {
  if (!activeQuestion.value) return;
  const q = activeQuestion.value;
  q.value = val;

  if (q.hasErrors(true)) {
    currentError.value = q.errors[0]?.text || t("errorRequired");
    return;
  }

  currentError.value = null;
  const display =
    displayText ||
    (q.displayValue !== undefined && q.displayValue !== null
      ? String(q.displayValue)
      : String(val));

  commitAnswer(val, display);
}

function toggleCheckboxOption(val: any) {
  const idx = selectedValues.value.indexOf(val);
  if (idx >= 0) {
    selectedValues.value.splice(idx, 1);
  } else {
    selectedValues.value.push(val);
  }
}

function submitMultipleOptions() {
  if (!activeQuestion.value) return;
  const q = activeQuestion.value;
  q.value = [...selectedValues.value];

  if (q.hasErrors(true)) {
    currentError.value = q.errors[0]?.text || t("errorRequired");
    return;
  }

  currentError.value = null;
  const display = q.displayValue
    ? String(q.displayValue)
    : selectedValues.value.join(", ");

  commitAnswer([...selectedValues.value], display);
}

function submitTextAnswer() {
  if (!activeQuestion.value) return;
  const q = activeQuestion.value;
  const text = inputText.value.trim();
  q.value = text || undefined;

  if (q.hasErrors(true)) {
    currentError.value = q.errors[0]?.text || t("errorRequired");
    return;
  }

  currentError.value = null;
  commitAnswer(text, text);
}

function submitOtherWithText(choiceVal: any) {
  if (!activeQuestion.value) return;
  const q = activeQuestion.value;
  q.value = choiceVal;
  if (otherText.value.trim()) {
    q.comment = otherText.value.trim();
  }

  if (q.hasErrors(true)) {
    currentError.value = q.errors[0]?.text || t("errorRequired");
    return;
  }

  currentError.value = null;
  const label = otherText.value.trim()
    ? `${t("otherPlaceholder")}: ${otherText.value.trim()}`
    : String(q.displayValue || choiceVal);

  commitAnswer(choiceVal, label);
}

function skipQuestion() {
  if (!activeQuestion.value) return;
  const q = activeQuestion.value;
  q.value = undefined;
  emit("skip", q);

  messages.value.push({
    id: `user-skip-${q.name}-${Date.now()}`,
    sender: "user",
    type: "answer",
    questionName: q.name,
    displayValue: t("skipped"),
    rawValue: undefined,
    timestamp: new Date(),
  });

  advanceToNextQuestion();
}

function continueHtmlQuestion() {
  advanceToNextQuestion();
}

function commitAnswer(rawVal: any, displayVal: string) {
  if (!activeQuestion.value) return;
  const q = activeQuestion.value;

  messages.value.push({
    id: `user-ans-${q.name}-${Date.now()}`,
    sender: "user",
    type: "answer",
    questionName: q.name,
    displayValue: displayVal,
    rawValue: rawVal,
    timestamp: new Date(),
  });

  emit("change", survey.value.data, q);
  emit("answer", q, rawVal);

  advanceToNextQuestion();
}

function advanceToNextQuestion() {
  const all = survey.value.getAllQuestions();
  const currentIdx = all.findIndex((q) => q.name === activeQuestion.value?.name);

  let nextQ = null;
  for (let i = currentIdx + 1; i < all.length; i++) {
    if (isQuestionVisible(all[i])) {
      nextQ = all[i];
      break;
    }
  }

  if (nextQ) {
    if (props.typingDelay > 0) {
      activeQuestion.value = null;
      isTyping.value = true;
      scrollToBottom();
      setTimeout(() => {
        isTyping.value = false;
        setActiveQuestion(nextQ);
      }, props.typingDelay);
    } else {
      setActiveQuestion(nextQ);
    }
  } else {
    finishSurvey();
  }
}

function finishSurvey() {
  if (props.typingDelay > 0) {
    activeQuestion.value = null;
    isTyping.value = true;
    scrollToBottom();
    setTimeout(() => {
      isTyping.value = false;
      survey.value.doComplete();
      isCompleted.value = true;
      messages.value.push({
        id: `bot-completed-${Date.now()}`,
        sender: "bot",
        type: "completion",
        timestamp: new Date(),
      });
      emit("complete", survey.value.data, survey.value);
      scrollToBottom();
    }, props.typingDelay);
  } else {
    activeQuestion.value = null;
    survey.value.doComplete();
    isCompleted.value = true;
    messages.value.push({
      id: `bot-completed-${Date.now()}`,
      sender: "bot",
      type: "completion",
      timestamp: new Date(),
    });
    emit("complete", survey.value.data, survey.value);
    scrollToBottom();
  }
}

function editAnswer(questionName: string) {
  if (!props.allowEdit || isCompleted.value) return;
  const q = survey.value.getQuestionByName(questionName);
  if (!q) return;

  const botMsgIdx = messages.value.findIndex(
    (m) => m.sender === "bot" && m.questionName === questionName,
  );
  if (botMsgIdx === -1) return;

  // Rewind messages to this question so user re-answers along current path
  messages.value = messages.value.slice(0, botMsgIdx + 1);
  setActiveQuestion(q);
}

function restart() {
  survey.value.clear(true, true);
  emit("restart");
  initSurvey();
}

watch(
  () => props.json,
  (newJson) => {
    if (!props.model && newJson) {
      internalSurvey.fromJSON(newJson);
      initSurvey();
    }
  },
  { deep: true },
);

onMounted(() => {
  initSurvey();
});

function getQuestionChoices(q: any) {
  if (q.visibleChoices) return q.visibleChoices;
  return [];
}

function getRatingChoices(q: any) {
  if (q.visibleRateValues && q.visibleRateValues.length > 0) {
    return q.visibleRateValues;
  }
  const max = q.rateMax || 5;
  const min = q.rateMin || 1;
  const step = q.rateStep || 1;
  const list = [];
  for (let i = min; i <= max; i += step) {
    list.push({ value: i, text: String(i) });
  }
  return list;
}

function filterChoices(choices: any[]) {
  if (!searchQuery.value.trim()) return choices;
  const q = searchQuery.value.trim().toLowerCase();
  return choices.filter((c) => {
    const text = (c.locText?.renderedHtml || c.text || String(c.value)).toLowerCase();
    return text.includes(q);
  });
}

function isDateTimeQuestion(q: any): boolean {
  if (!q) return false;
  if (q.getType?.() === "persian-datepicker") return true;
  const inputType = q.inputType;
  return (
    inputType === "date" ||
    inputType === "datetime-local" ||
    inputType === "datetime" ||
    inputType === "time"
  );
}

const TRAY_TYPES = new Set(["radiogroup", "dropdown", "boolean", "rating", "checkbox", "tagbox", "imagepicker", "html"]);

const trayVisible = computed(() => {
  const q = activeQuestion.value;
  return !!q && (TRAY_TYPES.has(q.getType()) || isDateTimeQuestion(q));
});
// The composer is for typed answers only; every other question answers through the tray
const showComposer = computed(() => !!activeQuestion.value && !trayVisible.value);
const composerPlaceholder = computed(() => {
  const q = activeQuestion.value;
  if (!q) return "";
  return q.placeholder || (q.getType() === "comment" ? t("commentPlaceholder") : t("placeholder"));
});
</script>

<template>
  <div
    class="flex h-full w-full flex-col bg-fb-shell text-fb-fg font-fb"
    :dir="direction"
  >
    <!-- Header -->
    <header
      class="flex shrink-0 items-center justify-between border-b border-fb-border bg-fb-surface px-3 sm:px-4 py-2.5 sm:py-3 shadow-xs gap-2"
    >
      <div class="flex items-center gap-2.5 sm:gap-3 min-w-0">
        <div
          class="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-fb-accent text-fb-accent-on shadow-xs overflow-hidden"
        >
          <span v-if="botAvatar" class="text-base sm:text-lg leading-none select-none">{{ botAvatar }}</span>
          <Bot v-else class="h-4.5 w-4.5 sm:h-5 sm:w-5" />
        </div>
        <div class="min-w-0">
          <h2 class="truncate text-xs sm:text-sm font-semibold text-fb-fg">
            {{ title || survey.title || t("title") }}
          </h2>
          <p
            v-if="description || survey.description || t('subtitle')"
            class="truncate text-[11px] sm:text-xs text-fb-fg-muted"
          >
            {{ description || survey.description || t("subtitle") }}
          </p>
        </div>
      </div>

      <div class="flex items-center gap-2 sm:gap-3 shrink-0">
        <!-- Progress counter -->
        <span
          v-if="showProgressBar && !isCompleted && visibleQuestions.length > 0"
          class="rounded-full bg-fb-surface-muted px-2 sm:px-2.5 py-0.5 sm:py-1 text-[11px] sm:text-xs font-medium text-fb-fg-secondary"
        >
          {{
            t("progress", {
              current: currentQuestionIndex,
              total: visibleQuestions.length,
            })
          }}
        </span>

        <!-- Restart button -->
        <button
          v-if="allowRestart"
          type="button"
          class="flex items-center gap-1.5 rounded-lg border border-fb-border bg-fb-surface px-2 sm:px-2.5 py-1 sm:py-1.5 text-xs font-medium text-fb-fg-secondary hover:bg-fb-surface-muted hover:text-fb-fg transition-colors cursor-pointer"
          :title="t('restart')"
          @click="restart"
        >
          <RotateCcw class="h-3.5 w-3.5" />
          <span class="hidden sm:inline">{{ t("restart") }}</span>
        </button>
      </div>
    </header>

    <!-- Progress bar -->
    <div
      v-if="showProgressBar"
      class="h-1 w-full bg-fb-surface-muted shrink-0 overflow-hidden"
    >
      <div
        class="h-full bg-fb-accent transition-all duration-300 ease-out"
        :style="{ width: `${progressPercent}%` }"
      />
    </div>

    <!-- Chat Messages Stream -->
    <main
      ref="chatScrollRef"
      class="flex-1 overflow-y-auto p-3 sm:p-6 space-y-4"
    >
      <div class="mx-auto max-w-2xl space-y-4">
        <template v-for="msg in messages" :key="msg.id">
          <!-- Bot Question / HTML Message -->
          <div
            v-if="msg.sender === 'bot' && (msg.type === 'question' || msg.type === 'html')"
            class="flex items-start gap-2.5 sm:gap-3"
          >
            <div
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-fb-accent/15 text-fb-accent mt-0.5 overflow-hidden"
            >
              <span v-if="botAvatar" class="text-sm leading-none select-none">{{ botAvatar }}</span>
              <Bot v-else class="h-4.5 w-4.5" />
            </div>

            <div class="flex-1 min-w-0">
              <div
                class="rounded-2xl rounded-ts-xs border border-fb-border bg-fb-surface-muted p-3.5 sm:p-4 shadow-xs"
              >
                <!-- Question Title & Badge -->
                <div class="flex items-start justify-between gap-2">
                  <div class="flex-1 min-w-0">
                    <div class="flex items-center gap-2 mb-1">
                      <span
                        v-if="msg.question?.isRequired"
                        class="text-xs font-semibold text-rose-500 shrink-0"
                        :title="t('required')"
                      >
                        * {{ t("required") }}
                      </span>
                    </div>
                    <div
                      class="text-xs sm:text-sm font-semibold text-fb-fg leading-relaxed break-words"
                      v-html="
                        sanitize(
                          msg.question?.locTitle?.renderedHtml ||
                            msg.question?.title ||
                            msg.question?.name,
                        )
                      "
                    />
                  </div>

                  <!-- Edit button on past question -->
                  <button
                    v-if="
                      allowEdit &&
                      activeQuestion?.name !== msg.questionName &&
                      !isCompleted
                    "
                    type="button"
                    class="rounded-md p-1 text-fb-fg-muted hover:text-fb-accent hover:bg-fb-surface transition-colors shrink-0 cursor-pointer"
                    :title="t('edit')"
                    @click="editAnswer(msg.questionName!)"
                  >
                    <Edit2 class="h-3.5 w-3.5" />
                  </button>
                </div>

                <!-- Description -->
                <p
                  v-if="
                    msg.question?.locDescription?.renderedHtml ||
                    msg.question?.description
                  "
                  class="mt-1 text-xs text-fb-fg-muted leading-normal break-words"
                  v-html="
                    sanitize(
                      msg.question?.locDescription?.renderedHtml ||
                        msg.question?.description,
                    )
                  "
                />

                <!-- Guide image -->
                <img
                  v-if="guideImageOf(msg.question)"
                  :src="guideImageOf(msg.question)"
                  :alt="guideImageAltOf(msg.question)"
                  loading="lazy"
                  class="mt-2.5 mx-auto block max-h-72 max-w-full rounded-lg object-contain"
                  @error="($event.target as HTMLElement).remove()"
                />
              </div>
            </div>
          </div>

          <!-- User Answer Message -->
          <div
            v-else-if="msg.sender === 'user'"
            class="flex items-start justify-end gap-2.5 sm:gap-3"
          >
            <div class="flex flex-col items-end max-w-[85%] sm:max-w-md min-w-0">
              <div
                class="rounded-2xl rounded-te-xs bg-fb-accent px-3.5 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-medium text-fb-accent-on shadow-xs break-words max-w-full"
              >
                {{ msg.displayValue }}
              </div>
              <span class="mt-1 text-[11px] text-fb-fg-muted">
                {{ userName || t("userName") }}
              </span>
            </div>

            <div
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-fb-surface-muted text-fb-fg-secondary mt-0.5 border border-fb-border overflow-hidden"
            >
              <span v-if="userAvatar" class="text-sm leading-none select-none">{{ userAvatar }}</span>
              <User v-else class="h-4.5 w-4.5" />
            </div>
          </div>

          <!-- Greeting -->
          <div v-else-if="msg.type === 'greeting'" class="flex items-start gap-2.5 sm:gap-3">
            <div
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-fb-accent/15 text-fb-accent mt-0.5 overflow-hidden"
            >
              <span v-if="botAvatar" class="text-sm leading-none select-none">{{ botAvatar }}</span>
              <Bot v-else class="h-4.5 w-4.5" />
            </div>
            <div
              class="flex-1 min-w-0 rounded-2xl rounded-ts-xs border border-fb-border bg-fb-surface-muted p-3.5 sm:p-4 shadow-xs text-sm sm:text-base text-fb-fg break-words"
              dir="auto"
            >
              {{ msg.text }}
            </div>
          </div>

          <!-- Completion Card -->
          <div
            v-else-if="msg.type === 'completion'"
            class="flex items-start gap-2.5 sm:gap-3"
          >
            <div
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-fb-accent text-fb-accent-on mt-0.5 shadow-xs overflow-hidden"
            >
              <span v-if="botAvatar" class="text-sm leading-none select-none">{{ botAvatar }}</span>
              <Bot v-else class="h-4.5 w-4.5" />
            </div>

            <div class="flex-1 min-w-0">
              <div
                class="rounded-2xl rounded-ts-xs border border-fb-border bg-fb-surface p-4 sm:p-5 shadow-xs space-y-4"
              >
                <div class="flex items-center gap-2 text-fb-accent">
                  <Check class="h-5 w-5" />
                  <h3 class="text-base font-bold text-fb-fg">
                    {{ t("completedTitle") }}
                  </h3>
                </div>

                <div
                  v-if="survey.completedHtml"
                  class="text-xs sm:text-sm text-fb-fg-secondary leading-relaxed break-words"
                  v-html="sanitize(survey.completedHtml)"
                />
                <p v-else class="text-xs sm:text-sm text-fb-fg-secondary leading-relaxed break-words">
                  {{ t("completedText") }}
                </p>

                <!-- Result Template (if configured) -->
                <div
                  v-if="survey.resultTemplate"
                  class="pt-3 border-t border-fb-border"
                >
                  <RenderResult
                    :result="survey.data"
                    :survey="survey"
                    @restart="restart"
                  />
                </div>

                <!-- Submitted Data Summary -->
                <div class="pt-3 border-t border-fb-border space-y-2">
                  <h4 class="text-xs font-semibold text-fb-fg uppercase tracking-wider">
                    {{ t("submittedData") }}
                  </h4>
                  <div
                    class="rounded-xl bg-fb-surface-muted p-3 text-xs font-mono text-fb-fg max-h-48 overflow-y-auto"
                  >
                    <pre class="whitespace-pre-wrap break-all">{{ JSON.stringify(survey.data, null, 2) }}</pre>
                  </div>
                </div>

                <!-- Restart Button -->
                <div v-if="allowRestart" class="flex justify-end pt-2">
                  <button
                    type="button"
                    class="flex items-center gap-1.5 rounded-xl border border-fb-border bg-fb-surface px-4 py-2 text-xs font-semibold text-fb-fg hover:bg-fb-surface-muted hover:border-fb-accent transition-all cursor-pointer"
                    @click="restart"
                  >
                    <RotateCcw class="h-3.5 w-3.5" />
                    <span>{{ t("restart") }}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </template>

        <!-- Typing Indicator -->
        <div v-if="isTyping" class="flex items-start gap-3">
          <div
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-fb-accent/15 text-fb-accent mt-0.5 overflow-hidden"
          >
            <span v-if="botAvatar" class="text-sm leading-none select-none">{{ botAvatar }}</span>
            <Bot v-else class="h-4.5 w-4.5" />
          </div>
          <div
            class="rounded-2xl rounded-ts-xs border border-fb-border bg-fb-surface-muted px-4 py-3 shadow-xs"
          >
            <div class="flex items-center gap-1.5">
              <span
                class="h-2 w-2 rounded-full bg-fb-fg-muted animate-bounce"
                style="animation-delay: 0ms"
              />
              <span
                class="h-2 w-2 rounded-full bg-fb-fg-muted animate-bounce"
                style="animation-delay: 150ms"
              />
              <span
                class="h-2 w-2 rounded-full bg-fb-fg-muted animate-bounce"
                style="animation-delay: 300ms"
              />
            </div>
          </div>
        </div>
      </div>
    </main>

    <!-- Start button: after the greeting when chatConfig.startButton is set -->
    <footer v-if="startLabel !== null && !isCompleted" class="shrink-0 border-t border-fb-border bg-fb-surface">
      <div class="mx-auto max-w-2xl px-3 sm:px-6 py-3">
        <button
          type="button"
          class="mx-auto flex w-full min-h-12 items-center justify-center gap-2 rounded-2xl bg-fb-accent px-6 text-sm sm:text-base font-semibold text-fb-accent-on shadow-md transition hover:opacity-90 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fb-accent"
          @click="beginSurvey"
        >
          <span dir="auto">{{ startLabel || t("start") }}</span>
          <ArrowRight class="h-4.5 w-4.5 rtl:rotate-180" />
        </button>
      </div>
    </footer>

    <!-- Footer: the active question's options tray above the composer -->
    <footer
      v-if="!isCompleted && activeQuestion"
      class="shrink-0 border-t border-fb-border bg-fb-surface"
    >
      <div class="mx-auto max-w-2xl">
        <div
          v-if="activeQuestion && trayVisible"
          :key="activeQuestion.name"
          class="max-h-[45vh] overflow-y-auto space-y-3 px-3 sm:px-6 pt-3"
        >
          <!-- 1. Single-choice: Radiogroup -->
          <div
            v-if="activeQuestion?.getType() === 'radiogroup'"
            class="flex flex-col gap-2"
            role="radiogroup"
          >
            <button
              v-for="c in getQuestionChoices(activeQuestion)"
              :key="c.value"
              type="button"
              class="w-full rounded-2xl border-2 border-fb-border bg-fb-surface px-4 sm:px-5 py-3 min-h-12 text-center text-sm sm:text-base text-fb-fg transition-all hover:border-fb-accent hover:bg-fb-accent-soft/30 hover:shadow-xs flex items-center justify-center group cursor-pointer gap-3"
              :class="
                activeQuestion.value === c.value
                  ? 'border-fb-accent bg-fb-accent-soft ring-1 ring-fb-accent text-fb-fg font-medium'
                  : ''
              "
              @click="selectSingleOption(c.value, c.locText?.renderedHtml || c.text)"
            >
              <span
                class="break-words min-w-0 text-center"
                v-html="sanitize(c.locText?.renderedHtml || c.text || String(c.value))"
              />
              <span
                class="h-4 w-4 shrink-0 rounded-full border border-fb-border flex items-center justify-center group-hover:border-fb-accent"
                :class="
                  activeQuestion.value === c.value
                    ? 'border-fb-accent bg-fb-accent'
                    : ''
                "
              >
                <span
                  v-if="activeQuestion.value === c.value"
                  class="h-1.5 w-1.5 rounded-full bg-white"
                />
              </span>
            </button>

            <!-- 'Other' text input if needed -->
            <div
              v-if="
                activeQuestion.hasOther &&
                activeQuestion.value === (activeQuestion.otherItem?.value ?? 'other')
              "
              class="mt-2 flex gap-2"
            >
              <input
                v-model="otherText"
                type="text"
                class="flex-1 min-w-0 rounded-xl border border-fb-border bg-fb-surface px-3 py-2 text-xs sm:text-sm text-fb-fg focus:border-fb-accent focus:outline-none"
                :placeholder="t('otherPlaceholder')"
                @keydown.enter.prevent="submitOtherWithText(activeQuestion.value)"
              />
              <button
                type="button"
                class="rounded-xl bg-fb-accent px-3.5 sm:px-4 py-2 text-xs font-medium text-fb-accent-on hover:opacity-90 shrink-0 cursor-pointer"
                @click="submitOtherWithText(activeQuestion.value)"
              >
                {{ t("confirm") }}
              </button>
            </div>
          </div>

          <!-- 2. Single-choice: Dropdown -->
          <div
            v-else-if="activeQuestion?.getType() === 'dropdown'"
            class="space-y-2"
          >
            <!-- Search input if choices > 6 -->
            <div
              v-if="getQuestionChoices(activeQuestion).length > 6"
              class="relative mb-2"
            >
              <Search
                class="absolute start-3 top-2.5 h-4 w-4 text-fb-fg-muted"
              />
              <input
                v-model="searchQuery"
                type="text"
                class="w-full rounded-xl border border-fb-border bg-fb-surface ps-9 pe-3 py-2 text-xs text-fb-fg focus:border-fb-accent focus:outline-none"
                :placeholder="t('searchPlaceholder')"
              />
            </div>

            <div
              class="flex flex-col gap-1.5 max-h-56 overflow-y-auto pe-1"
            >
              <button
                v-for="c in filterChoices(getQuestionChoices(activeQuestion))"
                :key="c.value"
                type="button"
                class="w-full rounded-2xl border-2 border-fb-border bg-fb-surface px-4 sm:px-5 py-3 min-h-12 text-center text-sm sm:text-base text-fb-fg transition-all hover:border-fb-accent hover:bg-fb-accent-soft/30 hover:shadow-xs flex items-center justify-center cursor-pointer gap-3"
                :class="
                  activeQuestion.value === c.value
                    ? 'border-fb-accent bg-fb-accent-soft ring-1 ring-fb-accent text-fb-fg font-medium'
                    : ''
                "
                @click="selectSingleOption(c.value, c.locText?.renderedHtml || c.text)"
              >
                <span
                  class="break-words min-w-0 text-center"
                  v-html="sanitize(c.locText?.renderedHtml || c.text || String(c.value))"
                />
                <Check
                  v-if="activeQuestion.value === c.value"
                  class="h-4 w-4 shrink-0 text-fb-accent"
                />
              </button>

              <p
                v-if="filterChoices(getQuestionChoices(activeQuestion)).length === 0"
                class="py-3 text-center text-xs text-fb-fg-muted"
              >
                {{ t("noOptionsFound") }}
              </p>
            </div>
          </div>

          <!-- 3. Boolean (Yes / No) -->
          <div
            v-else-if="activeQuestion?.getType() === 'boolean'"
            class="grid grid-cols-2 gap-2 sm:gap-3"
          >
            <button
              type="button"
              class="rounded-2xl border-2 border-fb-border bg-fb-surface px-4 sm:px-5 py-3.5 min-h-14 text-center text-sm sm:text-base font-semibold text-fb-fg transition-all hover:border-fb-accent hover:bg-fb-accent-soft/30 hover:shadow-xs cursor-pointer break-words"
              :class="
                activeQuestion.value ===
                (activeQuestion.valueTrue !== undefined
                  ? activeQuestion.valueTrue
                  : true)
                  ? 'border-fb-accent bg-fb-accent-soft ring-1 ring-fb-accent'
                  : ''
              "
              @click="
                selectSingleOption(
                  activeQuestion.valueTrue !== undefined
                    ? activeQuestion.valueTrue
                    : true,
                  activeQuestion.locLabelTrue?.renderedHtml ||
                    activeQuestion.labelTrue ||
                    t('yes'),
                )
              "
            >
              <span
                v-html="
                  sanitize(
                    activeQuestion.locLabelTrue?.renderedHtml ||
                      activeQuestion.labelTrue ||
                      t('yes'),
                  )
                "
              />
            </button>
            <button
              type="button"
              class="rounded-2xl border-2 border-fb-border bg-fb-surface px-4 sm:px-5 py-3.5 min-h-14 text-center text-sm sm:text-base font-semibold text-fb-fg transition-all hover:border-fb-accent hover:bg-fb-accent-soft/30 hover:shadow-xs cursor-pointer break-words"
              :class="
                activeQuestion.value ===
                (activeQuestion.valueFalse !== undefined
                  ? activeQuestion.valueFalse
                  : false)
                  ? 'border-fb-accent bg-fb-accent-soft ring-1 ring-fb-accent'
                  : ''
              "
              @click="
                selectSingleOption(
                  activeQuestion.valueFalse !== undefined
                    ? activeQuestion.valueFalse
                    : false,
                  activeQuestion.locLabelFalse?.renderedHtml ||
                    activeQuestion.labelFalse ||
                    t('no'),
                )
              "
            >
              <span
                v-html="
                  sanitize(
                    activeQuestion.locLabelFalse?.renderedHtml ||
                      activeQuestion.labelFalse ||
                      t('no'),
                  )
                "
              />
            </button>
          </div>

          <!-- 4. Rating -->
          <div
            v-else-if="activeQuestion?.getType() === 'rating'"
            class="space-y-2"
          >
            <div class="flex flex-wrap justify-center gap-1.5 sm:gap-2">
              <button
                v-for="r in getRatingChoices(activeQuestion)"
                :key="r.value"
                type="button"
                class="flex h-12 min-w-12 sm:h-14 sm:min-w-14 items-center justify-center rounded-2xl border-2 border-fb-border bg-fb-surface px-3 text-sm sm:text-base font-semibold text-fb-fg transition-all hover:border-fb-accent hover:bg-fb-accent-soft/30 hover:shadow-xs cursor-pointer shrink-0"
                :class="
                  activeQuestion.value === r.value
                    ? 'border-fb-accent bg-fb-accent text-fb-accent-on shadow-xs'
                    : ''
                "
                @click="selectSingleOption(r.value, r.locText?.renderedHtml || r.text || String(r.value))"
              >
                {{ r.locText?.renderedHtml || r.text || r.value }}
              </button>
            </div>
          </div>

          <!-- 5. Multiple-choice: Checkbox / Tagbox -->
          <div
            v-else-if="
              activeQuestion?.getType() === 'checkbox' ||
              activeQuestion?.getType() === 'tagbox'
            "
            class="space-y-3"
          >
            <p class="text-xs text-fb-fg-muted">
              {{ t("selectMultiple") }}
            </p>
            <div class="flex flex-col gap-2">
              <button
                v-for="c in getQuestionChoices(activeQuestion)"
                :key="c.value"
                type="button"
                class="w-full rounded-2xl border-2 border-fb-border bg-fb-surface px-4 sm:px-5 py-3 min-h-12 text-center text-sm sm:text-base text-fb-fg transition-all hover:border-fb-accent hover:bg-fb-accent-soft/30 hover:shadow-xs flex items-center justify-center cursor-pointer gap-3"
                :class="
                  selectedValues.includes(c.value)
                    ? 'border-fb-accent bg-fb-accent-soft ring-1 ring-fb-accent text-fb-fg font-medium'
                    : ''
                "
                @click="toggleCheckboxOption(c.value)"
              >
                <span
                  class="break-words min-w-0 text-center"
                  v-html="sanitize(c.locText?.renderedHtml || c.text || String(c.value))"
                />
                <span
                  class="h-4 w-4 shrink-0 rounded-md border border-fb-border flex items-center justify-center transition-colors"
                  :class="
                    selectedValues.includes(c.value)
                      ? 'border-fb-accent bg-fb-accent text-fb-accent-on'
                      : ''
                  "
                >
                  <Check
                    v-if="selectedValues.includes(c.value)"
                    class="h-3 w-3"
                  />
                </span>
              </button>
            </div>

            <!-- Confirm button -->
            <div class="flex items-center justify-end pt-2">
              <button
                type="button"
                class="w-full min-h-12 justify-center rounded-2xl bg-fb-accent px-6 py-3 text-sm font-semibold text-fb-accent-on hover:opacity-90 shadow-md transition-opacity cursor-pointer flex items-center gap-2"
                @click="submitMultipleOptions"
              >
                <Check class="h-3.5 w-3.5" />
                <span>
                  {{ t("confirm") }}
                  <template v-if="selectedValues.length > 0">
                    ({{ selectedValues.length }} {{ t("selected") }})
                  </template>
                </span>
              </button>
            </div>
          </div>

          <!-- 6. ImagePicker -->
          <div
            v-else-if="activeQuestion?.getType() === 'imagepicker'"
            class="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3 justify-items-center"
          >
            <button
              v-for="c in getQuestionChoices(activeQuestion)"
              :key="c.value"
              type="button"
              class="flex flex-col items-center overflow-hidden rounded-xl border border-fb-border bg-fb-surface p-2 text-center transition-all hover:border-fb-accent hover:shadow-xs cursor-pointer"
              :class="
                activeQuestion.value === c.value
                  ? 'border-fb-accent ring-2 ring-fb-accent'
                  : ''
              "
              @click="selectSingleOption(c.value, c.locText?.renderedHtml || c.text)"
            >
              <img
                v-if="c.imageLink"
                :src="c.imageLink"
                :alt="c.text || String(c.value)"
                class="h-20 sm:h-24 w-full rounded-lg object-cover mb-1.5 sm:mb-2"
              />
              <span class="text-xs font-medium text-fb-fg break-words line-clamp-2">
                {{ c.locText?.renderedHtml || c.text || c.value }}
              </span>
            </button>
          </div>

          <!-- 7. Persian Date Picker (or date/time inputs) -->
          <div
            v-else-if="isDateTimeQuestion(activeQuestion)"
            class="space-y-3"
          >
            <PersianDateTimePicker
              v-model="inputText"
              :question="activeQuestion"
              @change="(val: string) => (inputText = val)"
            />
            <div class="flex justify-end">
              <button
                type="button"
                class="rounded-xl bg-fb-accent px-4 py-2 text-xs font-semibold text-fb-accent-on hover:opacity-90 shadow-xs cursor-pointer"
                @click="submitTextAnswer"
              >
                {{ t("confirm") }}
              </button>
            </div>
          </div>

          <!-- 9. HTML display question -->
          <div
            v-else-if="activeQuestion?.getType() === 'html'"
            class="space-y-3"
          >
            <div
              class="text-xs sm:text-sm leading-relaxed text-fb-fg break-words"
              v-html="sanitize(activeQuestion?.html)"
            />
            <div class="flex justify-end pt-2">
              <button
                type="button"
                class="flex items-center gap-1.5 rounded-xl bg-fb-accent px-4 py-2 text-xs font-semibold text-fb-accent-on hover:opacity-90 shadow-xs cursor-pointer"
                @click="continueHtmlQuestion"
              >
                <span>{{ t("continue") }}</span>
                <ChevronRight class="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div class="space-y-2 px-3 sm:px-6 py-3">
        <!-- Validation Error Message -->
        <div
          v-if="currentError"
          class="flex items-center gap-1.5 text-xs text-rose-500 font-medium pt-1"
        >
          <AlertCircle class="h-3.5 w-3.5 shrink-0" />
          <span class="break-words">{{ currentError }}</span>
        </div>

          <form v-if="showComposer" class="flex items-end gap-2" @submit.prevent="submitTextAnswer">
            <textarea
              v-if="activeQuestion?.getType() === 'comment'"
              ref="inputElRef"
              v-model="inputText"
              rows="2"
              class="flex-1 min-w-0 resize-none rounded-xl border border-fb-border bg-fb-surface px-3.5 py-2 text-xs sm:text-sm text-fb-fg focus:border-fb-accent focus:outline-none"
              :placeholder="composerPlaceholder"
              @keydown.enter.exact.prevent="submitTextAnswer"
            />
            <input
              v-else
              ref="inputElRef"
              v-model="inputText"
              :type="activeQuestion?.inputType || 'text'"
              class="flex-1 min-w-0 rounded-xl border border-fb-border bg-fb-surface px-3.5 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm text-fb-fg focus:border-fb-accent focus:outline-none"
              :placeholder="composerPlaceholder"
              :aria-invalid="!!currentError"
              @keydown.enter.prevent="submitTextAnswer"
            />
            <button
              type="submit"
                            class="flex h-9 sm:h-10 items-center justify-center rounded-xl bg-fb-accent px-3.5 sm:px-4 text-fb-accent-on hover:opacity-90 shadow-xs transition-opacity cursor-pointer shrink-0"
              :title="t('send')"
            >
              <Send class="h-4 w-4 rtl:rotate-180" />
            </button>
          </form>

        <!-- Skip Option for Optional Questions -->
        <div
          v-if="allowSkip && !activeQuestion?.isRequired"
          class="flex items-center justify-between pt-1 text-xs text-fb-fg-muted"
        >
          <span>{{ t("optional") }}</span>
          <button
            type="button"
            class="text-xs font-medium text-fb-fg-secondary hover:text-fb-accent transition-colors cursor-pointer"
            @click="skipQuestion"
          >
            {{ t("skip") }}
          </button>
        </div>
        </div>
      </div>
    </footer>
  </div>
</template>

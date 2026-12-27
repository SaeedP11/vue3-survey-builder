import { ref, computed, getCurrentScope, nextTick, onScopeDispose, shallowRef, toRaw, type Ref } from "vue";
import {
  Model,
  type Question,
  type QuestionHtmlModel,
  type QuestionImageModel,
  type QuestionSelectBase,
  type SurveyModel,
} from "survey-core";
import type { ChatMessage, SurveyChatOptions } from "../types/chat";
import { chatQuestionRegistry } from "../components/chat/registry";
import { selectedOptionHintItems } from "../utils/registerOptionHints";
import { normalizeTone } from "../utils/tones";
import { attachmentFilesOf } from "../utils/attachmentFiles";
import { attachmentImagesOf, type AttachmentImageItem } from "../utils/registerAttachments";

const escapeText = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");

const takesNoInput = (question: Question): boolean => (question as unknown as { hasInput?: boolean }).hasInput === false;

/** A question the chat shows but does not ask: HTML, an image, an expression, a chart, or a read-only one. */
export const isDisplayOnly = (question: Question): boolean => takesNoInput(question) || question.isReadOnly;

/** The HTML of a question's bubble: its title, or what a display-only question shows. */
function questionHtml(question: Question): string {
  const title = question.locTitle?.renderedHtml || question.title || question.name;
  switch (question.getType()) {
    case "html":
      return (question as QuestionHtmlModel).locHtml.renderedHtml ?? "";
    case "image":
      return question.locTitle.isEmpty ? "" : title;
    case "expression":
      return `${title}: ${escapeText(String(question.displayValue ?? ""))}`;
    default:
      // A read-only question (a calculated field, say) is told, not asked
      return question.isReadOnly && !takesNoInput(question) && !question.isEmpty()
        ? `${title}: ${escapeText(String(question.displayValue ?? ""))}`
        : title;
  }
}

/** The picture an image question shows, as a bubble's image. */
function shownImage(question: Question): AttachmentImageItem[] {
  if (question.getType() !== "image") return [];
  const { imageLink, altText } = question as QuestionImageModel;
  return imageLink ? [{ sources: [imageLink], alt: altText ?? "", caption: "" }] : [];
}

/** The browser's storage; undefined where there is none or the page may not use it. */
function browserStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

export function useSurveyChat(
  surveyInput: SurveyModel | Ref<SurveyModel> | object,
  options: SurveyChatOptions = {},
  externalScrollContainerRef?: Ref<HTMLElement | null>,
) {
  const surveyModel = computed<SurveyModel>(() => {
    // A model a host keeps in `ref()` comes as a deep proxy, through which SurveyJS's own components
    // would re-render each other without end
    const raw = toRaw("value" in surveyInput ? surveyInput.value : surveyInput);
    if (raw instanceof Model) {
      return raw;
    }
    return new Model(raw);
  });

  const messages = ref<ChatMessage[]>([]);
  const activeQuestion = shallowRef<Question | null>(null);
  const isTyping = ref<boolean>(false);
  const isCompleted = ref<boolean>(false);
  const scrollContainerRef = externalScrollContainerRef || ref<HTMLElement | null>(null);
  const errorMessage = ref<string | null>(null);
  // Label of the start button while the chat waits for it (`""` = the locale's default label)
  const startButtonLabel = ref<string | null>(null);

  // The questions a saved session had already gone through, in order; `start` replays them once
  let resumed: string[] = [];
  // `completed` is how the chat opens; a restart asks everything again
  let restarted = false;
  const store = options.persistKey ? browserStorage() : undefined;
  const dataKey = options.persistKey ?? "";
  const passedKey = `${dataKey}:passed`;

  if (store) {
    try {
      const saved = store.getItem(dataKey);
      if (saved) {
        surveyModel.value.data = JSON.parse(saved);
        resumed = JSON.parse(store.getItem(passedKey) ?? "[]");
      }
    } catch {
      // Ignore localStorage parse errors
    }
  }

  function saveProgress(): void {
    try {
      store?.setItem(dataKey, JSON.stringify(surveyModel.value.data));
      store?.setItem(passedKey, JSON.stringify([...passedNames()]));
    } catch {
      // Ignore quota errors
    }
  }

  function clearProgress(): void {
    try {
      store?.removeItem(dataKey);
      store?.removeItem(passedKey);
    } catch {
      // Ignore
    }
  }

  function scrollToBottom() {
    nextTick(() => {
      if (scrollContainerRef.value) {
        scrollContainerRef.value.scrollTop = scrollContainerRef.value.scrollHeight;
      }
    });
  }

  // Each bot turn takes a number; a turn that is still "typing" when a newer one
  // starts (an edit, a restart) or the chat unmounts says nothing.
  let turn = 0;
  if (getCurrentScope()) onScopeDispose(() => turn++);

  /** Shows the typing dots for the persona's delay; false when the chat has moved on meanwhile. */
  async function typing(): Promise<boolean> {
    const own = ++turn;
    const delay = options.persona?.typingSpeedMs ?? 300;
    isTyping.value = delay > 0;
    if (delay > 0) {
      scrollToBottom();
      await new Promise((resolve) => setTimeout(resolve, delay));
      if (own !== turn) return false;
      isTyping.value = false;
    }
    return true;
  }

  function addBotMessage(text: string): void {
    messages.value.push({
      id: `bot-msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      sender: "bot",
      timestamp: Date.now(),
      text,
    });
    scrollToBottom();
  }

  async function pushBotMessage(text: string): Promise<boolean> {
    if (!(await typing())) return false;
    addBotMessage(text);
    return true;
  }

  /** The title of the question's page, once, where a survey of several pages goes on to it. */
  function addPageTitle(question: Question): void {
    const survey = surveyModel.value;
    const page = survey.pages.find((p) => p === question.page);
    if (!page?.title || !survey.showPageTitles || survey.visiblePageCount < 2) return;
    if (messages.value.filter((m) => m.pageName).at(-1)?.pageName === page.name) return;
    messages.value.push({
      id: `bot-page-${page.name}-${Date.now()}`,
      sender: "bot",
      timestamp: Date.now(),
      text: page.locTitle.renderedHtml || page.title,
      pageName: page.name,
    });
  }

  function addBotQuestion(question: Question): void {
    addPageTitle(question);
    const questionDescription = question.locDescription?.renderedHtml || question.description;

    messages.value.push({
      id: `bot-q-${question.name}-${Date.now()}`,
      sender: "bot",
      timestamp: Date.now(),
      text: questionHtml(question),
      questionName: question.name,
      questionType: question.getType(),
      images: [...shownImage(question), ...attachmentImagesOf(question)],
      files: attachmentFilesOf(question),
    });

    if (questionDescription) {
      messages.value.push({
        id: `bot-desc-${question.name}-${Date.now()}`,
        sender: "bot",
        timestamp: Date.now(),
        text: questionDescription,
        hint: true,
        tone: normalizeTone((question as { descriptionTone?: unknown }).descriptionTone),
      });
    }
  }

  async function pushBotQuestion(question: Question): Promise<void> {
    if (!(await typing())) return;
    addBotQuestion(question);
    activeQuestion.value = question;
    scrollToBottom();
  }

  /** The questions the chat has asked and got past: every one it shows but the active one. */
  function passedNames(): Set<string> {
    const names = messages.value.flatMap((m) => (m.sender === "bot" && m.questionName ? [m.questionName] : []));
    return new Set(names.filter((name) => name !== activeQuestion.value?.name));
  }

  /** How many of the questions that take an answer are done; the total follows the survey's conditions. */
  const progress = computed(() => {
    const passed = passedNames();
    const names = surveyModel.value.getAllQuestions(true).filter((q) => !isDisplayOnly(q)).map((q) => q.name);
    return { done: isCompleted.value ? names.length : names.filter((n) => passed.has(n)).length, total: names.length };
  });

  function advanceToNextQuestion(): void {
    if (isCompleted.value) return;

    // Get all currently visible questions based on expressions & visibleIf
    const visibleQuestions = surveyModel.value.getAllQuestions(true);

    // Locate the first one not gone through yet
    const passed = passedNames();
    const nextQ = visibleQuestions.find((q) => !passed.has(q.name));

    if (nextQ) {
      pushBotQuestion(nextQ);
    } else {
      finishSurvey();
    }
  }

  /** The user's answer as a bubble, and the hints of the options picked as notes under it. */
  function addAnswer(question: Question, value: unknown): void {
    messages.value.push({
      id: `user-ans-${question.name}-${Date.now()}`,
      sender: "user",
      timestamp: Date.now(),
      value,
      renderedDisplayValue: chatQuestionRegistry.formatValue(value, question),
      questionName: question.name,
      questionType: question.getType(),
      canEdit: options.allowEditPastAnswers ?? true,
    });

    if ("visibleChoices" in question) {
      for (const hint of selectedOptionHintItems(question as QuestionSelectBase)) {
        messages.value.push({
          id: `bot-hint-${question.name}-${Date.now()}-${messages.value.length}`,
          sender: "bot",
          timestamp: Date.now(),
          text: escapeText(hint.text),
          hint: true,
          answerHint: true,
          tone: hint.tone,
        });
      }
    }
  }

  function addSkipped(question: Question): void {
    messages.value.push({
      id: `user-skip-${question.name}-${Date.now()}`,
      sender: "user",
      timestamp: Date.now(),
      questionName: question.name,
      questionType: question.getType(),
      canEdit: options.allowEditPastAnswers ?? true,
      skipped: true,
    });
  }

  /** Leaves the question just dealt with and moves on to the next. */
  function leaveQuestion(): void {
    activeQuestion.value = null;
    saveProgress();
    scrollToBottom();
    advanceToNextQuestion();
  }

  /** Answers the question. For one that only shows something (HTML, an image, a chart) this just moves on. */
  async function submitAnswer(question: Question, value: unknown): Promise<boolean> {
    errorMessage.value = null;

    if (!isDisplayOnly(question)) {
      question.value = value;

      if (question.hasErrors(true)) {
        const err = question.errors[0]?.text || "Invalid answer";
        errorMessage.value = err;
        scrollToBottom();
        return false;
      }

      addAnswer(question, value);
    }

    leaveQuestion();
    return true;
  }

  /** Leaves a question that is not required without an answer; false for a required one. */
  function skipQuestion(question: Question): boolean {
    if (question.isRequired) return false;
    errorMessage.value = null;
    question.clearValue();
    addSkipped(question);
    leaveQuestion();
    return true;
  }

  function editAnswer(targetMessageIndex: number): void {
    if (options.allowEditPastAnswers === false) return;

    const targetMsg = messages.value[targetMessageIndex];
    if (!targetMsg || targetMsg.sender !== "user" || !targetMsg.questionName) return;

    const question = surveyModel.value.getQuestionByName(targetMsg.questionName);
    if (!question) return;

    // Truncate message stream from the question's prompt onwards
    // Find the bot message that introduced this question
    const botMsgIndex = messages.value.findIndex(
      (m) => m.sender === "bot" && m.questionName === targetMsg.questionName,
    );

    const cutIndex = botMsgIndex !== -1 ? botMsgIndex : targetMessageIndex;
    messages.value = messages.value.slice(0, cutIndex);

    // Clear saved value from survey model so dependencies update
    question.clearValue();
    errorMessage.value = null;
    activeQuestion.value = null;
    saveProgress();

    // Re-present this question
    pushBotQuestion(question);
  }

  function finishSurvey(): void {
    if (isCompleted.value) return;
    isCompleted.value = true;
    activeQuestion.value = null;

    surveyModel.value.completeLastPage();

    clearProgress();

    const completedText = surveyModel.value.completedHtml;
    // `showCompletedPage: false` drops the closing message here as it does on SurveyJS's completed page
    if (completedText && surveyModel.value.showCompletedPage) {
      pushBotMessage(completedText);
    }
  }

  /** Starts over on another survey, or the same model holding another form; the caller keeps what was said. */
  function next(): void {
    restarted = true;
    resumed = [];
    start(false);
  }

  function start(withPersonaGreeting = true): void {
    turn++;
    isTyping.value = false;
    messages.value = [];
    isCompleted.value = false;
    activeQuestion.value = null;
    errorMessage.value = null;
    startButtonLabel.value = null;

    // The survey's own greeting (`chatConfig.greeting` in its JSON) wins over the host's persona
    const chatConfig = (
      surveyModel.value as { chatConfig?: { greeting?: string; startButton?: boolean | string } | null }
    ).chatConfig;
    const greeting = chatConfig?.greeting || (withPersonaGreeting ? options.persona?.greeting : undefined);
    // `chatConfig.startButton` (`true` or a label) holds the first question until the user taps it
    const startButton = greeting ? chatConfig?.startButton : undefined;
    if (options.completed && !restarted) {
      if (greeting) addBotMessage(greeting);
      for (const question of surveyModel.value.getAllQuestions(true)) showAnswered(question);
      isCompleted.value = true;
    } else if (resumed.length) {
      if (greeting) addBotMessage(greeting);
      replay(resumed);
      resumed = [];
      advanceToNextQuestion();
    } else if (greeting) {
      pushBotMessage(greeting).then((said) => {
        if (!said) return;
        if (startButton) {
          startButtonLabel.value = typeof startButton === "string" ? startButton : "";
          scrollToBottom();
        } else {
          advanceToNextQuestion();
        }
      });
    } else {
      advanceToNextQuestion();
    }
  }

  /** Puts a saved session's questions and answers back, up to the first one it had not reached. */
  function replay(names: string[]): void {
    for (const question of surveyModel.value.getAllQuestions(true)) {
      if (!names.includes(question.name)) return;
      if (!isDisplayOnly(question) && question.isEmpty() && question.isRequired) return;
      showAnswered(question);
    }
  }

  /** A question the chat is done with: its bubble, then the answer or that it was skipped. */
  function showAnswered(question: Question): void {
    addBotQuestion(question);
    if (isDisplayOnly(question)) return;
    if (question.isEmpty()) addSkipped(question);
    else addAnswer(question, question.value);
  }

  function begin(): void {
    if (startButtonLabel.value === null) return;
    startButtonLabel.value = null;
    advanceToNextQuestion();
  }

  function restart(): void {
    restarted = true;
    surveyModel.value.clear();
    clearProgress();
    start();
  }

  return {
    survey: surveyModel,
    messages,
    activeQuestion,
    isTyping,
    isCompleted,
    errorMessage,
    scrollContainerRef,
    startButtonLabel,
    progress,
    begin,
    start,
    next,
    restart,
    submitAnswer,
    skipQuestion,
    editAnswer,
    scrollToBottom,
  };
}

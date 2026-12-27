import type { SurveyResultProps } from ".";
import type { Question, SurveyModel } from "survey-core";
import type { Component } from "vue";
import type { Tone } from "../utils/tones";

export type MessageSender = "bot" | "user" | "system";

export interface ChatMessage {
  id: string;
  sender: MessageSender;
  timestamp: number;
  /** A bot message's text is HTML as the form's author wrote it, not sanitized: sanitize it before `v-html`. */
  text?: string;
  /** A question's description: rendered as a muted hint note, not a bot bubble */
  hint?: boolean;
  /** A hint of the option the user picked: shown under their answer bubble. */
  answerHint?: boolean;
  /** The message is the title (`text`) of the survey page with this name, shown where its questions start. */
  pageName?: string;
  /** The colour of a hint note; absent for the default look. */
  tone?: Tone | "";
  /** The question's attachment image, shown in its bubble: what to load it from, in order */
  files?: { sources: (string | (() => Promise<string | undefined | null>))[]; name: string; size: number; caption: string }[];
  images?: { sources: (string | (() => Promise<string | undefined | null>))[]; alt: string; caption: string }[];
  questionName?: string;
  questionType?: string;
  value?: unknown;
  renderedDisplayValue?: string;
  canEdit?: boolean;
  /** The user skipped the question: there is no answer to show. */
  skipped?: boolean;
}

export interface ChatBotPersona {
  name?: string;
  /**
   * The bot's picture, in the header and beside its messages: an image's address, or an icon's name
   * (`lucide:heart-pulse`) for the `icon` the host gives to `provideIconPicker`. A robot stands in for either.
   */
  avatarUrl?: string;
  greeting?: string;
  typingSpeedMs?: number;
}

export interface SurveyChatOptions {
  persona?: ChatBotPersona;
  autoAdvanceOnSelect?: boolean;
  allowEditPastAnswers?: boolean;
  persistKey?: string;
  /** Start on an already finished survey, showing its answers. */
  completed?: boolean;
}

export type ChatPlacement = "inline" | "bottom-bar" | "modal";

export interface ChatQuestionComponentProps<T extends Question = Question> {
  question: T;
  isInline?: boolean;
}

export interface ChatQuestionRegistration {
  component: Component;
  placement: ChatPlacement;
  formatHistoryDisplay?: (value: unknown, question: Question) => string;
}

/** The props of `SurveyChat`. */
export interface SurveyChatProps {
  /** The survey's JSON; the chat builds the model and keeps it in the app's language and theme. */
  json?: object;
  /** A model the host built. It wins over `json`, and its language and theme stay the host's. */
  model?: SurveyModel;
  persona?: ChatBotPersona;
  autoAdvanceOnSelect?: boolean;
  allowEditPastAnswers?: boolean;
  /** Whether a question that is not required has a Skip button (the default). */
  allowSkip?: boolean;
  /** Shows how many of the survey's questions are done, as a count and a bar. */
  showProgress?: boolean;
  /** Keeps the answers in `localStorage` under this key, so a reload carries on where the user was. */
  persistKey?: string;
  /**
   * Opens a survey that was already finished: the model's answers as a conversation, then the result.
   * `complete` is not emitted for it. Read once, when the chat is created.
   */
  completed?: boolean;
  direction?: "ltr" | "rtl";
}

/** A finished result kept in the conversation when the chat goes on to another form. */
export interface ChatPastResult {
  template: SurveyResultProps;
  answers: Record<string, unknown>;
  /** What the template's conditions could read besides the answers. */
  variables?: Record<string, unknown>;
}

/** What `SurveyChat.continueWith` keeps above the next form's questions. */
export interface ChatContinuation {
  /** Names the next form on the line that separates it from what came before. */
  label?: string;
  /** The finished form's result; it stays in the conversation with its buttons turned off. */
  result?: ChatPastResult;
}

/** The props of `ChatSurvey`, another name for `SurveyChat`. */
export type ChatSurveyProps = SurveyChatProps;

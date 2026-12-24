import type { Question } from "survey-core";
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
}

export interface ChatBotPersona {
  name?: string;
  avatarUrl?: string;
  greeting?: string;
  typingSpeedMs?: number;
}

export interface SurveyChatOptions {
  persona?: ChatBotPersona;
  autoAdvanceOnSelect?: boolean;
  allowEditPastAnswers?: boolean;
  persistKey?: string;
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

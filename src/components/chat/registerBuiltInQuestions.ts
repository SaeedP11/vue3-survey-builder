import type { Question, QuestionBooleanModel } from "survey-core";
import { chatQuestionRegistry } from "./registry";
import ChatInputRadio from "./questions/ChatInputRadio.vue";
import ChatInputCheckbox from "./questions/ChatInputCheckbox.vue";
import ChatInputBoolean from "./questions/ChatInputBoolean.vue";
import ChatInputRating from "./questions/ChatInputRating.vue";
import ChatInputDropdown from "./questions/ChatInputDropdown.vue";
import ChatInputFile from "./questions/ChatInputFile.vue";
import ChatInputSignature from "./questions/ChatInputSignature.vue";
import ChatInputMatrix from "./questions/ChatInputMatrix.vue";
import ChatInputRanking from "./questions/ChatInputRanking.vue";
import ChatInputImagePicker from "./questions/ChatInputImagePicker.vue";
import ChatInputContinue from "./questions/ChatInputContinue.vue";
import ChatInputNative from "./questions/ChatInputNative.vue";
import ChatWidgetAdapter from "./questions/ChatWidgetAdapter.vue";

const HISTORY_STRINGS = {
  en: { signed: "✍️ Signed", oneFile: "📎 1 file", file: "file" },
  fa: { signed: "✍️ امضا شد", oneFile: "📎 ۱ فایل", file: "فایل" },
};
const historyStrings = (question: Question) =>
  String((question?.survey as { locale?: string } | undefined)?.locale ?? "").startsWith("fa") ? HISTORY_STRINGS.fa : HISTORY_STRINGS.en;

/** The choice texts of a multi-select answer, never the stored keys; a dash for none */
function formatChoices(val: unknown, question: Question, separator = ", "): string {
  const values = Array.isArray(val) ? val : val == null || val === "" ? [] : [val];
  if (!values.length) return "—";
  const choices = (question as { visibleChoices?: { value: unknown; text?: string }[] }).visibleChoices ?? [];
  const other = (question as { otherItem?: { value: unknown } }).otherItem?.value;
  return values
    .map((v) => (v === other && question.comment) || choices.find((c) => c.value === v)?.text || String(v))
    .join(separator);
}

/** An answer with parts (a table, a panel, several fields) on one line, by the titles SurveyJS shows. */
function formatParts(val: unknown): string {
  if (val === null || val === undefined || val === "") return "—";
  if (Array.isArray(val)) return val.map(formatParts).join(" | ") || "—";
  if (typeof val !== "object") return String(val);
  const parts = Object.entries(val).map(([key, part]) =>
    part !== null && typeof part === "object" ? `${key} (${formatParts(part)})` : `${key}: ${formatParts(part)}`,
  );
  return parts.join(", ") || "—";
}

let registered = false;

export function registerBuiltInChatQuestions(): void {
  if (registered) return;
  registered = true;

  // Single choice
  chatQuestionRegistry.register("radiogroup", {
    component: ChatInputRadio,
    placement: "inline",
  });
  chatQuestionRegistry.register("boolean", {
    component: ChatInputBoolean,
    placement: "inline",
    formatHistoryDisplay: (val, question) => {
      const q = question as QuestionBooleanModel;
      return val === q.getValueTrue() ? q.labelTrue || "Yes" : q.labelFalse || "No";
    },
  });

  // Multiple choice
  chatQuestionRegistry.register("checkbox", {
    component: ChatInputCheckbox,
    placement: "inline",
    formatHistoryDisplay: formatChoices,
  });
  chatQuestionRegistry.register("tagbox", {
    component: ChatInputCheckbox,
    placement: "inline",
    formatHistoryDisplay: formatChoices,
  });

  // Scales & Ratings
  chatQuestionRegistry.register("rating", {
    component: ChatInputRating,
    placement: "inline",
    formatHistoryDisplay: (val) => `⭐ ${val}`,
  });

  // Dropdowns & Async
  chatQuestionRegistry.register("dropdown", {
    component: ChatInputDropdown,
    placement: "inline",
  });

  // Rich inputs
  chatQuestionRegistry.register("file", {
    component: ChatInputFile,
    placement: "inline",
    formatHistoryDisplay: (val, question) => {
      const strings = historyStrings(question);
      if (Array.isArray(val)) {
        return val.map((f: any) => `📎 ${f.name || strings.file}`).join(", ");
      }
      return strings.oneFile;
    },
  });
  chatQuestionRegistry.register("signaturepad", {
    component: ChatInputSignature,
    placement: "inline",
    formatHistoryDisplay: (_val, question) => historyStrings(question).signed,
  });
  chatQuestionRegistry.register("signature", {
    component: ChatInputSignature,
    placement: "inline",
    formatHistoryDisplay: (_val, question) => historyStrings(question).signed,
  });

  // Tabular & Structural
  chatQuestionRegistry.register("matrix", {
    component: ChatInputMatrix,
    placement: "inline",
    formatHistoryDisplay: (_val, question) => formatParts(question.displayValue),
  });

  // Drawn by SurveyJS: questions with parts, and the README's async dropdown
  for (const type of ["matrixdropdown", "matrixdynamic", "multipletext", "paneldynamic"]) {
    chatQuestionRegistry.register(type, {
      component: ChatInputNative,
      placement: "inline",
      formatHistoryDisplay: (_val, question) => formatParts(question.displayValue),
    });
  }
  chatQuestionRegistry.register("asyncdropdown", {
    component: ChatInputNative,
    placement: "inline",
  });

  // Read in their bubble, nothing to answer
  for (const type of ["html", "image", "expression"]) {
    chatQuestionRegistry.register(type, {
      component: ChatInputContinue,
      placement: "inline",
    });
  }

  // Ordering & Visuals
  chatQuestionRegistry.register("ranking", {
    component: ChatInputRanking,
    placement: "inline",
    formatHistoryDisplay: (val, question) => formatChoices(val, question, " → "),
  });
  chatQuestionRegistry.register("imagepicker", {
    component: ChatInputImagePicker,
    placement: "inline",
    formatHistoryDisplay: (val, question) => formatChoices(val, question),
  });

  // Custom Widgets & Gauges
  const widgetTypes = [
    "chart",
    "chartquestion",
    "radialgauge",
    "radial",
    "bulletchart",
    "bullet",
    "donutgauge",
    "donut",
    "linearhealthgauge",
    "linear",
    "temperaturegauge",
    "temperature",
    "verticalthermometer",
    "thermometer",
    "segmentedpills",
    "pills",
    "scorecard",
    "score",
  ];

  for (const wType of widgetTypes) {
    chatQuestionRegistry.register(wType, {
      component: ChatWidgetAdapter,
      placement: "inline",
    });
  }
}

// Auto-register built-in question types on module load
registerBuiltInChatQuestions();


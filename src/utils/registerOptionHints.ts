import { Helpers, QuestionSelectBase, Serializer } from "survey-core";
import { mostSevereTone, normalizeTone, type Tone } from "./tones";

export interface OptionHint {
  text: string;
  /** The hint's colour, "" for the default look. */
  tone: Tone | "";
}

/**
 * The hints of the options a respondent has picked in a choice question
 * (radio group, checkboxes, dropdown, tag box), in the order of the choices.
 * An option without a hint adds nothing.
 */
export function selectedOptionHintItems(question: QuestionSelectBase): OptionHint[] {
  const value = question.value;
  if (value === undefined || value === null || value === "") return [];
  const picked = Array.isArray(value) ? value : [value];
  const hints: OptionHint[] = [];
  for (const item of question.visibleChoices) {
    const { hint, hintTone } = item as { hint?: unknown; hintTone?: unknown };
    const text = String(hint ?? "").trim();
    if (text && picked.some((v) => Helpers.isTwoValueEquals(v, item.value))) {
      hints.push({ text, tone: normalizeTone(hintTone) });
    }
  }
  return hints;
}

/** The texts of {@link selectedOptionHintItems}. */
export function selectedOptionHints(question: QuestionSelectBase): string[] {
  return selectedOptionHintItems(question).map((h) => h.text);
}

type HintedQuestion = QuestionSelectBase & { __optionHints?: boolean };

/** Shows the picked options' hints under the question, with its own description. */
function attachHints(question: HintedQuestion): void {
  if (question.__optionHints) return;
  question.__optionHints = true;

  const description = question.locDescription;
  const previous = description.onGetTextCallback;
  description.onGetTextCallback = (text, nonProcessed) => {
    const own = previous ? previous(text, nonProcessed) : text;
    return [own, ...selectedOptionHints(question)].filter(Boolean).join(" ");
  };

  // SurveyJS shows a description only when the question's own one is set
  let shownTone: Tone | "" = "";
  const refresh = () => {
    const hints = selectedOptionHintItems(question);
    question.hasDescription = !!question.description || hints.length > 0;
    description.strChanged();
    // the description's colour follows the hints shown (see registerDescriptionTones)
    const tone = mostSevereTone(hints.map((h) => h.tone));
    if (tone !== shownTone) {
      shownTone = tone;
      question.updateElementCss(true);
    }
  };
  question.registerPropertyChangedHandlers(["value"], refresh, "optionHints");
  refresh();
}

let registered = false;

/**
 * Gives every choice a `hint`, a short note shown under the question while
 * that option is picked ("if yes: refer to a nutrition counsellor"). The
 * designer edits it in each choice's panel. Idempotent, so both entries can
 * call it.
 */
export default function registerOptionHints(): void {
  if (registered) return;
  registered = true;

  Serializer.addProperty("itemvalue", {
    name: "hint",
    displayName: "Hint",
    type: "text",
    isSerializable: true,
  });

  const proto = QuestionSelectBase.prototype as unknown as {
    onSurveyLoad: () => void;
  };
  const onSurveyLoad = proto.onSurveyLoad;
  proto.onSurveyLoad = function (this: HintedQuestion) {
    onSurveyLoad.call(this);
    attachHints(this);
  };
}

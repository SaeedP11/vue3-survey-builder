import { ref } from "vue";
import type { ItemValue, QuestionSelectBase } from "survey-core";

/** The "Other" item of a choice question in the chat: its text goes where the survey keeps it (a comment, or the answer itself). */
export default function useOtherChoice(question: QuestionSelectBase) {
  const otherText = ref<string>(question.otherValue ?? "");

  const isOther = (item: ItemValue): boolean => question.showOtherItem && item === question.otherItem;

  /** Sets `value`, which holds the "Other" item, with the text typed; returns the question's value to submit. */
  function setOther(value: unknown): unknown {
    question.value = value;
    question.otherValue = otherText.value.trim();
    return question.value;
  }

  return { otherText, isOther, setOther };
}

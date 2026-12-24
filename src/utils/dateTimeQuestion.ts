import type { Question } from "survey-core";
import { formatJalaaliDate, pad2, parseDateOrDateTime, toPersianDigits } from "./jalaali";

const DATE_TIME_INPUTS = ["date", "datetime-local", "datetime", "time"];

/** Whether the question is a text question answered with the date and time picker. */
export function isDateTimeQuestion(question: unknown): boolean {
  return DATE_TIME_INPUTS.includes((question as { inputType?: string } | null | undefined)?.inputType ?? "");
}

/** A stored date or time as the picker shows it: always Jalali, whichever calendar it is stored in. */
export function displayDateTime(value: unknown, mode: string, persianDigits: boolean): string {
  if (!value) return "";
  const parsed = parseDateOrDateTime(value);
  if (!parsed) return String(value);
  const date = formatJalaaliDate(parsed.jy, parsed.jm, parsed.jd);
  const time = `${pad2(parsed.hour)}:${pad2(parsed.minute)}`;
  const text = mode === "time" ? time : mode.startsWith("datetime") ? `${date} ${time}` : date;
  return persianDigits ? toPersianDigits(text) : text;
}

/** A date question's answer as text, in the survey's language. */
export function formatDateTimeAnswer(value: unknown, question: Question): string {
  const locale = (question.survey as { locale?: string } | null)?.locale ?? "";
  return displayDateTime(value, (question as unknown as { inputType: string }).inputType, locale.startsWith("fa"));
}

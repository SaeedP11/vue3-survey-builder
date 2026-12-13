import { surveyLocalization } from "survey-core";

export type TextDirection = "ltr" | "rtl";

// For locales whose SurveyJS pack is not loaded, so it has not registered a direction.
const RTL_LANGUAGES = new Set(["ar", "ckb", "dv", "fa", "he", "ku", "ps", "sd", "ug", "ur", "yi"]);

/** The text direction of a locale such as `fa`, `en` or `fa-IR`. */
export default function localeDirection(locale: string): TextDirection {
  const registered = surveyLocalization.localeDirections[locale];
  if (registered === "rtl" || registered === "ltr") return registered;
  const language = locale.split(/[-_]/)[0].toLowerCase();
  return RTL_LANGUAGES.has(language) ? "rtl" : "ltr";
}

const STRONG_RTL = /[֐-ࣿיִ-﷿ﹰ-﻿]/;
const STRONG_LTR = /[A-Za-zÀ-ɏͰ-ϿЀ-ӿ]/;

/**
 * The direction typed text reads in, from its first strong character; `fallback` while it holds
 * none (empty, or digits and punctuation alone), so a placeholder sits on the interface's side.
 */
export function contentDirection(text: string | undefined, fallback: TextDirection): TextDirection {
  for (const char of text ?? "") {
    if (STRONG_RTL.test(char)) return "rtl";
    if (STRONG_LTR.test(char)) return "ltr";
  }
  return fallback;
}

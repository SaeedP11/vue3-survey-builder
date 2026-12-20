import { editorLocalization } from "survey-creator-core";
import "./surveyProperties";

editorLocalization.getLocale("en").pe.repetition = "Does the survey repeat?";
editorLocalization.getLocale("fa").pe.repetition = "آیا نظرسنجی تکرار می‌شود؟";

// The designer's labels for the colour of descriptions and option hints
// (see registerDescriptionTones): the property names, and the tones where
// SurveyJS has no label of its own.
const toneStrings = {
  en: { descriptionTone: "Description color", hintTone: "Hint color", pv: { info: "Info", success: "Success", warning: "Warning", danger: "Danger", none: "None" } },
  fa: { descriptionTone: "رنگ توضیحات", hintTone: "رنگ راهنما", pv: { info: "اطلاعات", success: "موفقیت", warning: "هشدار", danger: "خطر", none: "بدون رنگ" } },
} as const;
for (const code of ["en", "fa"] as const) {
  const locale = editorLocalization.getLocale(code) as Record<string, any>;
  locale.pe.descriptionTone = toneStrings[code].descriptionTone;
  locale.pe.hintTone = toneStrings[code].hintTone;
  // SurveyJS's own labels for a value ("none", "warning"...) stay as they are
  const pv = (locale.pv ??= {});
  for (const [value, label] of Object.entries(toneStrings[code].pv)) pv[value] ??= label;
}

// The designer's labels for the guide image of a question (see registerGuideImage)
editorLocalization.getLocale("en").pe.guideImage = "Guide image";
editorLocalization.getLocale("en").pe.guideImageAlt = "Guide image description";
editorLocalization.getLocale("fa").pe.guideImage = "تصویر راهنما";
editorLocalization.getLocale("fa").pe.guideImageAlt = "توضیح تصویر راهنما";

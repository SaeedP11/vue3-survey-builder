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

// The designer's labels for the attachment image of a question (see registerAttachments)
editorLocalization.getLocale("en").pe.attachmentImage = "Attachment image";
editorLocalization.getLocale("en").pe.tabs.attachments = "Images & files";
editorLocalization.getLocale("en").pe.attachments = "Attachments";
editorLocalization.getLocale("en").pe.attachmentImageAlt = "Attachment image description";
editorLocalization.getLocale("fa").pe.attachmentImage = "تصویر پیوست";
editorLocalization.getLocale("fa").pe.tabs.attachments = "تصاویر و فایل‌ها";
editorLocalization.getLocale("fa").pe.attachments = "پیوست‌ها";
editorLocalization.getLocale("fa").pe.attachmentImageAlt = "توضیح تصویر پیوست";

// Labels of the form's own properties and the option hint, which SurveyJS's language packs lack
// (see surveyProperties and registerOptionHints).
const ownStrings = {
  en: { mode: "Presentation Mode", eligibilityExpression: "Eligibility rule", icon: "Icon", hint: "Hint", pv: { simple: "Simple", chat: "Chat" } },
  fa: { mode: "حالت نمایش", eligibilityExpression: "قانون واجد شرایط بودن", icon: "آیکون", hint: "راهنما", pv: { simple: "ساده", chat: "گفتگو" } },
} as const;
for (const code of ["en", "fa"] as const) {
  const locale = editorLocalization.getLocale(code) as Record<string, any>;
  for (const key of ["mode", "eligibilityExpression", "icon", "hint"] as const) {
    locale.pe[key] = ownStrings[code][key];
  }
  const pv = (locale.pv ??= {});
  for (const [value, label] of Object.entries(ownStrings[code].pv)) pv[value] ??= label;
}

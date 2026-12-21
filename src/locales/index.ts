import surveyResultEditorEn from "./en/surveyResultEditor.json";
import recurringSurveyEn from "./en/recurringSurvey.json";
import surveyResultEn from "./en/surveyResult.json";
import generalEn from "./en/general.json";
import chartQuestionEn from "./en/chartQuestion.json";
import chatEn from "./en/chat.json";
import dateTimePickerEn from "./en/dateTimePicker.json";
import chatSurveyEn from "./en/chatSurvey.json";
import guideGalleryEn from "./en/guideGallery.json";

import surveyResultEditorFa from "./fa/surveyResultEditor.json";
import recurringSurveyFa from "./fa/recurringSurvey.json";
import surveyResultFa from "./fa/surveyResult.json";
import generalFa from "./fa/general.json";
import chartQuestionFa from "./fa/chartQuestion.json";
import chatFa from "./fa/chat.json";
import dateTimePickerFa from "./fa/dateTimePicker.json";
import chatSurveyFa from "./fa/chatSurvey.json";
import guideGalleryFa from "./fa/guideGallery.json";

export const general = {
  en: generalEn,
  fa: generalFa,
};

export const surveyResult = {
  en: {
    ...general.en,
    ...surveyResultEn,
  },
  fa: {
    ...general.fa,
    ...surveyResultFa,
  },
};

export const surveyResultEditor = {
  en: {
    ...surveyResult.en,
    ...surveyResultEditorEn,
  },
  fa: {
    ...surveyResult.fa,
    ...surveyResultEditorFa,
  },
};

export const recurringSurvey = {
  en: {
    ...general.en,
    ...recurringSurveyEn,
  },
  fa: {
    ...general.fa,
    ...recurringSurveyFa,
  },
};

export const chartQuestion = {
  en: chartQuestionEn,
  fa: chartQuestionFa,
};

export const chat = {
  en: {
    ...general.en,
    ...chatEn,
  },
  fa: {
    ...general.fa,
    ...chatFa,
  },
};

export const dateTimePicker = {
  en: {
    ...general.en,
    ...dateTimePickerEn,
  },
  fa: {
    ...general.fa,
    ...dateTimePickerFa,
  },
};

export const chatSurvey = {
  en: {
    ...general.en,
    ...chatSurveyEn,
  },
  fa: {
    ...general.fa,
    ...chatSurveyFa,
  },
};

export const guideGallery = {
  en: guideGalleryEn,
  fa: guideGalleryFa,
};

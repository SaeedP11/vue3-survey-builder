/**
 * The respondent's entry, `vue3-survey-builder/runtime`: what showing and
 * filling in a survey needs, without the designer. The full entry pulls in
 * survey-creator-core and its stylesheet (~450 KB and ~120 KB brotli), which a
 * page that only renders a survey never uses. Its styles are
 * `vue3-survey-builder/runtime.css`.
 *
 * Both entries share one copy of the chart question, so an app that imports
 * both registers it once.
 */
import registerChartQuestion from "./utils/registerChartQuestion";
import registerOptionHints from "./utils/registerOptionHints";
import registerDescriptionTones from "./utils/registerDescriptionTones";
import registerGuideImage from "./utils/registerGuideImage";
import { patchSurveyComponents } from "./utils/patchSurveyComponents";
import registerPersianDatePicker from "./utils/registerPersianDatePicker";
import useScrollToError from "./composables/useScrollToError";
import "./utils/surveyProperties";
import RenderResult from "./components/RenderResult.vue";
import SurveyResult from "./components/templates/SurveyResult.vue";
import SurveyChat from "./components/chat/SurveyChat.vue";
import SurveyChatWidget from "./components/chat/SurveyChatWidget.vue";
import SurveyChatModal from "./components/chat/SurveyChatModal.vue";
import SurveyChatInline from "./components/chat/SurveyChatInline.vue";
import { useSurveyChat } from "./composables/useSurveyChat";
import { chatQuestionRegistry } from "./components/chat/registry";
import PersianDateTimePicker from "./components/PersianDateTimePicker.vue";

const ChatSurvey = SurveyChat;

registerChartQuestion();
registerOptionHints();
registerDescriptionTones();
registerGuideImage();
patchSurveyComponents();
registerPersianDatePicker();

import "survey-core/survey-core.css";
// The host's --color-formbilder-* variables, mapped onto SurveyJS's.
import "./styles/sv-creator-bridge.css";

export { SurveyComponent } from "survey-vue3-ui";
export * from "./composables/useSurveyModel.ts";
export * from "survey-core";

export { setGuideImageResolver } from "./utils/registerGuideImage.ts";
export type { GuideImageResolver } from "./utils/registerGuideImage.ts";
export { provideIconPicker } from "./provider/iconPickerKey.ts";
export type { IconPickerConfig } from "./provider/iconPickerKey.ts";
export { provideResultDialogs } from "./provider/resultDialogsKey.ts";
export type { ResultDialog } from "./provider/resultDialogsKey.ts";
export { provideSurveyResultTemplate } from "./provider/surveyResultTemplateKey.ts";

export type {
  AsyncDropdownHandlers,
  ChatSurveyProps,
  ItemType,
  ResultAction,
  ResultActionIcon,
  ResultActionType,
  ResultActionVariant,
  ResultBlock,
  ResultAppearance,
  ResultBlockStyle,
  ResultBlockType,
  ResultImage,
  ResultImagePlacement,
  ScoreDisplayVariant,
  SurveyAiAssitantConfig,
  SurveyResultProps,
  TableRow,
  TemplateDefinition,
  ChatBotPersona,
  ChatMessage,
  SurveyChatOptions,
  ChatPlacement,
  ChatQuestionComponentProps,
  ChatQuestionRegistration,
} from "./types";

export {
  ChartItemValue,
  QuestionChartModel,
  type ChartType,
} from "./utils/registerChartQuestion";

export {
  ChatSurvey,
  PersianDateTimePicker,
  RenderResult,
  SurveyResult,
  SurveyChat,
  SurveyChatWidget,
  SurveyChatModal,
  SurveyChatInline,
  useSurveyChat,
  chatQuestionRegistry,
  registerPersianDatePicker,
  useScrollToError,
};

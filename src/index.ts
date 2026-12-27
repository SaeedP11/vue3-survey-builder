import SurveyResultEditorModal from "./components/SurveyResultEditorModal.vue";
import registerAdvancedTextInput from "./utils/registerAdvancedTextInput";
import SurveyResultEditor from "./components/SurveyResultEditor.vue";
import registerAsyncDropdown from "./utils/registerAsyncDropdown";
import registerCustomLogic from "./utils/registerCustomLogic";
import useScrollToError from "./composables/useScrollToError";
import { SurveySchemaPrompt } from "./utils/prefixPrompts";
import FormBuilder from "./components/FormBuilder.vue";
import RenderResult from "./components/RenderResult.vue";
import SurveyResult from "./components/templates/SurveyResult.vue";
import registerChartQuestion from "./utils/registerChartQuestion";
import registerOptionHints from "./utils/registerOptionHints";
import registerOptionDescriptions from "./utils/registerOptionDescriptions";
import registerDescriptionTones from "./utils/registerDescriptionTones";
import registerAttachments from "./utils/registerAttachments";
import registerAttachmentsEditor from "./utils/attachmentsEditor";
import registerChartQuestionDesigner from "./utils/registerChartQuestionDesigner";
import { patchSurveyComponents } from "./utils/patchSurveyComponents";
import SurveyChat from "./components/chat/SurveyChat.vue";
import SurveyChatWidget from "./components/chat/SurveyChatWidget.vue";
import SurveyChatModal from "./components/chat/SurveyChatModal.vue";
import SurveyChatInline from "./components/chat/SurveyChatInline.vue";
import { useSurveyChat } from "./composables/useSurveyChat";
import { chatQuestionRegistry } from "./components/chat/registry";
import registerPersianDatePicker from "./utils/registerPersianDatePicker";
import registerPersianDatePickerDesigner from "./utils/registerPersianDatePickerDesigner";
import PersianDateTimePicker from "./components/PersianDateTimePicker.vue";

const ChatSurvey = SurveyChat;

// Built in: the chart question needs nothing from the host, so the designer
// and every survey rendered with this library know it from import
registerChartQuestion();
registerOptionHints();
registerOptionDescriptions();
registerDescriptionTones();
registerAttachments();
registerAttachmentsEditor();
registerChartQuestionDesigner();
patchSurveyComponents();
registerPersianDatePicker();
registerPersianDatePickerDesigner();

export {
  provideSurveyResultTemplate,
  useSurveyResultTemplate,
} from "./provider/surveyResultTemplate.ts";

export { setAttachmentResolver } from "./utils/registerAttachments.ts";
export type { AttachmentResolver } from "./utils/registerAttachments.ts";
/** @deprecated Renamed `setAttachmentResolver`; this alias goes in the next major version. */
export { setAttachmentResolver as setGuideImageResolver } from "./utils/registerAttachments.ts";
/** @deprecated Renamed `AttachmentResolver`. */
export type { AttachmentResolver as GuideImageResolver } from "./utils/registerAttachments.ts";
export { provideIconPicker, useIconPicker } from "./provider/iconPickerKey.ts";
export type { IconPickerConfig } from "./provider/iconPickerKey.ts";
export { provideResultDialogs, useResultDialogs } from "./provider/resultDialogsKey.ts";
export type { ResultDialog } from "./provider/resultDialogsKey.ts";
export { provideResultForms, useResultForms } from "./provider/resultFormsKey.ts";
export type { ResultForm } from "./provider/resultFormsKey.ts";

import "survey-core/survey-core.css";
import "survey-creator-core/survey-creator-core.css";
import "./styles/style.css";

export { useSurveyCreator } from "./provider/surveyCreator";
export { SurveyComponent } from "survey-vue3-ui";
export * from "./composables/useSurveyModel.ts";
export * from "./provider/aiAssistantConfig.ts";
export * from "survey-core";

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
  ChatContinuation,
  ChatPastResult,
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

export type {
  CustomLogicFireContext,
  CustomLogicLocales,
  CustomLogicLocaleStrings,
  RegisterCustomLogicOptions,
} from "./utils/registerCustomLogic";

export {
  ChatSurvey,
  FormBuilder,
  PersianDateTimePicker,
  RenderResult,
  SurveyResult,
  SurveyResultEditor,
  SurveyResultEditorModal,
  SurveySchemaPrompt,
  SurveyChat,
  SurveyChatWidget,
  SurveyChatModal,
  SurveyChatInline,
  useSurveyChat,
  chatQuestionRegistry,
  registerAsyncDropdown,
  registerAdvancedTextInput,
  registerCustomLogic,
  registerPersianDatePicker,
  useScrollToError,
};

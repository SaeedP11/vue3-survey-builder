<script setup lang="ts">
import SurveyResultEditorModal from "./SurveyResultEditorModal.vue";
import SurveyResultRequiredToast from "./SurveyResultRequiredToast.vue";
import UploadProgressToast, { type UploadState } from "./UploadProgressToast.vue";
import { initSurveyCreator } from "../provider/surveyCreator.ts";
import { SurveyCreatorComponent } from "survey-creator-vue";
import type { SurveyModel } from "survey-core";
import handleComplete from "../utils/handleComplete.ts";
import registerJsonEditor from "../utils/registerJsonEditor.ts";
import useJsonFormatAction from "../composables/useJsonFormatAction.ts";
import RenderResult from "./RenderResult.vue";
import AiAssistant from "./AiAssistant.vue";
import IconPicker from "./IconPicker.vue";
import ChatPreviewModal from "./ChatPreviewModal.vue";
import "survey-creator-core/i18n/persian";
// The designer's strings above; these are the Preview tab survey's own
import "survey-core/i18n/persian";
import { computed, getCurrentInstance, ref, watch } from "vue";
import AttachmentsEditor from "./AttachmentsEditor.vue";
import { ATTACHMENTS_TYPE, setAttachmentUploader } from "../utils/attachmentsEditor.ts";
import { useI18n } from "vue-i18n";
import localeDirection, {
  type TextDirection,
} from "../utils/localeDirection.ts";
import immediateWatch from "../utils/immediateWatch.ts";
import "../utils/serilizers";

const props = defineProps<{
  /** The designer's text direction; by default the direction of vue-i18n's locale. */
  dir?: TextDirection;
  /** External variables (e.g. `{ role: 'doctor' }`) to evaluate conditions against in preview. */
  variables?: Record<string, unknown>;
  /**
   * Stores an image picked in the designer (logo, image question, image-picker choice, result
   * image) and returns the URL the form saves. Without it the image is embedded as a data URL in
   * the form JSON, which is why images are then capped at 1 MB. Read once, when the builder mounts.
   * `onProgress` takes 0-100 as the transfer advances; the builder shows it in a progress toast.
   * `context.property` names the property the file is for (`attachmentImage`, `attachments` for a gallery picture, `logo`, ...).
   */
  uploadFile?: (file: File, onProgress?: (percent: number) => void, context?: { property: string }) => Promise<string>;
}>();
const json = defineModel<object>("json");
registerJsonEditor();
const creator = initSurveyCreator();
const { locale } = useI18n();
const direction = computed(() => props.dir ?? localeDirection(locale.value));
immediateWatch([direction], () => (creator.isRTL = direction.value === "rtl"));
useJsonFormatAction(creator);
const uploadState = ref<UploadState | null>(null);
// The gallery editor lives in the property grid, which renders inside this app
getCurrentInstance()?.appContext.app.component("survey-" + ATTACHMENTS_TYPE, AttachmentsEditor);
setAttachmentUploader(
  props.uploadFile ? (file, onProgress) => props.uploadFile!(file, onProgress, { property: "attachments" }) : undefined,
);
let uploadToastTimer: ReturnType<typeof setTimeout> | undefined;
// The upload the toast follows: the newest one, or none once a failure is shown
let shownUpload = 0;
let uploadCount = 0;
if (props.uploadFile) {
  const upload = props.uploadFile;
  creator.onUploadFile.add((_sender, options) => {
    const file = options.files?.[0] as File | undefined;
    if (!file) return options.callback("error");
    clearTimeout(uploadToastTimer);
    const id = (shownUpload = ++uploadCount);
    uploadState.value = { name: file.name, percent: null };
    upload(
      file,
      (percent) => {
        if (id === shownUpload) uploadState.value = { name: file.name, percent };
      },
      // A gallery picture is an item's `imageLink`; name it by its list so a host can tell it from a choice's image
      { property: (options.element as { ownerPropertyName?: string } | undefined)?.ownerPropertyName === "attachments" ? "attachments" : String(options.propertyName ?? "") },
    ).then(
      (url) => {
        options.callback("success", url);
        if (id === shownUpload) uploadState.value = null;
      },
      () => {
        options.callback("error");
        shownUpload = 0;
        clearTimeout(uploadToastTimer);
        uploadState.value = { name: file.name, percent: null, failed: true };
        uploadToastTimer = setTimeout(() => (uploadState.value = null), 6000);
      },
    );
  });
}
const showResult = ref(false);
const result = ref({});
const showRequiredToast = ref(false);

let skipNextJsonWatch = false;
// Autosave runs on every edit: remind about the result template once, not
// on each save.
let requiredToastShown = false;

function hasResultTemplate(surveyJson: any): boolean {
  const rt = surveyJson?.resultTemplate;
  return !!rt && typeof rt === "object" && Object.keys(rt).length > 0;
}

creator.saveSurveyFunc = () => {
  const current = creator.JSON;
  if (hasResultTemplate(current)) {
    showRequiredToast.value = false;
  } else if (!requiredToastShown) {
    requiredToastShown = true;
    showRequiredToast.value = true;
  }
  skipNextJsonWatch = true;
  json.value = current;
};

watch(
  json,
  (val) => {
    if (skipNextJsonWatch) {
      skipNextJsonWatch = false;
      return;
    }
    if (val) {
      creator.JSON = val;
      creator.activeTab = "designer";
      const questions = creator.survey?.getAllQuestions?.() ?? [];
      if (questions.length > 0) {
        creator.selectedElement = questions[0];
      }
    }
  },
  {
    immediate: true,
    deep: true,
  },
);

let completedSurvey: SurveyModel | undefined;
// Each edit rebuilds the Preview tab's survey and its DOM: a result page left open
// would teleport into the old, removed container and the new test would not render.
creator.onSurveyInstanceCreated.add((_sender, options) => {
  showResult.value = false;
  completedSurvey = undefined;
  if (props.variables && options?.survey) {
    for (const [k, v] of Object.entries(props.variables)) {
      options.survey.setVariable(k, v);
    }
  }
});
handleComplete(creator, (sender) => {
  sender.showCompletedPage = false;
  sender.showCompletePage = false;
  completedSurvey = sender;
  result.value = sender.data;
  showResult.value = true;
});

// The Preview tab's result page: restart runs the survey again from its first page
function restartPreview() {
  showResult.value = false;
  completedSurvey?.clear(true, true);
}
</script>

<template>
  <!-- SurveyJS mirrors the creator with `:dir(rtl)`, so the direction is set on an element around
       it; `display: contents` keeps that element out of the host's layout. -->
  <div class="fb-root" :dir="direction" style="display: contents">
    <IconPicker />
    <AiAssistant />
    <SurveyResultEditorModal />
    <ChatPreviewModal />
    <SurveyResultRequiredToast
      :open="showRequiredToast"
      @close="showRequiredToast = false"
    />
    <UploadProgressToast :upload="uploadState" @close="uploadState = null" />
    <SurveyCreatorComponent :model="creator" />
    <!-- `.svd-simulator-content .sd-root-modern .sv-scroll__wrapper` The place where the preview is displayed -->
    <Teleport
      v-if="showResult"
      to=".svd-simulator-content .sd-root-modern .sv-scroll__wrapper"
    >
      <RenderResult
        :templateProps="creator.JSON?.resultTemplate"
        :result
        :survey="completedSurvey"
        :variables="props.variables"
        @restart="restartPreview"
        @close="showResult = false"
      />
    </Teleport>
  </div>
</template>

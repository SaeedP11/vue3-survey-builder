<script setup lang="ts">
import { useSurveyCreator } from "../provider/surveyCreator.ts";
import useCreatorEvent from "../composables/useCreatorEvent";
import {
  ref,
  computed,
  shallowRef,
  onScopeDispose,
  type Ref,
  createApp,
  type App,
  type Component,
} from "vue";
import type { SurveyModel } from "survey-core";
import useLocalI18n from "../composables/useLocalI18n.ts";
import { general } from "../locales/index.ts";
import Modal from "./Modal.vue";

const { t } = useLocalI18n(general);

const search = ref("");
const isOpen = ref(false);
const isLoading = ref(false);

const creator = useSurveyCreator();
const logoPickerContainer: Ref<HTMLElement | undefined> = ref();

const ALL_ICONS: Ref<Record<string, Component> | null> = shallowRef(null);
let lucidePromise: Promise<Record<string, Component>> | null = null;

function loadLucide(): Promise<Record<string, Component>> {
  if (!lucidePromise) {
    isLoading.value = true;
    lucidePromise = import("lucide-vue-next")
      .then((mod) => {
        ALL_ICONS.value = mod as unknown as Record<string, Component>;
        isLoading.value = false;
        return ALL_ICONS.value;
      })
      .catch((err) => {
        isLoading.value = false;
        throw err;
      });
  }
  return lucidePromise;
}

const onLogoPickerClick = (e: Event) => {
  e.preventDefault();
  isOpen.value = !isOpen.value;
  if (isOpen.value && !ALL_ICONS.value) {
    loadLucide();
  }
};

const onAfterRenderHeader = (survey: SurveyModel, options: any) => {
  const logoPicker: HTMLElement | null = options.htmlElement?.children?.[1];
  if (logoPicker) {
    // remove file input
    logoPickerContainer.value = logoPicker;
    const fileInput = logoPicker.firstChild;
    if (fileInput) logoPicker.removeChild(fileInput);

    logoPicker.addEventListener("click", onLogoPickerClick);

    // Draw the icon saved in the survey JSON, e.g. after a reload.
    if (survey.icon) {
      if (ALL_ICONS.value && ALL_ICONS.value[survey.icon]) {
        mountIcon(ALL_ICONS.value[survey.icon]);
      } else {
        loadLucide().then((icons) => {
          const saved = survey.icon && icons[survey.icon];
          if (saved) mountIcon(saved);
        });
      }
    }
  }
};

// The designer survey is replaced whenever creator.JSON is set, so follow
// each new one as well as the current one.
creator.survey.onAfterRenderHeader.add(onAfterRenderHeader);
useCreatorEvent(creator.onSurveyInstanceCreated, (_: any, options: any) => {
  if (options.area === "designer-tab") {
    options.survey.onAfterRenderHeader.add(onAfterRenderHeader);
  }
});

onScopeDispose(() => {
  creator.survey?.onAfterRenderHeader.remove(onAfterRenderHeader);
  logoPickerContainer.value?.removeEventListener("click", onLogoPickerClick);
});

const filteredIcons: Ref<[string, object][]> = computed(() => {
  if (!ALL_ICONS.value) return [];
  const query = search.value.toLowerCase();
  // `icons` has each icon once; the package itself also exports it under every alias, which stay
  // good for a name saved earlier (`HeartIcon`, `AlertCircle`)
  return Object.entries(ALL_ICONS.value.icons)
    .filter(([name]) => name.toLowerCase().includes(query))
    .slice(0, 80);
});

let mountedIconApp: App | null = null;

function mountIcon(Component: Component) {
  const iconPlaceholder = logoPickerContainer.value?.firstElementChild;
  if (iconPlaceholder) {
    mountedIconApp?.unmount();
    mountedIconApp = createApp(Component);
    mountedIconApp.mount(iconPlaceholder);
  }
}

const selectIcon = (name: string, Component: Component) => {
  creator.survey.icon = name;
  mountIcon(Component);
  isOpen.value = false;
};

onScopeDispose(() => {
  mountedIconApp?.unmount();
  mountedIconApp = null;
});
</script>

<template>
  <Modal v-model="isOpen">
    <div v-if="isOpen" class="modal-container">
      <input
        v-model.trim="search"
        class="search-input"
        :placeholder="t('iconSearchPlaceholder')"
        autofocus
      />
      <div v-if="isLoading" class="loading-container">
        <div class="progress-line"></div>
      </div>
      <div class="icon-grid">
        <button
          type="button"
          v-for="[name, IconComp] in filteredIcons"
          @click.prevent="selectIcon(name, IconComp)"
          class="icon-button"
          :title="name"
          :key="name"
        >
          <component :is="IconComp" />
        </button>
      </div>
    </div>
  </Modal>
</template>

<style>
.icon-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  max-height: 40vh;
  overflow-y: auto;
  overflow-x: hidden;
  margin-top: 1.5rem;
  justify-items: center;
  gap: 1em;
}

.icon-button {
  display: flex;
  justify-content: center;
  align-items: center;
  border-radius: 0.75rem;
  background-color: #27262b;
  padding: 1rem;
  color: white;
  border: none;
  cursor: pointer;
  transition: all 0.2s;
}

.icon-button:hover {
  background-color: #26bba8;
}

.icon-button:active {
  transform: scale(0.98);
}

.icon-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>

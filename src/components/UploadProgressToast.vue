<script setup lang="ts">
import { computed } from "vue";
import { useSurveyCreator } from "../provider/surveyCreator";
import useLocalI18n from "../composables/useLocalI18n.ts";
import { general } from "../locales/index.ts";

export interface UploadState {
  name: string;
  /** 0-100, or null while the size of the transfer is not known */
  percent: number | null;
  failed?: boolean;
}

const props = defineProps<{ upload: UploadState | null }>();
const emit = defineEmits<{ close: [] }>();

const creator = useSurveyCreator();
const { t } = useLocalI18n(general);

const themeVars = computed<Record<string, string>>(() => {
  const vars = (creator.creatorTheme?.cssVariables ?? {}) as Record<string, string>;
  return {
    ...vars,
    "--color-fb-shell": vars["--sjs2-color-bg-basic-primary"] ?? "",
    "--color-fb-surface-muted": vars["--sjs2-color-bg-basic-tertiary"] ?? "",
    "--color-fb-fg": vars["--sjs2-color-fg-basic-primary"] ?? "",
    "--color-fb-fg-muted": `color-mix(in srgb, ${vars["--sjs2-color-fg-basic-primary"]} 65%, transparent)`,
    "--color-fb-border": vars["--sjs2-color-border-basic-secondary"] ?? "",
    "--color-fb-accent": vars["--sjs2-color-bg-brand-primary"] ?? "",
  };
});
</script>

<template>
  <Transition name="fb-toast">
    <div
      v-if="props.upload"
      class="fixed bottom-5 end-5 z-9999 w-80 rounded-xl bg-fb-shell p-3.5 text-fb-fg shadow-2xl ring-1 ring-fb-border font-fb antialiased"
      :style="themeVars"
      :role="props.upload.failed ? 'alert' : 'status'"
    >
      <div class="flex items-center gap-2">
        <p class="min-w-0 flex-1 truncate text-[12px] font-semibold" dir="auto">
          {{
            t(props.upload.failed ? "uploadFailed" : "uploadProgress", {
              name: props.upload.name,
            })
          }}
        </p>
        <span
          v-if="!props.upload.failed && props.upload.percent !== null"
          class="text-[12px] tabular-nums text-fb-fg-muted"
          >{{ Math.round(props.upload.percent) }}%</span
        >
        <button
          v-if="props.upload.failed"
          type="button"
          class="h-6 w-6 shrink-0 cursor-pointer rounded-md border-0 bg-transparent text-sm leading-none text-fb-fg-muted hover:bg-fb-surface-muted"
          :aria-label="t('close')"
          @click="emit('close')"
        >
          ×
        </button>
      </div>
      <div
        class="mt-2 h-1.5 overflow-hidden rounded-full bg-fb-surface-muted"
        role="progressbar"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="props.upload.percent === null ? undefined : Math.round(props.upload.percent)"
      >
        <div
          class="h-full rounded-full transition-[width] duration-150"
          :class="[
            props.upload.failed ? 'bg-[#d92d20]' : 'bg-fb-accent',
            !props.upload.failed && props.upload.percent === null && 'fb-upload-indeterminate',
          ]"
          :style="{ width: props.upload.failed || props.upload.percent === null ? '100%' : `${props.upload.percent}%` }"
        />
      </div>
    </div>
  </Transition>
</template>

<style>
.fb-upload-indeterminate {
  animation: fb-upload-pulse 1.2s ease-in-out infinite;
}
@keyframes fb-upload-pulse {
  50% {
    opacity: 0.35;
  }
}
@media (prefers-reduced-motion: reduce) {
  .fb-upload-indeterminate {
    animation: none;
  }
}
</style>

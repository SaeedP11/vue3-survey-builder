<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from "vue";
import { attachmentLoader, attachmentSourcesOfValue } from "../utils/registerAttachments";

/** A picture of the gallery editor: a local preview while it uploads, then the stored image. */
const props = defineProps<{ link?: string; preview?: string; alt?: string }>();

const src = ref("");
const failed = ref(false);
let loader: { next: () => Promise<void>; stop: () => void } | undefined;

watch(
  () => [props.link, props.preview] as const,
  ([link, preview]) => {
    loader?.stop();
    failed.value = false;
    src.value = preview ?? "";
    if (preview || !link) return;
    loader = attachmentLoader(
      attachmentSourcesOfValue(link),
      (next) => (src.value = next),
      () => (failed.value = true),
    );
    void loader.next();
  },
  { immediate: true },
);
onBeforeUnmount(() => loader?.stop());
</script>

<template>
  <div class="relative flex h-full w-full items-center justify-center bg-fb-surface-muted text-fb-fg-muted">
    <img
      v-if="src && !failed"
      :src="src"
      :alt="alt ?? ''"
      loading="lazy"
      class="h-full w-full object-cover"
      @error="preview ? undefined : loader?.next()"
    />
    <svg v-else viewBox="0 0 24 24" class="h-8 w-8" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="9" cy="10" r="1.5" />
      <path d="m4 18 5-5 4 4 3-3 4 4" />
    </svg>
  </div>
</template>

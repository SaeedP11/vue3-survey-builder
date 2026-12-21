<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from "vue";
import useLocalI18n from "../../composables/useLocalI18n";
import { attachments } from "../../locales/index";
import { attachmentLoader, type AttachmentImageItem } from "../../utils/registerAttachments";

/**
 * A question's attachment pictures in a chat bubble: each loads the first of its sources that works,
 * moves to the next when one fails, and drops out once they are used up. A caption sits under it.
 */
const props = defineProps<{ items: AttachmentImageItem[]; labelled?: boolean }>();
const { t } = useLocalI18n(attachments);

type Shown = { src: string; alt: string; caption: string; next: () => void };
const shown = ref<(Shown | null)[]>([]);
let loaders: { stop: () => void }[] = [];

watch(
  () => props.items,
  (items) => {
    loaders.forEach((loader) => loader.stop());
    shown.value = items.map(() => null);
    loaders = items.map((item, index) => {
      const loader = attachmentLoader(
        item.sources,
        (src) => (shown.value[index] = { src, alt: item.alt, caption: item.caption, next: () => void loader.next() }),
        () => (shown.value[index] = null),
      );
      void loader.next();
      return loader;
    });
  },
  { immediate: true },
);
onBeforeUnmount(() => loaders.forEach((loader) => loader.stop()));
</script>

<template>
  <div v-if="shown.some(Boolean)" class="mt-2" data-fb-chat-images>
  <p v-if="labelled" class="m-0 mb-1 text-[11px] font-semibold opacity-70">{{ t("imagesTitle") }}</p>
  <div class="flex flex-wrap justify-center gap-2">
    <template v-for="(image, index) in shown" :key="index">
      <figure v-if="image" class="m-0 min-w-0 max-w-full">
        <img
          :src="image.src"
          :alt="image.alt"
          loading="lazy"
          class="mx-auto block max-h-72 max-w-full rounded-lg object-contain"
          @error="image.next()"
        />
        <figcaption v-if="image.caption" class="mt-1 text-center text-[11px] opacity-70">{{ image.caption }}</figcaption>
      </figure>
    </template>
  </div>
  </div>
</template>

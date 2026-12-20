<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from "vue";
import { guideImageLoader, type GuideImageSource } from "../../utils/registerGuideImage";

/**
 * A question's guide image in a chat bubble: loads the first of `sources` that works, moves to the
 * next when one fails, and takes itself out once they are used up.
 */
const props = defineProps<{ sources: GuideImageSource[]; alt?: string }>();

const src = ref("");
const failed = ref(false);
let loader: ReturnType<typeof guideImageLoader> | undefined;

watch(
  () => props.sources,
  (sources) => {
    loader?.stop();
    src.value = "";
    failed.value = false;
    loader = guideImageLoader(sources, (value) => (src.value = value), () => (failed.value = true));
    void loader.next();
  },
  { immediate: true },
);
onBeforeUnmount(() => loader?.stop());
</script>

<template>
  <img
    v-if="src && !failed"
    :src="src"
    :alt="alt || ''"
    loading="lazy"
    class="mt-2 mx-auto block max-h-72 max-w-full rounded-lg object-contain"
    @error="loader?.next()"
  />
</template>

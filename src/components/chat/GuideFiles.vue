<script setup lang="ts">
import {
  guideFileBadge,
  guideFileHref,
  guideFileKind,
  guideFileLabel,
  onGuideFileClick,
  type GuideFileItem,
} from "../../utils/guideFiles";

/** A question's guide documents in a chat bubble: a row per file that opens or downloads it. */
defineProps<{ items: GuideFileItem[] }>();

const badgeColor = {
  pdf: "bg-red-600",
  word: "bg-blue-600",
  excel: "bg-green-600",
  powerpoint: "bg-orange-600",
  text: "bg-slate-500",
  file: "bg-slate-500",
};
const downloads = (href: string | undefined) => !!href && /^(blob|data):/i.test(href);
</script>

<template>
  <ul v-if="items.length" class="m-0 mt-2 flex list-none flex-col gap-1.5 p-0">
    <li v-for="(file, index) in items" :key="index" class="min-w-0">
      <a
        :href="guideFileHref(file.sources)"
        :target="downloads(guideFileHref(file.sources)) ? undefined : '_blank'"
        :download="downloads(guideFileHref(file.sources)) ? file.name : undefined"
        rel="noopener noreferrer"
        class="flex items-center gap-2.5 rounded-lg border border-current/20 px-2.5 py-2 text-inherit no-underline hover:bg-current/5"
        @click="onGuideFileClick($event, file)"
      >
        <span
          :class="[
            'flex h-9 min-w-9 flex-none items-center justify-center rounded-md px-1 text-[10px] font-bold text-white',
            badgeColor[guideFileKind(file.name)],
          ]"
          aria-hidden="true"
          >{{ guideFileBadge(file.name) }}</span
        >
        <span class="flex min-w-0 flex-col text-start">
          <span dir="auto" class="truncate text-[13px] font-semibold">{{ guideFileLabel(file).title }}</span>
          <span v-if="guideFileLabel(file).meta" dir="auto" class="truncate text-[11px] opacity-70">{{
            guideFileLabel(file).meta
          }}</span>
        </span>
      </a>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { ref } from "vue";
import useLocalI18n from "../../composables/useLocalI18n";
import { attachments } from "../../locales/index";
import {
  actOnAttachmentFile,
  attachmentFileBadge,
  attachmentFileCanOpen,
  attachmentFileKind,
  attachmentFileLabel,
  type AttachmentFileItem,
} from "../../utils/attachmentFiles";

/** A question's attachment documents in a chat bubble: a row per file that opens it or saves it. */
defineProps<{ items: AttachmentFileItem[]; labelled?: boolean }>();
const { t } = useLocalI18n(attachments);

const badgeColor = {
  pdf: "bg-red-600",
  word: "bg-blue-600",
  excel: "bg-green-600",
  powerpoint: "bg-orange-600",
  text: "bg-slate-500",
  file: "bg-slate-500",
};
const failed = ref(new Set<AttachmentFileItem>());
async function act(file: AttachmentFileItem, mode: "open" | "download") {
  failed.value.delete(file);
  if (!(await actOnAttachmentFile(file, mode))) failed.value.add(file);
}
const ring = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current";
</script>

<template>
  <div v-if="items.length" class="mt-2" data-fb-chat-files>
  <p v-if="labelled" class="m-0 mb-1 text-[11px] font-semibold opacity-70">{{ t("documentsTitle") }}</p>
  <ul class="m-0 flex list-none flex-col gap-1.5 p-0">
    <li
      v-for="(file, index) in items"
      :key="index"
      :class="['flex min-w-0 items-stretch rounded-lg border', failed.has(file) ? 'border-red-600' : 'border-current/20']"
    >
      <button
        type="button"
        :class="['flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 border-0 bg-transparent px-2.5 py-2 text-start text-inherit hover:bg-current/5', ring]"
        :aria-label="`${attachmentFileCanOpen(file.name) ? t('open') : t('download')}: ${attachmentFileLabel(file).title}`"
        @click="act(file, attachmentFileCanOpen(file.name) ? 'open' : 'download')"
      >
        <span
          :class="[
            'flex h-9 min-w-9 flex-none items-center justify-center rounded-md px-1 text-[10px] font-bold text-white',
            badgeColor[attachmentFileKind(file.name)],
          ]"
          aria-hidden="true"
          >{{ attachmentFileBadge(file.name) }}</span
        >
        <span class="flex min-w-0 flex-col">
          <span :dir="attachmentFileLabel(file).titleDir" class="truncate text-[13px] font-semibold">{{ attachmentFileLabel(file).title }}</span>
          <span v-if="failed.has(file)" role="alert" class="truncate text-[11px] text-red-600">{{ t("openFailed") }}</span>
          <span v-else-if="attachmentFileLabel(file).meta" class="truncate text-[11px] opacity-70">{{
            attachmentFileLabel(file).meta
          }}</span>
        </span>
        <svg viewBox="0 0 24 24" class="ms-auto h-4 w-4 flex-none opacity-60" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path v-if="attachmentFileCanOpen(file.name)" d="M14 4h6v6m0-6-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
          <path v-else d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" />
        </svg>
      </button>
      <button
        v-if="attachmentFileCanOpen(file.name)"
        type="button"
        :class="['flex flex-none cursor-pointer items-center border-0 border-s border-current/20 bg-transparent px-3 text-inherit hover:bg-current/5', ring]"
        :title="t('download')"
        :aria-label="`${t('download')}: ${attachmentFileLabel(file).title}`"
        @click="act(file, 'download')"
      >
        <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" />
        </svg>
      </button>
    </li>
  </ul>
  </div>
</template>

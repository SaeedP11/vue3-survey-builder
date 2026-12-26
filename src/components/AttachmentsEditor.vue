<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";
import { Serializer } from "survey-core";
import useLocalI18n from "../composables/useLocalI18n.ts";
import useColorMode from "../composables/useColorMode.ts";
import { useSurveyCreator } from "../provider/surveyCreator";
import { attachments } from "../locales/index.ts";
import { getAttachmentUploader, type AttachmentsModel } from "../utils/attachmentsEditor.ts";
import {
  ATTACHMENT_DOCUMENT_ACCEPT,
  ATTACHMENT_ACCEPT,
  formatFileSize,
  isolateLtr,
  attachmentFileBadge,
  attachmentFileKind,
  isAttachmentDocument,
} from "../utils/attachmentFiles.ts";
import AttachmentThumb from "./AttachmentThumb.vue";

/**
 * The designer's editor for a question's images and documents: a grid of cards, each with an
 * optional description, and a tile that adds more. It reads and writes the question's `attachments` list.
 */
const props = defineProps<{ question: AttachmentsModel }>();
const { t } = useLocalI18n(attachments);

type Card = {
  key: string;
  value: string;
  imageLink: string;
  text: string;
  /** Set on a document: its file name, type and size (a picture has none) */
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  /** Local address of the file while it uploads, so the picture shows at once */
  preview?: string;
  /** 0-100 while uploading, null when the size is not known */
  percent?: number | null;
  failed?: boolean;
  file?: File;
};

type GalleryItem = {
  value?: string;
  imageLink?: string;
  text?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  locText?: { pureText: string } };
type Owner = {
  attachments?: GalleryItem[];
  registerFunctionOnPropertyValueChanged: (name: string, fn: () => void, key: string) => void;
  unRegisterFunctionOnPropertyValueChanged: (name: string, key: string) => void;
};
const owner = computed(() => props.question.owner as unknown as Owner | undefined);

let counter = 0;
const newId = () => `${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

function read(): Card[] {
  return (owner.value?.attachments ?? []).map((item, index) => ({
    key: `saved-${item.value ?? index}`,
    value: String(item.value ?? newId()),
    imageLink: item.imageLink ?? "",
    fileName: item.fileName || undefined,
    fileType: item.fileType || undefined,
    fileSize: item.fileSize || undefined,
    // `text` falls back to the value when no description was typed; the description itself does not
    text: item.locText ? item.locText.pureText : (item.text ?? ""),
  }));
}

const cards = ref<Card[]>(read());
let writing = false;

// Pictures still uploading, or that failed, are not in the form yet: they survive a refresh from it
function refresh() {
  if (writing) return;
  cards.value = [...read(), ...cards.value.filter((card) => !card.imageLink)];
}
function commit() {
  if (!owner.value) return;
  writing = true;
  try {
    // Real image items, spliced in as one change: the creator records it for undo and redo
    const list = owner.value.attachments as unknown[];
    const items = cards.value
      .filter((card) => card.imageLink)
      .map((card) => {
        const item = Serializer.createClass("imageitemvalue") as {
          value: string;
          imageLink: string;
          text?: string;
          fileName?: string;
          fileType?: string;
          fileSize?: number;
        };
        item.value = card.value;
        item.imageLink = card.imageLink;
        if (card.fileName) {
          item.fileName = card.fileName;
          if (card.fileType) item.fileType = card.fileType;
          if (card.fileSize) item.fileSize = card.fileSize;
        }
        if (card.text.trim()) item.text = card.text.trim();
        return item;
      });
    list.splice(0, list.length, ...items);
  } finally {
    writing = false;
  }
}

const KEY = "fb-gallery-editor";
owner.value?.registerFunctionOnPropertyValueChanged("attachments", refresh, KEY);
onBeforeUnmount(() => {
  owner.value?.unRegisterFunctionOnPropertyValueChanged("attachments", KEY);
  cards.value.forEach((card) => card.preview && URL.revokeObjectURL(card.preview));
});

async function upload(card: Card) {
  const file = card.file;
  if (!file) return;
  const target = cards.value.find((c) => c.key === card.key);
  if (!target) return;
  target.failed = false;
  target.percent = null;
  try {
    const store = getAttachmentUploader();
    // Files are kept by the host's file service, never inside the form: without an uploader they fail
    if (!store) throw new Error("no uploader");
    const link = await store(file, (percent) => {
      const live = cards.value.find((c) => c.key === card.key);
      if (live) live.percent = percent;
    });
    const live = cards.value.find((c) => c.key === card.key);
    if (!live) return;
    live.imageLink = link;
    live.percent = undefined;
    live.file = undefined;
    commit();
  } catch {
    const live = cards.value.find((c) => c.key === card.key);
    if (live) {
      live.failed = true;
      live.percent = undefined;
    }
  }
}

function addFiles(files: Iterable<File> | ArrayLike<File> | null | undefined) {
  for (const file of Array.from(files ?? [])) {
    const document = !file.type.startsWith("image/") && isAttachmentDocument(file);
    if (!document && !file.type.startsWith("image/")) continue;
    const card: Card = {
      key: `new-${newId()}`,
      value: newId(),
      imageLink: "",
      text: "",
      ...(document ? { fileName: file.name, fileType: file.type, fileSize: file.size } : { preview: URL.createObjectURL(file) }),
      percent: 0,
      file,
    };
    cards.value.push(card);
    void upload(card);
  }
}

const input = ref<HTMLInputElement>();
function onPick(event: Event) {
  const el = event.target as HTMLInputElement;
  addFiles(el.files);
  el.value = "";
}

const dragging = ref(false);
function onDrop(event: DragEvent) {
  dragging.value = false;
  addFiles(event.dataTransfer?.files);
}

/** Pictures and documents are two sections of one list: a card moves only among its own kind. */
const isDocument = (card: Card) => !!card.fileName;
const sections = computed(() =>
  (["image", "document"] as const).map((kind) => ({
    kind,
    entries: cards.value.map((card, index) => ({ card, index })).filter(({ card }) => isDocument(card) === (kind === "document")),
  })),
);

function pick(kind: "image" | "document") {
  if (!input.value) return;
  input.value.accept = kind === "image" ? "image/*" : ATTACHMENT_DOCUMENT_ACCEPT;
  input.value.click();
}

function move(index: number, by: -1 | 1) {
  const kind = isDocument(cards.value[index]!);
  let to = index + by;
  while (to >= 0 && to < cards.value.length && isDocument(cards.value[to]!) !== kind) to += by;
  if (to < 0 || to >= cards.value.length) return;
  const list = [...cards.value];
  [list[index], list[to]] = [list[to]!, list[index]!];
  cards.value = list;
  commit();
}
function remove(index: number) {
  const [gone] = cards.value.splice(index, 1);
  if (gone?.preview) URL.revokeObjectURL(gone.preview);
  commit();
}

const badgeColor = {
  pdf: "bg-red-600",
  word: "bg-blue-600",
  excel: "bg-green-600",
  powerpoint: "bg-orange-600",
  text: "bg-slate-500",
  file: "bg-slate-500",
};
const creator = useSurveyCreator();
const { isDark } = useColorMode();
/** The `fb-*` colours from the creator's theme, so the cards follow light and dark. */
const themeVars = computed<Record<string, string>>(() => {
  void isDark.value;
  const vars = (creator.creatorTheme?.cssVariables ?? {}) as Record<string, string>;
  const pick = (key: string) => vars[key];
  return {
    "--color-fb-surface": pick("--sjs2-color-utility-surface-designer"),
    "--color-fb-surface-muted": pick("--sjs2-color-bg-basic-tertiary"),
    "--color-fb-fg": pick("--sjs2-color-fg-basic-primary"),
    "--color-fb-fg-secondary": pick("--sjs2-color-fg-basic-secondary"),
    "--color-fb-fg-muted": `color-mix(in srgb, ${pick("--sjs2-color-fg-basic-primary")} 65%, transparent)`,
    "--color-fb-border": pick("--sjs2-color-border-basic-secondary"),
    "--color-fb-accent": pick("--sjs2-color-bg-brand-primary"),
    "--color-fb-accent-on": pick("--sjs2-color-fg-brand-on-primary"),
  };
});
const ring = "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-fb-accent";
const iconButton = `flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-fb-fg-secondary hover:bg-fb-surface-muted disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent ${ring}`;
</script>

<template>
  <div
    class="font-fb text-fb-fg"
    :style="themeVars"
    data-fb-attachment-editor
    @dragover.prevent="dragging = true"
    @dragleave.self="dragging = false"
    @drop.prevent="onDrop"
  >
    <input ref="input" type="file" :accept="ATTACHMENT_ACCEPT" multiple class="hidden" data-fb-attachment-input @change="onPick" />

    <button
      v-if="!cards.length"
      type="button"
      :class="[
        'flex w-full cursor-pointer flex-col items-center gap-1.5 rounded-xl border-2 border-dashed bg-transparent px-4 py-8 text-center',
        dragging ? 'border-fb-accent bg-fb-accent-soft' : 'border-fb-border-strong hover:border-fb-accent hover:bg-fb-accent-soft',
        ring,
      ]"
      @click="input?.click()"
    >
      <svg viewBox="0 0 24 24" class="h-8 w-8 text-fb-accent" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
        <path d="M12 16V5m0 0-4 4m4-4 4 4M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
      </svg>
      <span class="text-sm font-semibold">{{ t("emptyTitle") }}</span>
      <span class="text-[12px] text-fb-fg-muted">{{ t("emptyHint") }}</span>
    </button>

    <section v-for="section in sections" v-else :key="section.kind" class="mb-5 last:mb-0" :data-fb-attachment-section="section.kind">
      <h4 class="m-0 mb-2 flex items-center gap-2 text-[13px] font-semibold text-fb-fg">
        {{ t(section.kind === "image" ? "imagesTitle" : "documentsTitle") }}
        <span class="rounded-full bg-fb-surface-muted px-2 py-0.5 text-[11px] font-medium text-fb-fg-muted" aria-live="polite">{{
          section.entries.length
        }}</span>
      </h4>
      <ul class="m-0 grid list-none grid-cols-2 gap-3 p-0">
      <li
        v-for="({ card, index }, position) in section.entries"
        :key="card.key"
        class="overflow-hidden rounded-lg border border-fb-border bg-fb-surface"
        data-fb-attachment-card
      >
        <div class="relative aspect-4/3">
          <div
            v-if="card.fileName"
            class="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-fb-surface-muted px-2 text-center"
            data-fb-attachment-file
          >
            <span
              :class="[
                'flex h-10 min-w-10 items-center justify-center rounded-md px-1.5 text-[11px] font-bold text-white',
                badgeColor[attachmentFileKind(card.fileName)],
              ]"
              aria-hidden="true"
              >{{ attachmentFileBadge(card.fileName) }}</span
            >
            <span dir="ltr" class="line-clamp-2 max-w-full break-all text-[12px] font-semibold text-fb-fg">{{ card.fileName }}</span>
            <span v-if="card.fileSize" class="text-[11px] text-fb-fg-muted">{{ isolateLtr(formatFileSize(card.fileSize)) }}</span>
          </div>
          <AttachmentThumb v-else :link="card.imageLink" :preview="card.preview" :alt="card.text" />
          <div
            v-if="card.percent !== undefined && !card.failed"
            class="absolute inset-0 flex flex-col justify-end bg-black/30"
            role="progressbar"
            :aria-label="t('uploading')"
            :aria-valuenow="card.percent === null ? undefined : Math.round(card.percent)"
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <div class="h-1.5 bg-white/40">
              <div
                :class="['h-full bg-fb-accent transition-[width]', card.percent === null && 'w-full animate-pulse']"
                :style="card.percent === null ? undefined : { width: `${card.percent}%` }"
              />
            </div>
          </div>
          <div
            v-if="card.failed"
            class="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/55 p-2 text-center text-white"
            role="alert"
          >
            <span class="text-[12px]">{{ t("uploadFailed") }}</span>
            <button
              type="button"
              :class="['cursor-pointer rounded-md border-0 bg-white px-2.5 py-1 text-[12px] font-semibold text-black', ring]"
              @click="upload(card)"
            >
              {{ t("retry") }}
            </button>
          </div>
        </div>
        <div class="flex flex-col gap-1 p-2">
          <input
            v-model="card.text"
            type="text"
            dir="auto"
            :placeholder="t('descriptionPlaceholder')"
            :aria-label="t(section.kind === 'image' ? 'descriptionImage' : 'description', { n: position + 1 })"
            :disabled="!card.imageLink"
            :class="[
              'w-full min-w-0 rounded-md border border-fb-border bg-transparent px-2 py-1.5 text-[13px] text-fb-fg placeholder:text-fb-fg-muted disabled:opacity-50',
              ring,
            ]"
            @change="commit"
          />
          <div class="flex items-center justify-between">
            <div class="flex">
              <button type="button" :class="iconButton" :disabled="position === 0" :aria-label="t(section.kind === 'image' ? 'moveEarlierImage' : 'moveEarlier', { n: position + 1 })" @click="move(index, -1)">
                <svg viewBox="0 0 24 24" class="h-4 w-4 rtl:-scale-x-100" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
              </button>
              <button
                type="button"
                :class="iconButton"
                :disabled="position === section.entries.length - 1"
                :aria-label="t(section.kind === 'image' ? 'moveLaterImage' : 'moveLater', { n: position + 1 })"
                @click="move(index, 1)"
              >
                <svg viewBox="0 0 24 24" class="h-4 w-4 rtl:-scale-x-100" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
              </button>
            </div>
            <button type="button" :class="[iconButton, 'hover:text-red-600']" :aria-label="t(section.kind === 'image' ? 'removeImage' : 'remove', { n: position + 1 })" @click="remove(index)">
              <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
                <path d="M4 7h16M10 11v6m4-6v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
              </svg>
            </button>
          </div>
        </div>
      </li>
      <li>
        <button
          type="button"
          :class="[
            'flex aspect-4/3 w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed bg-transparent text-fb-fg-secondary',
            dragging ? 'border-fb-accent bg-fb-accent-soft' : 'border-fb-border-strong hover:border-fb-accent hover:bg-fb-accent-soft',
            ring,
          ]"
          @click="pick(section.kind)"
        >
          <svg viewBox="0 0 24 24" class="h-6 w-6 text-fb-accent" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          <span class="text-[13px] font-semibold">{{ t(section.kind === "image" ? "addImage" : "add") }}</span>
        </button>
      </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { ItemValue } from "survey-core";
import { Check } from "lucide-vue-next";
import { contentDirection } from "../../../utils/localeDirection";
import { optionDescription } from "../../../utils/registerOptionDescriptions";
import type { Tone } from "../../../utils/tones";

/** Options with descriptions: one card each, so the notes are read before choosing. */
const props = defineProps<{
  choices: ItemValue[];
  /** The values picked so far, where several may be; without it a card is a plain button. */
  selected?: unknown[];
}>();

defineEmits<{ pick: [item: ItemValue] }>();

const cards = computed(() =>
  props.choices.map((item) => ({
    item,
    description: optionDescription(item),
    picked: props.selected?.includes(item.value) ?? false,
  })),
);
// The tray is always left to right; the cards follow their own text
const direction = computed(() => contentDirection(props.choices[0]?.text, "ltr"));

// Classes are spelled out in full so Tailwind finds them.
const tones: Record<Tone | "", string> = {
  "": "text-slate-600 dark:text-slate-300",
  info: "text-blue-700 dark:text-blue-300",
  success: "text-emerald-700 dark:text-emerald-300",
  warning: "text-amber-700 dark:text-amber-300",
  danger: "text-rose-700 dark:text-rose-300",
};
</script>

<template>
  <div class="grid grid-cols-1 gap-2 @lg:grid-cols-2" role="group" :dir="direction">
    <button
      v-for="{ item, description, picked } in cards"
      :key="String(item.value)"
      type="button"
      data-option-card
      class="flex min-h-11 items-start gap-2.5 rounded-2xl border-2 px-4 py-3 text-start transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
      :class="
        picked
          ? 'border-blue-600 bg-blue-50 dark:border-blue-500 dark:bg-blue-950/60'
          : 'border-slate-200 bg-white hover:border-blue-400 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-blue-500'
      "
      :aria-pressed="selected ? picked : undefined"
      @click="$emit('pick', item)"
    >
      <span
        v-if="selected"
        class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2"
        :class="picked ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 dark:border-slate-500'"
        aria-hidden="true"
      >
        <Check v-if="picked" class="h-3.5 w-3.5" />
      </span>
      <span class="flex min-w-0 flex-1 flex-col gap-1">
        <span dir="auto" class="text-sm font-semibold break-words text-slate-800 dark:text-slate-100">{{ item.text }}</span>
        <span
          v-if="description"
          dir="auto"
          class="text-xs leading-relaxed font-normal break-words whitespace-pre-line"
          :class="tones[description.tone]"
        >{{ description.text }}</span>
      </span>
    </button>
  </div>
</template>

<script setup lang="ts">
/**
 * Above the editor's preview: try the result page with a score. Unset, the preview shows
 * every block, image and button for editing; with a score, what a respondent gets.
 */
import { computed, useId } from "vue";
import { surveyResultEditor } from "../locales/index.ts";
import useLocalI18n from "../composables/useLocalI18n.ts";
import { resultCopy } from "../schemas/templates.ts";
import { tierIndex } from "../utils/statusTiers.ts";
import type { SurveyResultProps } from "../types/index.ts";

const score = defineModel<number | undefined>();
const props = defineProps<{ template: SurveyResultProps }>();

const { t, locale } = useLocalI18n(surveyResultEditor);
const uid = useId();

const number = (value: unknown, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;
const min = computed(() => number(props.template.min, 0));
const max = computed(() => Math.max(min.value, number(props.template.max, 100)));
const step = computed(() => (max.value - min.value <= 10 ? 0.1 : 1));
const labels = computed(() =>
  props.template.statusLabels?.length
    ? props.template.statusLabels
    : resultCopy(locale.value).statusLabels,
);
const tier = computed(() =>
  score.value === undefined
    ? undefined
    : tierIndex(score.value, min.value, max.value, labels.value.length, props.template.tierBounds),
);

/** A score inside the tier: the middle of its own bounds, else of its equal share of the range. */
function scoreFor(index: number) {
  const bound = props.template.tierBounds?.[index];
  const share = (max.value - min.value) / labels.value.length;
  const from = number(bound?.min, min.value + share * index);
  const to = number(bound?.max, min.value + share * (index + 1));
  const middle = (from + to) / 2;
  return step.value === 1 ? Math.round(middle) : Math.round(middle * 10) / 10;
}

const chip = (active: boolean) =>
  `min-h-8 shrink-0 cursor-pointer rounded-full border border-solid px-3 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fb-accent ${
    active
      ? "border-fb-accent bg-fb-accent-soft text-fb-fg"
      : "border-fb-border bg-fb-surface text-fb-fg hover:bg-fb-surface-muted"
  }`;
</script>

<template>
  <div class="shrink-0 space-y-2 border-b border-fb-border bg-fb-surface px-4 py-2">
    <div class="flex items-center gap-1.5 overflow-x-auto py-0.5 lg:flex-wrap" role="group" :aria-labelledby="`${uid}-title`">
      <span :id="`${uid}-title`" class="me-1 shrink-0 text-xs font-semibold text-fb-fg-secondary">{{
        t("previewScore.title")
      }}</span>
      <button
        type="button"
        :class="chip(score === undefined)"
        :aria-pressed="score === undefined"
        @click="score = undefined"
      >
        {{ t("previewScore.all") }}
      </button>
      <button
        v-for="(label, index) in labels"
        :key="index"
        type="button"
        :class="chip(tier === index)"
        :aria-pressed="tier === index"
        @click="score = scoreFor(index)"
      >
        {{ label || index + 1 }}
      </button>
    </div>
    <div v-if="score !== undefined" class="flex items-center gap-3">
      <input
        type="range"
        class="min-w-0 flex-1 accent-fb-accent"
        :aria-label="t('previewScore.score')"
        :min="min"
        :max="max"
        :step="step"
        :value="score"
        @input="score = Number(($event.target as HTMLInputElement).value)"
      />
      <output class="w-10 text-end text-sm font-bold tabular-nums text-fb-fg">{{ score }}</output>
    </div>
    <p v-if="score !== undefined" class="m-0 text-[11px] leading-snug text-fb-fg-muted">
      {{ t("previewScore.help") }}
    </p>
  </div>
</template>

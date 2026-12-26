<script setup lang="ts">
import { inject, computed } from "vue";
import { SURVEY_RESULT_TEMPLATE_KEY } from "../provider/surveyResultTemplateKey.ts";
import SurveyResult from "./templates/SurveyResult.vue";
import type { ResultAction, ResultBlock, SurveyResultProps } from "../types";
import { fillPlaceholders, fillText } from "../utils/resultContent.ts";
import { fillHtmlPlaceholders, isTemplateVariable } from "../utils/resultHtml.ts";

const props = withDefaults(defineProps<{
  templateProps?: SurveyResultProps;
  result: Record<string, unknown>;
  survey?: any;
  embedded?: boolean;
  /** External variables (e.g. `{ role: 'doctor' }`) to evaluate conditions and expressions against. */
  variables?: Record<string, unknown>;
  /** External props / context to evaluate conditions and expressions against. */
  externalProps?: Record<string, unknown>;
  /** Whether there is a previous form to return to; `false` hides `back` buttons. */
  canGoBack?: boolean;
}>(), { canGoBack: true });

const emit = defineEmits<{
  /** Every button click, with the button (its link already filled in). */
  action: [action: ResultAction];
  /** A `dialog` button: the id of the dialog the host registered with `provideResultDialogs`. */
  dialog: [id: string, action: ResultAction];
  /** A `form` button: the id of the form to open. */
  form: [id: string, action: ResultAction];
  /** A `back` button: return to the form that opened this one. */
  back: [action: ResultAction];
  restart: [];
  close: [];
  primary: [];
  secondary: [];
}>();

const providedTemplate = inject(SURVEY_RESULT_TEMPLATE_KEY, null);
const activeComponent = computed(() => providedTemplate?.component ?? SurveyResult);

const mergedAnswers = computed<Record<string, unknown>>(() => {
  const calculated: Record<string, unknown> = {};
  if (Array.isArray(props.survey?.calculatedValues)) {
    for (const cv of props.survey.calculatedValues) {
      if (cv?.name) {
        calculated[cv.name] = props.survey.getVariable?.(cv.name);
      }
    }
  }
  const surveyVars: Record<string, unknown> = {};
  if (typeof props.survey?.getVariableNames === "function") {
    for (const name of props.survey.getVariableNames()) {
      surveyVars[name] = props.survey.getVariable(name);
    }
  }
  return {
    ...calculated,
    ...surveyVars,
    ...props.externalProps,
    ...props.variables,
    ...props.result,
  };
});

/** A variable name read from the answers/calculated values, or a literal number; else undefined. */
function resolveNumber(key: string | number | undefined): number | undefined {
  const raw =
    typeof key === "string"
      ? (mergedAnswers.value[key] ?? props.survey?.getVariable?.(key))
      : key;
  if (raw === undefined || raw === null || raw === "") return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? value : undefined;
}

/** `{name}` in a text becomes that answer; `{$score}` and the like are the template's own. */
const withAnswers = (text: string | undefined) =>
  typeof text === "string"
    ? fillText(text, mergedAnswers.value, (name) => !isTemplateVariable(name))
    : text;

/** A metrics block's cards with each value turned into text; `$score` and the like are the template's own. */
function withMetricText(block: ResultBlock): ResultBlock {
  return {
    ...block,
    metrics: block.metrics?.map((metric) => {
      const name = typeof metric?.value === "string" ? metric.value : "";
      if (!name || isTemplateVariable(name)) return metric;
      return { ...metric, text: fillText(`{${name}}`, mergedAnswers.value) };
    }),
  };
}

const resolvedProps = computed<
  (SurveyResultProps & { embedded?: boolean }) | undefined
>(() => {
  const templateProps = props.templateProps;
  if (!templateProps) return undefined;

  return {
    ...templateProps,
    embedded: props.embedded,
    canGoBack: props.canGoBack,
    survey: props.survey,
    variables: {
      ...templateProps.variables,
      ...mergedAnswers.value,
    },
    title: withAnswers(templateProps.title),
    subtitle: withAnswers(templateProps.subtitle),
    description: withAnswers(templateProps.description),
    noteText: withAnswers(templateProps.noteText),
    tierNotes: Array.isArray(templateProps.tierNotes)
      ? templateProps.tierNotes.map((note) => withAnswers(note) ?? "")
      : undefined,
    score: resolveNumber(templateProps.score),
    scoreVariable:
      typeof templateProps.score === "string" ? templateProps.score : undefined,
    // The editor stores each row's value as a variable name, like the score
    tableRows: templateProps.tableRows?.map((row) => ({
      ...row,
      value: resolveNumber(row.value) ?? "",
    })),
    // `{name}` in a link becomes that answer, so a link can carry the result
    actions: templateProps.actions?.map((action) =>
      action.type === "link" && action.url
        ? { ...action, url: fillPlaceholders(action.url, mergedAnswers.value) }
        : action,
    ),
    // ...and an HTML block shows answers as text. {$score} and the like are
    // the template's own, filled from the score
    layout: Array.isArray(templateProps.layout)
      ? templateProps.layout.map((block) => {
          if (block?.type === "metrics" && Array.isArray(block.metrics)) {
            return withMetricText(block);
          }
          return block?.type === "html" && typeof block.html === "string"
            ? {
                ...block,
                html: fillHtmlPlaceholders(
                  block.html,
                  mergedAnswers.value,
                  (name) => !isTemplateVariable(name),
                ),
              }
            : block;
        })
      : undefined,
  };
});
</script>

<template>
  <component
    :is="activeComponent"
    v-if="resolvedProps"
    v-bind="resolvedProps"
    class="w-full"
    @action="(action: ResultAction) => emit('action', action)"
    @dialog="(id: string, action: ResultAction) => emit('dialog', id, action)"
    @form="(id: string, action: ResultAction) => emit('form', id, action)"
    @back="(action: ResultAction) => emit('back', action)"
    @restart="emit('restart')"
    @close="emit('close')"
    @primary="emit('primary')"
    @secondary="emit('secondary')"
  />
</template>

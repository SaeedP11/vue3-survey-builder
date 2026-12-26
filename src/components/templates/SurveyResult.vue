<script setup lang="ts">
import { computed, type Component } from "vue";

defineOptions({ inheritAttrs: false });
import LinearHealthGauge from "../widgets/LinearHealthGauge.vue";
import RadialGauge from "../widgets/RadialGauge.vue";
import TemperatureGauge from "../widgets/TemperatureGauge.vue";
import DonutGauge from "../widgets/DonutGauge.vue";
import BulletChart from "../widgets/BulletChart.vue";
import VerticalThermometer from "../widgets/VerticalThermometer.vue";
import SegmentedPills from "../widgets/SegmentedPills.vue";
import Table from "../widgets/Table.vue";
import type {
  ResultAction,
  ResultBlock,
  ResultImage,
  ResultImagePlacement,
  SurveyResultProps,
  TableRow,
} from "../../types/index.ts";
import DefaultScoreCard from "../widgets/DefaultScoreCard.vue";
import ResultActionIcon from "./IconView.vue";
import IconView from "./IconView.vue";
import ResultCanvasBlock from "./ResultCanvasBlock.vue";
import ResultHtmlBlock from "./ResultHtmlBlock.vue";
import ResultImages from "./ResultImages.vue";
import { useOptionalCreatorTheme } from "../../provider/surveyCreatorKey.ts";
import useColorMode from "../../composables/useColorMode.ts";
import {
  DefaultDarkPanelless,
  DefaultLightPanelless,
} from "survey-core/themes";
import useBlockDrag from "../../composables/useBlockDrag.ts";
import useLocalI18n from "../../composables/useLocalI18n.ts";
import { surveyResult } from "../../locales/index.ts";
import {
  actionHasCondition,
  actionShownFor,
  fillText,
  imagesForScore,
  resolveActions,
  safeLinkUrl,
} from "../../utils/resultContent.ts";
import {
  blockShownFor,
  blockStyleCss,
  dropBlock,
  htmlBlockName,
  moveBlock,
  resolveLayout,
  SHADOW_CSS,
  type BlockDrag,
} from "../../utils/resultLayout.ts";
import {
  fillHtmlPlaceholders,
  isTemplateVariable,
  sanitizeResultHtml,
} from "../../utils/resultHtml.ts";
import { pickLabel, resolveTierColors, tierIndex } from "../../utils/statusTiers.ts";

// A template without scoreDisplay (hand-written or older JSON) still shows its score
const props = withDefaults(
  defineProps<
    SurveyResultProps & {
      /**
       * In the result editor: links do not navigate, every block and image
       * shows, and the blocks can be selected, dragged and hidden.
       */
      preview?: boolean;
      /** In the preview: show only what a respondent with `score` gets. */
      simulate?: boolean;
      /** The block selected in the editor. */
      selectedBlock?: string | null;
      /** Render embedded in a dialog/container rather than full-page. */
      embedded?: boolean;
      /** Whether there is a previous form to return to; `false` hides `back` buttons. */
      canGoBack?: boolean;
    }
  >(),
  { scoreDisplay: "default", canGoBack: true },
);

const emit = defineEmits<{
  /** Every button click, with the button. */
  action: [action: ResultAction];
  /** A `dialog` button: the id of the dialog the host registered. */
  dialog: [id: string, action: ResultAction];
  /** A `form` button: the id of the form to open. */
  form: [id: string, action: ResultAction];
  /** A `back` button: return to the form that opened this one. */
  back: [action: ResultAction];
  restart: [];
  close: [];
  /** @deprecated Listen to `action`; a button with the id `primary` also emits this. */
  primary: [];
  /** @deprecated Listen to `action`; a button with the id `secondary` also emits this. */
  secondary: [];
  /** In the preview: the layout after a drag, a move or a hide. */
  "update:layout": [layout: ResultBlock[]];
  /** In the preview: the block clicked, dragged or dropped. */
  "update:selectedBlock": [id: string | null];
}>();

const { t, tm, rt, locale } = useLocalI18n(surveyResult);

/** The editor shows everything, unless a score is being tried. */
const showAll = computed(() => props.preview && !props.simulate);
/**
 * A score tried in the editor comes without answers, so conditions on them are left out
 * rather than hiding what they guard.
 */
const forViewer = <T extends { visibleIf?: string; condition?: string }>(item: T): T =>
  props.simulate ? { ...item, visibleIf: undefined, condition: undefined } : item;

// The editor shows every button; a respondent sees those their score allows
const actions = computed(() =>
  resolveActions(props, {
    primaryLabel: t("primaryLabel"),
    secondaryLabel: t("secondaryLabel"),
    close: t("close"),
  }).filter(
    (a) =>
      a.label &&
      a.label.trim().length > 0 &&
      (showAll.value ||
        ((a.type !== "form" || a.form) &&
          (a.type !== "back" || props.canGoBack))) &&
      (showAll.value ||
        actionShownFor(forViewer(a), numericScore.value, scoreTier.value, {
          values: props.variables,
          variables: props.variables,
          survey: props.survey,
          score: numericScore.value,
        })),
  ),
);
// Filled buttons share a row; text buttons sit under it, as the close button did
const buttonActions = computed(() =>
  actions.value.filter((a) => (a.variant ?? "primary") !== "text"),
);
// Two filled buttons share a row; with more, the primary ones get a row of their own
// above the rest, so the main call to action never shrinks
const buttonRows = computed<ResultAction[][]>(() => {
  const filled = buttonActions.value;
  if (filled.length <= 2) return filled.length ? [filled] : [];
  const primary = filled.filter((a) => (a.variant ?? "primary") === "primary");
  const rest = filled.filter((a) => (a.variant ?? "primary") !== "primary");
  return [primary, rest].filter((row) => row.length > 0);
});
const textActions = computed(() =>
  actions.value.filter((a) => a.variant === "text"),
);

/** A link button's address, when it has a safe one. */
const hrefOf = (action: ResultAction) =>
  action.type === "link" ? safeLinkUrl(action.url) : undefined;

function onAction(action: ResultAction, event: MouseEvent) {
  // The editor's preview stays put
  if (props.preview && action.type === "link") event.preventDefault();
  emit("action", action);
  if (action.type === "dialog") {
    if (!props.preview && action.dialog) emit("dialog", action.dialog, action);
  } else if (action.type === "form") {
    if (!props.preview && action.form) emit("form", action.form, action);
  } else if (action.type === "back") {
    if (!props.preview) emit("back", action);
  } else if (action.type === "close") emit("close");
  else if (action.type === "restart") emit("restart");
  else if (action.type === "print" && !props.preview) window.print();
  else if (action.type === "custom" && action.id === "primary") emit("primary");
  else if (action.type === "custom" && action.id === "secondary")
    emit("secondary");
}

const look = computed(() => props.appearance ?? {});
const SHAPE_CLASS = {
  rounded: "rounded-xl",
  pill: "rounded-full",
  square: "rounded-none",
} as const;

const cardStyle = computed(() => {
  const css: Record<string, string | undefined> = {
    maxWidth: look.value.maxWidth ? `${look.value.maxWidth}px` : undefined,
    borderRadius:
      look.value.radius !== undefined ? `${look.value.radius}px` : undefined,
  };
  if (look.value.cardBackground) css.backgroundColor = look.value.cardBackground;
  if (look.value.cardBorderColor || look.value.cardBorderWidth !== undefined) {
    css.border = `${look.value.cardBorderWidth ?? 1}px solid ${look.value.cardBorderColor ?? "var(--sjs-border-light)"}`;
  }
  if (look.value.cardShadow && look.value.cardShadow !== "none") {
    css.boxShadow = SHADOW_CSS[look.value.cardShadow];
  }
  return css;
});
const chipStyle = computed(() => ({
  background: look.value.chipBackground,
  borderColor: look.value.chipBackground,
  color: look.value.chipColor,
}));
const blocksStyle = computed(() => ({
  gap: look.value.gap !== undefined ? `${look.value.gap}px` : undefined,
}));
const metricsStyle = computed(() =>
  look.value.metricsMinWidth
    ? {
        gridTemplateColumns: `repeat(auto-fit, minmax(${look.value.metricsMinWidth}px, 1fr))`,
      }
    : undefined,
);

const buttonClass = (action: ResultAction) => {
  const base =
    `flex min-h-12 items-center justify-center gap-2 ${SHAPE_CLASS[look.value.buttonShape ?? "rounded"]} px-4 py-3 text-center text-[15px] font-bold no-underline cursor-pointer font-fb transition-[filter,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sjs-primary-backcolor)]`;
  switch (action.variant ?? "primary") {
    case "secondary":
      return `${base} flex-[1_1_11rem] min-w-0 bg-[var(--sjs-general-backcolor)] text-[var(--sjs-general-forecolor)] border-[1.5px] border-[var(--sjs-border-default)] hover:bg-[var(--sjs-general-backcolor-dim)]`;
    case "text":
      return `${base} w-full min-h-11 bg-transparent text-[var(--sjs-general-forecolor-light)] text-sm font-semibold border-0 hover:text-[var(--sjs-general-forecolor)]`;
    default:
      return `${base} flex-[1_1_11rem] min-w-0 bg-[var(--sjs-primary-backcolor)] text-[var(--sjs-primary-forecolor)] border-0 hover:brightness-95`;
  }
};

const hasText = (v: string | undefined) => !!v && v.trim().length > 0;

const numericScore = computed(() =>
  typeof props.score === "number" ? props.score : undefined,
);
const chartValue = computed(() => numericScore.value ?? 0);

const statusLabels = computed<string[]>(() => {
  if (Array.isArray(props.statusLabels) && props.statusLabels.length) {
    return props.statusLabels;
  }
  // t() returns the key for an array message; tm() gives the array. It is
  // cast because its generic key typing recurses too deep for vue-tsc here.
  const i18nLabels = (tm as (key: string) => unknown)("statusLabels");
  if (Array.isArray(i18nLabels) && i18nLabels.length) {
    return i18nLabels.map((m) => rt(m));
  }
  return ["Mild", "Moderate", "Severe", "Critical"];
});

/** The tier the score falls in; undefined without a score. */
const scoreTier = computed(() =>
  numericScore.value === undefined
    ? undefined
    : tierIndex(
        numericScore.value,
        props.min ?? 0,
        props.max ?? 100,
        statusLabels.value.length,
        props.tierBounds,
      ),
);

// The text a tier shows: its own note, or the template's. `{$score}`, `{$status}`,
// `{$min}` and `{$max}` in any text are filled from the score.
const tierNote = computed(() => {
  const notes = props.tierNotes;
  const own =
    scoreTier.value !== undefined && Array.isArray(notes)
      ? notes[scoreTier.value]
      : undefined;
  return typeof own === "string" && own.trim().length > 0 ? own : props.noteText;
});

const ui = computed(() => {
  const or = (v: string | undefined, fallback: string) =>
    v && v.trim().length > 0 ? v : fallback;
  const optional = (v: string | undefined, fallback: string) =>
    v === undefined ? fallback : v.trim();
  const values = templateValues.value;
  const fill = (text: string) =>
    values ? fillText(text, values, (name) => name.startsWith("$")) : text;

  return {
    brandName: optional(props.brandName, t("brandName")),
    // Optional: left unset they use the default copy, emptied they are hidden.
    brandTagline: optional(props.brandTagline, t("brandTagline")),
    categoryChip: optional(props.categoryChip, t("categoryChip")),
    title: fill(or(props.title, t("title"))),
    subtitle: fill(or(props.subtitle, t("subtitle"))),
    description: fill(or(props.description, t("description"))),
    noteText: fill(or(tierNote.value, t("noteText"))),
  };
});

// The brand header shows only what is filled in; with nothing it is left out.
const hasHeader = computed(
  () => !!(props.logoSrc || ui.value.brandName || ui.value.brandTagline || ui.value.categoryChip),
);

const tierColors = computed(() =>
  resolveTierColors(props.tierColors, statusLabels.value.length),
);

// The editor shows every image; a respondent sees those for their score's tier
const visibleImages = computed<ResultImage[]>(() => {
  const images = Array.isArray(props.images) ? props.images : [];
  if (showAll.value) return images;
  return imagesForScore(
    images.map(forViewer),
    numericScore.value,
    props.min ?? 0,
    props.max ?? 100,
    statusLabels.value.length,
    {
      values: props.variables,
      variables: props.variables,
      survey: props.survey,
      score: numericScore.value,
    },
    props.tierBounds,
  );
});
const imagesAt = (placement: ResultImagePlacement | undefined) =>
  visibleImages.value.filter(
    (image) => (image.placement ?? "afterScore") === placement,
  );

const resolvedTableRows = computed<TableRow[]>(() => {
  const raw = props.tableRows;
  return Array.isArray(raw) ? (raw as TableRow[]) : [];
});

// ---- layout ----

const layout = computed(() => resolveLayout(props.layout));

/** `{$score}` and the other template values, once there is a score to fill them from. */
const templateValues = computed<Record<string, unknown> | undefined>(() => {
  const score = numericScore.value;
  if (score === undefined) return undefined;
  const number = new Intl.NumberFormat(locale.value, {
    maximumFractionDigits: 2,
  });
  const values: Record<string, unknown> = {
    $score: number.format(score),
    $status: pickLabel(statusLabels.value, scoreTier.value ?? 0, ""),
    $min: number.format(props.min ?? 0),
    $max: number.format(props.max ?? 100),
  };
  // The score variable's own name (`{$result_status}`) is the status label too
  const alias = props.scoreVariable ? `$${props.scoreVariable}` : "";
  if (alias && !(alias in values)) values[alias] = values.$status;
  return values;
});

/** Each HTML block's markup, its template values filled and sanitized. */
const blockHtml = computed(() => {
  const values = templateValues.value;
  const out: Record<string, string> = {};
  for (const block of layout.value) {
    if (block.type !== "html") continue;
    const html = block.html ?? "";
    out[block.id] = sanitizeResultHtml(
      values ? fillHtmlPlaceholders(html, values, isTemplateVariable) : html,
    );
  }
  return out;
});

/** Each metrics block's cards as shown: the value as text, the empty ones left out (the preview shows the value's name). */
const blockMetrics = computed(() => {
  const values = templateValues.value;
  const out: Record<string, { id: string; label: string; text: string; unit?: string }[]> = {};
  for (const block of layout.value) {
    if (block.type !== "metrics") continue;
    out[block.id] = (block.metrics ?? []).flatMap((metric) => {
      if (!metric.value) return [];
      const text = isTemplateVariable(metric.value)
        ? String(values?.[metric.value] ?? "")
        : (metric.text ?? (props.preview ? `{${metric.value}}` : ""));
      if (!text && !props.preview) return [];
      return [{ id: metric.id, label: metric.label, text, unit: metric.unit }];
    });
  }
  return out;
});

/** Each callout block's rendered title and message. */
const blockCallouts = computed(() => {
  const values = templateValues.value;
  const out: Record<string, { type: string; title: string; message: string }> = {};
  for (const block of layout.value) {
    if (block.type !== "callout") continue;
    const c = block.callout;
    const title = c?.title ? (values ? fillText(c.title, values, (name) => name.startsWith("$")) : c.title) : "";
    const message = c?.message ? (values ? fillText(c.message, values, (name) => name.startsWith("$")) : c.message) : "";
    out[block.id] = {
      type: c?.type ?? "info",
      title,
      message,
    };
  }
  return out;
});

/** Each checklist block's rendered items. */
const blockChecklists = computed(() => {
  const values = templateValues.value;
  const out: Record<string, { title: string; items: { id: string; text: string; checked: boolean }[] }> = {};
  for (const block of layout.value) {
    if (block.type !== "checklist") continue;
    const c = block.checklist;
    const title = c?.title ? (values ? fillText(c.title, values, (name) => name.startsWith("$")) : c.title) : "";
    const items = (c?.items ?? []).map((it) => ({
      id: it.id,
      text: it.text ? (values ? fillText(it.text, values, (name) => name.startsWith("$")) : it.text) : "",
      checked: !!it.checked,
    }));
    out[block.id] = { title, items };
  }
  return out;
});

function calloutClasses(type: string | undefined) {
  switch (type) {
    case "success":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-950 dark:text-emerald-200";
    case "warning":
      return "border-amber-500/30 bg-amber-500/10 text-amber-950 dark:text-amber-200";
    case "danger":
      return "border-rose-500/30 bg-rose-500/10 text-rose-950 dark:text-rose-200";
    default:
      return "border-sky-500/30 bg-sky-500/10 text-sky-950 dark:text-sky-200";
  }
}

function hasContent(block: ResultBlock): boolean {
  switch (block.type) {
    case "note":
      return hasText(tierNote.value);
    case "images":
      return imagesAt(block.placement).length > 0;
    case "actions":
      return actions.value.length > 0;
    case "metrics":
      return props.preview || (blockMetrics.value[block.id]?.length ?? 0) > 0;
    case "callout":
      return props.preview || !!(block.callout?.title?.trim() || block.callout?.message?.trim());
    case "checklist":
      return props.preview || (block.checklist?.items?.length ?? 0) > 0 || !!block.checklist?.title?.trim();
    case "html":
      // The editor shows an empty block, with a hint, so it can be found
      return props.preview || !!blockHtml.value[block.id];
    default:
      return true;
  }
}

const rendered = computed(() =>
  layout.value.flatMap((block, index) => {
    if (
      !showAll.value &&
      !blockShownFor(forViewer(block), scoreTier.value, {
        values: props.variables,
        variables: props.variables,
        survey: props.survey,
        score: numericScore.value,
      })
    )
      return [];
    return hasContent(block) ? [{ block, index }] : [];
  }),
);

const isBanner = (block: ResultBlock) =>
  block.type === "images" && block.placement === "banner";

const blockLabel = (block: ResultBlock) => {
  if (block.type === "images") return t(`blocks.images.${block.placement}`);
  if (block.type === "html") return htmlBlockName(block.html) || t("blocks.html");
  if (block.type === "callout") return block.callout?.title || t("blocks.callout");
  if (block.type === "checklist") return block.checklist?.title || t("blocks.checklist");
  return t(`blocks.${block.type}`);
};

/** In the preview: the scores a button shows for, as its tier's label or a range. */
function conditionLabel(action: ResultAction): string {
  if (!props.preview || !actionHasCondition(action)) return "";
  const number = new Intl.NumberFormat(locale.value, { maximumFractionDigits: 2 });
  const parts: string[] = [];
  if (typeof action.tier === "number") {
    parts.push(statusLabels.value[action.tier] || `${action.tier + 1}`);
  }
  const { scoreMin: min, scoreMax: max } = action;
  if (typeof min === "number" && typeof max === "number") {
    parts.push(`${number.format(min)}–${number.format(max)}`);
  } else if (typeof min === "number") {
    parts.push(`≥ ${number.format(min)}`);
  } else if (typeof max === "number") {
    parts.push(`≤ ${number.format(max)}`);
  }
  const expr = (action.visibleIf ?? action.condition)?.trim();
  if (expr) {
    parts.push(expr);
  }
  return t("images.onlyFor", { tier: parts.join(", ") });
}

const tierLabel = (block: ResultBlock) =>
  block.tier === undefined
    ? undefined
    : statusLabels.value[block.tier] || `${block.tier + 1}`;

// ---- editing in the preview ----

const drag = useBlockDrag();

function setLayout(next: ResultBlock[]) {
  if (next !== layout.value) emit("update:layout", next);
}

function select(id: string | null) {
  if (id !== props.selectedBlock) emit("update:selectedBlock", id);
}

/** Moves the block one place among the blocks the preview shows. */
function moveShown(position: number, by: -1 | 1) {
  const from = rendered.value[position]?.index;
  const neighbour = rendered.value[position + by]?.index;
  if (from === undefined || neighbour === undefined) return;
  setLayout(moveBlock(layout.value, from, by === -1 ? neighbour : neighbour + 1));
}

function dropOn(index: number, side: "before" | "after", dragged: BlockDrag) {
  setLayout(dropBlock(layout.value, dragged, side === "before" ? index : index + 1));
  select(dragged.kind === "add" ? dragged.block.id : dragged.id);
}

function dropAtEnd(event: DragEvent) {
  const dragged = drag.take(event);
  if (dragged) dropOn(layout.value.length - 1, "after", dragged);
}

function toggleHidden(id: string) {
  setLayout(
    layout.value.map((b) => {
      if (b.id !== id) return b;
      const { hidden, ...rest } = b;
      return hidden ? rest : { ...rest, hidden: true };
    }),
  );
}

/** What wraps a block: the editor's chrome, or a plain div. */
function wrapperOf(_block: ResultBlock): Component | string {
  if (props.preview) return ResultCanvasBlock;
  return "div";
}

function wrapperBindings(block: ResultBlock, index: number, position: number) {
  if (props.preview) {
    return {
      id: block.id,
      label: blockLabel(block),
      index: position,
      count: rendered.value.length,
      selected: props.selectedBlock === block.id,
      hidden: !!block.hidden,
      tierLabel: tierLabel(block),
      onSelect: () => select(block.id),
      onMove: (by: -1 | 1) => moveShown(position, by),
      onToggleHidden: () => toggleHidden(block.id),
      onDrop: (side: "before" | "after", dragged: BlockDrag) =>
        dropOn(index, side, dragged),
    };
  }
  return {};
}

const first = computed(() => rendered.value[0]?.block);
const last = computed(() => rendered.value.at(-1)?.block);

const creator = useOptionalCreatorTheme();
const { isDark } = useColorMode();
const themeVars = computed<Record<string, string>>(() => {
  if (creator?.theme?.cssVariables) {
    return creator.theme.cssVariables as Record<string, string>;
  }
  const theme = isDark.value ? DefaultDarkPanelless : DefaultLightPanelless;
  return (theme.cssVariables ?? {}) as Record<string, string>;
});
</script>

<template>
  <div
    :class="[
      props.embedded
        ? 'w-full flex justify-center p-2 sm:p-4 bg-transparent font-fb box-border'
        : 'min-h-screen w-full flex items-center justify-center px-5 py-12 bg-[var(--sjs-general-backcolor-dim)] font-fb box-border',
    ]"
    :style="themeVars"
  >
    <div
      :class="[
        props.embedded
          ? 'w-full max-w-2xl bg-[var(--sjs-general-backcolor)] text-[var(--sjs-general-forecolor)] rounded-xl border border-[var(--sjs-border-light)] shadow-sm'
          : 'w-4/5 max-w-155 bg-[var(--sjs-general-backcolor)] text-[var(--sjs-general-forecolor)]',
      ]"
      :style="cardStyle"
    >
      <slot v-if="look.showHeader !== false" name="header" v-bind="{ brandName: ui.brandName, brandTagline: ui.brandTagline, categoryChip: ui.categoryChip, logoSrc }">
      <header
        v-if="hasHeader"
        class="flex items-center justify-between px-7.5 py-5 border-b border-[var(--sjs-border-light)]"
      >
        <div v-if="logoSrc || ui.brandName || ui.brandTagline" class="flex items-center gap-3">
          <img
            v-if="logoSrc"
            :src="logoSrc"
            :alt="ui.brandName"
            class="block w-10.5 h-10.5 rounded-[11px] object-cover"
          />
          <div v-if="ui.brandName || ui.brandTagline" class="flex flex-col gap-px">
            <span
              v-if="ui.brandName"
              class="text-base font-extrabold tracking-[0.01em] text-[var(--sjs-general-forecolor)]"
              >{{ ui.brandName }}</span
            >
            <span
              v-if="ui.brandTagline"
              class="text-[11.5px] font-medium text-[var(--sjs-general-forecolor-light)]"
              >{{ ui.brandTagline }}</span
            >
          </div>
        </div>
        <div v-if="ui.categoryChip" class="flex items-center gap-3 ms-auto">
          <span
            class="text-[11px] font-bold text-[var(--sjs-special-green)] bg-[var(--sjs-special-green-light)] border border-[var(--sjs-special-green-light)] px-3 py-1.5 rounded-full"
            :style="chipStyle"
            >{{ ui.categoryChip }}</span
          >
        </div>
      </header>
      </slot>

      <slot name="before" />

      <div
        class="flex flex-col"
        :class="[
          look.gap === undefined ? 'gap-7' : '',
          first && !isBanner(first) ? 'pt-9.5' : '',
          !last || !isBanner(last) ? 'pb-8.5' : '',
        ]"
        :style="blocksStyle"
      >
        <div
          v-for="({ block, index }, position) in rendered"
          :key="block.id"
          :class="isBanner(block) ? '' : 'px-9.5'"
          :style="blockStyleCss(block.style)"
          :data-block="block.type"
        >
          <component
            :is="wrapperOf(block)"
            v-bind="wrapperBindings(block, index, position)"
          >
            <ResultImages
              v-if="block.type === 'images'"
              :banner="isBanner(block)"
              :images="imagesAt(block.placement)"
              :preview="preview"
              :status-labels="statusLabels"
            />

            <div
              v-else-if="block.type === 'hero'"
              class="flex flex-col gap-3.25"
              :class="[
                look.heroAlign === 'start' ? 'items-start text-start' :
                look.heroAlign === 'end' ? 'items-end text-end' :
                'items-center text-center'
              ]"
            >
              <div
                v-if="look.showHeroIcon !== false"
                :style="
                  look.heroIconColor
                    ? {
                        background: `color-mix(in srgb, ${look.heroIconColor} 15%, transparent)`,
                        borderColor: 'transparent',
                      }
                    : undefined
                "
                class="w-15 h-15 rounded-full bg-(--sjs-special-green-light) border border-[var(--sjs-special-green-light)] flex items-center justify-center"
              >
                <IconView
                  v-if="look.heroIcon"
                  :name="look.heroIcon"
                  :style="{ color: look.heroIconColor ?? 'var(--sjs-special-green)', width: '29px', height: '29px' }"
                />
                <svg v-else width="29" height="29" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M5 12.5l4 4L19 7"
                    :stroke="look.heroIconColor ?? 'var(--sjs-special-green)'"
                    stroke-width="2.6"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
              </div>
              <h1
                class="mt-0.5 text-[28px] font-extrabold text-[var(--sjs-general-forecolor)] tracking-[-0.01em]"
                v-if="hasText(ui.title)"
              >
                {{ ui.title }}
              </h1>
              <div
                class="text-[12.5px] font-bold text-[var(--sjs-primary-backcolor)] tracking-[0.04em]"
                v-if="hasText(ui.subtitle)"
              >
                {{ ui.subtitle }}
              </div>
              <p
                v-if="hasText(props.description)"
                class="mt-1 text-[15px] leading-[1.85] text-[var(--sjs-general-forecolor)] max-w-107.5"
              >
                {{ ui.description }}
              </p>
            </div>

            <template v-else-if="block.type === 'score'">
              <DefaultScoreCard
                v-if="scoreDisplay === 'default'"
                :value="chartValue"
                :min="min"
                :max="max"
                :status-labels="statusLabels"
                :tier-colors="tierColors"
                :tier-bounds="tierBounds"
              />
              <div v-else class="flex justify-center" dir="ltr">
                <LinearHealthGauge
                  v-if="scoreDisplay === 'linear'"
                  :model-value="chartValue"
                  :unit="scoreUnit"
                  :min="min"
                  :max="max"
                  :status-labels="statusLabels"
                  :tier-colors="tierColors"
                  :tier-bounds="tierBounds"
                />
                <RadialGauge
                  v-else-if="scoreDisplay === 'radial'"
                  :value="chartValue"
                  :unit="scoreUnit"
                  :min="min"
                  :max="max"
                  :status-labels="statusLabels"
                  :tier-colors="tierColors"
                  :tier-bounds="tierBounds"
                />
                <TemperatureGauge
                  v-else-if="scoreDisplay === 'temperature'"
                  :model-value="chartValue"
                  :units="scoreUnit"
                  :min="min"
                  :max="max"
                  :status-labels="statusLabels"
                  :tier-colors="tierColors"
                  :tier-bounds="tierBounds"
                />
                <DonutGauge
                  v-else-if="scoreDisplay === 'donut'"
                  :value="chartValue"
                  :unit="scoreUnit"
                  :min="min"
                  :max="max"
                  :status-labels="statusLabels"
                  :tier-colors="tierColors"
                  :tier-bounds="tierBounds"
                />
                <BulletChart
                  v-else-if="scoreDisplay === 'bullet'"
                  :value="chartValue"
                  :unit="scoreUnit"
                  :min="min"
                  :max="max"
                  :status-labels="statusLabels"
                  :tier-colors="tierColors"
                  :tier-bounds="tierBounds"
                />
                <VerticalThermometer
                  v-else-if="scoreDisplay === 'thermometer'"
                  :value="chartValue"
                  :unit="scoreUnit"
                  :min="min"
                  :max="max"
                  :status-labels="statusLabels"
                  :tier-colors="tierColors"
                  :tier-bounds="tierBounds"
                />
                <SegmentedPills
                  v-else-if="scoreDisplay === 'pills'"
                  :value="chartValue"
                  :min="min"
                  :max="max"
                  :status-labels="statusLabels"
                  :tier-colors="tierColors"
                  :tier-bounds="tierBounds"
                />
                <Table
                  v-else-if="scoreDisplay === 'table'"
                  :rows="resolvedTableRows"
                  :status-labels="statusLabels"
                  :tier-colors="tierColors"
                />
              </div>
            </template>

            <div
              v-else-if="block.type === 'note'"
              class="flex items-start gap-2.5 px-0.5"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                class="flex-none mt-px"
              >
                <circle
                  cx="12"
                  cy="12"
                  r="9.5"
                  stroke="var(--sjs-general-forecolor-light)"
                  stroke-width="1.6"
                />
                <path
                  d="M12 11v5M12 7.6v.4"
                  stroke="var(--sjs-general-forecolor-light)"
                  stroke-width="1.8"
                  stroke-linecap="round"
                />
              </svg>
              <p
                class="m-0 text-[13.5px] leading-[1.75] text-[var(--sjs-general-forecolor-light)]"
              >
                {{ ui.noteText }}
              </p>
            </div>

            <ResultHtmlBlock
              v-else-if="block.type === 'html'"
              :html="blockHtml[block.id]"
              :preview="preview"
            />

            <dl
              v-else-if="block.type === 'metrics'"
              class="m-0 grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-3"
              :style="metricsStyle"
            >
              <div
                v-for="metric in blockMetrics[block.id]"
                :key="metric.id"
                class="flex min-w-0 flex-col gap-1 rounded-2xl border border-[var(--sjs-border-light)] px-4 py-3.5"
              >
                <dt class="text-[12.5px] leading-snug text-[var(--sjs-general-forecolor-light)]">
                  {{ metric.label }}
                </dt>
                <dd class="m-0 flex items-baseline gap-1 break-words text-[22px] font-bold leading-tight text-[var(--sjs-general-forecolor)]">
                  <span class="min-w-0">{{ metric.text || "—" }}</span>
                  <span
                    v-if="metric.unit"
                    class="text-[13px] font-medium text-[var(--sjs-general-forecolor-light)]"
                    >{{ metric.unit }}</span
                  >
                </dd>
              </div>
            </dl>

            <div
              v-else-if="block.type === 'callout'"
              class="flex items-start gap-3 rounded-xl border p-4 text-start font-fb"
              :class="calloutClasses(blockCallouts[block.id]?.type)"
              data-block="callout"
            >
              <div class="mt-0.5 shrink-0">
                <!-- Success icon -->
                <svg
                  v-if="blockCallouts[block.id]?.type === 'success'"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
                <!-- Warning icon -->
                <svg
                  v-else-if="blockCallouts[block.id]?.type === 'warning'"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
                <!-- Danger icon -->
                <svg
                  v-else-if="blockCallouts[block.id]?.type === 'danger'"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <!-- Info icon (default) -->
                <svg
                  v-else
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="16" x2="12" y2="12" />
                  <line x1="12" y1="8" x2="12.01" y2="8" />
                </svg>
              </div>
              <div class="flex min-w-0 flex-1 flex-col gap-1">
                <h4
                  v-if="blockCallouts[block.id]?.title"
                  class="m-0 text-sm font-bold leading-snug"
                >
                  {{ blockCallouts[block.id]?.title }}
                </h4>
                <p
                  v-if="blockCallouts[block.id]?.message"
                  class="m-0 whitespace-pre-line text-xs leading-relaxed opacity-90 sm:text-[13px]"
                >
                  {{ blockCallouts[block.id]?.message }}
                </p>
                <p
                  v-else-if="preview && !blockCallouts[block.id]?.title"
                  class="m-0 text-xs italic opacity-60"
                >
                  {{ t("canvas.emptyCallout") }}
                </p>
              </div>
            </div>

            <div
              v-else-if="block.type === 'checklist'"
              class="flex flex-col gap-2.5 rounded-xl border border-[var(--sjs-border-light)] bg-[var(--sjs-general-backcolor-dim)]/50 p-4 text-start font-fb"
              data-block="checklist"
            >
              <h4
                v-if="blockChecklists[block.id]?.title"
                class="m-0 text-[14px] font-bold text-[var(--sjs-general-forecolor)]"
              >
                {{ blockChecklists[block.id]?.title }}
              </h4>
              <ul
                v-if="blockChecklists[block.id]?.items?.length"
                class="m-0 flex list-none flex-col gap-2 p-0"
              >
                <li
                  v-for="item in blockChecklists[block.id]?.items"
                  :key="item.id"
                  class="flex items-start gap-2.5 text-xs leading-relaxed text-[var(--sjs-general-forecolor)] sm:text-[13px]"
                >
                  <span
                    class="mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border text-[11px]"
                    :class="
                      item.checked
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600'
                        : 'border-[var(--sjs-border-default)] bg-[var(--sjs-general-backcolor)] text-transparent'
                    "
                  >
                    <svg
                      width="11"
                      height="11"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="3"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </span>
                  <span :class="item.checked ? 'line-through opacity-75' : ''">
                    {{ item.text }}
                  </span>
                </li>
              </ul>
              <p
                v-else-if="preview"
                class="m-0 text-xs italic opacity-60"
              >
                {{ t("canvas.emptyChecklist") }}
              </p>
            </div>

            <hr
              v-else-if="block.type === 'divider'"
              class="m-0 border-0 border-t border-[var(--sjs-border-light)]"
            />

            <div v-else-if="block.type === 'actions'" class="flex flex-col gap-3">
              <div
                v-for="(row, r) in buttonRows"
                :key="r"
                class="flex flex-col gap-3 sm:flex-row sm:flex-wrap"
              >
                <template v-for="action in row" :key="action.id">
                  <a
                    v-if="hrefOf(action)"
                    :href="hrefOf(action)"
                    :target="action.newTab ? '_blank' : undefined"
                    :rel="action.newTab ? 'noopener noreferrer' : undefined"
                    :class="buttonClass(action)"
                    @click="onAction(action, $event)"
                  >
                    <ResultActionIcon :name="action.icon" />
                    <span class="min-w-0 text-balance">{{ action.label }}</span>
                    <span
                      v-if="conditionLabel(action)"
                      class="shrink-0 rounded-full bg-current/15 px-2 py-0.5 text-[11px] font-semibold"
                      data-action-condition
                      >{{ conditionLabel(action) }}</span
                    >
                  </a>
                  <button
                    v-else
                    type="button"
                    :class="buttonClass(action)"
                    @click="onAction(action, $event)"
                  >
                    <ResultActionIcon :name="action.icon" />
                    <span class="min-w-0 text-balance">{{ action.label }}</span>
                    <span
                      v-if="conditionLabel(action)"
                      class="shrink-0 rounded-full bg-current/15 px-2 py-0.5 text-[11px] font-semibold"
                      data-action-condition
                      >{{ conditionLabel(action) }}</span
                    >
                  </button>
                </template>
              </div>
              <template v-for="action in textActions" :key="action.id">
                <a
                  v-if="hrefOf(action)"
                  :href="hrefOf(action)"
                  :target="action.newTab ? '_blank' : undefined"
                  :rel="action.newTab ? 'noopener noreferrer' : undefined"
                  :class="buttonClass(action)"
                  @click="onAction(action, $event)"
                >
                  <ResultActionIcon :name="action.icon" />
                  {{ action.label }}
                  <span
                    v-if="conditionLabel(action)"
                    class="shrink-0 rounded-full bg-current/15 px-2 py-0.5 text-[11px] font-semibold"
                    data-action-condition
                    >{{ conditionLabel(action) }}</span
                  >
                </a>
                <button
                  v-else
                  type="button"
                  :class="buttonClass(action)"
                  @click="onAction(action, $event)"
                >
                  <ResultActionIcon :name="action.icon" />
                  {{ action.label }}
                  <span
                    v-if="conditionLabel(action)"
                    class="shrink-0 rounded-full bg-current/15 px-2 py-0.5 text-[11px] font-semibold"
                    data-action-condition
                    >{{ conditionLabel(action) }}</span
                  >
                </button>
              </template>
            </div>
          </component>
        </div>

        <!-- In the editor: a place to drop after the last block, or on an empty page -->
        <div
          v-if="preview && (drag.dragging.value || rendered.length === 0)"
          class="mx-9.5 grid min-h-16 place-items-center rounded-xl border-2 border-dashed border-[var(--sjs-border-default)] px-4 py-3 text-center text-[13px] text-[var(--sjs-general-forecolor-light)]"
          data-drop-end
          @dragover="drag.over($event)"
          @drop="dropAtEnd"
        >
          {{ rendered.length ? t("canvas.dropHere") : t("canvas.emptyLayout") }}
        </div>
      </div>

      <slot name="after" />
    </div>
  </div>
</template>

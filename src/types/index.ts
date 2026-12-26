import type { SurveyCreatorModel } from "survey-creator-core";
import type { Question } from "survey-core";
import type { Component } from "vue";
import type { Ref } from "vue";
export * from "./chat";

export type SurveyAiAssitantConfig = {
  onSubmit: (
    prompt: string,
  ) =>
    | SurveyCreatorModel["JSON"]
    | Promise<SurveyCreatorModel["JSON"] | undefined>
    | undefined;
};

export type ItemType = { value: string; text: string };

export interface AsyncDropdownHandlers {
  items: Ref<ItemType[]>;
  currentPage: Ref<number>;
  totalPages: Ref<number>;
  handleSearch: (query: string) => void;
  handleNextPage: () => void;
  handlePrevPage: () => void;
  onSelect?: (question: Question, item: ItemType) => void;
}

export interface AdvancedTextInput extends AsyncDropdownHandlers {
  onSelect?: (question: Question, item: ItemType) => void;
}

export interface TemplateDefinition<P = Record<string, unknown>> {
  id: string;
  name?: string;
  component: Component;
  props?: P;
  /** Optional editor component. Defaults to SurveyResultEditor when omitted. */
  editor?: Component;
}

export interface StatusTierBound {
  min?: number;
  max?: number;
}

export type ScoreDisplayVariant =
  | "default"
  | "linear"
  | "radial"
  | "temperature"
  | "donut"
  | "bullet"
  | "thermometer"
  | "pills"
  | "table";

export interface TableRow {
  id?: string | number;
  metric: string;
  /** Variable name resolved against survey result, or a literal number. */
  value: string | number;
  min: number;
  max: number;
  unit?: string;
}

/** What clicking a result page button does. */
export type ResultActionType =
  /** Opens `url`; `{name}` in it becomes that answer or calculated value. */
  | "link"
  /** Asks the host to start the survey again (emits `restart`). */
  | "restart"
  /** Asks the host to close the result page (emits `close`). */
  | "close"
  /** Opens the browser's print dialog, which also saves as PDF. */
  | "print"
  /** Asks the host to open one of the dialogs it registered (`provideResultDialogs`): emits `dialog` with `ResultAction.dialog`. */
  | "dialog"
  /** Asks the host to open another of its forms (`provideResultForms`): emits `form` with `ResultAction.form`. */
  | "form"
  /** Asks the host to return to the form that opened this one: emits `back`. */
  | "back"
  /** Left to the host: emits `action` with the button, told apart by its `id`. */
  | "custom";

export type ResultActionVariant = "primary" | "secondary" | "text";

export type ResultActionIcon =
  /** Any other name belongs to the host's icon set (see `provideIconPicker`). */
  | (string & {})
  | "none"
  | "arrow"
  | "external"
  | "download"
  | "print"
  | "calendar"
  | "phone"
  | "message"
  | "share"
  | "restart";

export interface ResultAction {
  /** Stable id; a `custom` button's id is what the host's handler sees. */
  id: string;
  label: string;
  type: ResultActionType;
  variant?: ResultActionVariant;
  icon?: ResultActionIcon;
  /** A `link` button's address: http(s), mailto:, tel: or a relative path. */
  url?: string;
  /** A `dialog` button's target: the id of a dialog the host registered with `provideResultDialogs`. */
  dialog?: string;
  /** A `form` button's target: the id of one of the host's forms (see `provideResultForms`). */
  form?: string;
  /** Opens a `link` button's address in a new tab. */
  newTab?: boolean;
  /**
   * Shows the button only while the score falls in this status tier (an index
   * into `statusLabels`); unset shows it for every result.
   */
  tier?: number;
  /** Shows the button only for a score of at least this. */
  scoreMin?: number;
  /** Shows the button only for a score of at most this. */
  scoreMax?: number;
  /**
   * Condition expression (e.g. `{role} = 'doctor'`) evaluated against survey answers,
   * calculated values, and external variables/props. Shows the button only when true.
   */
  visibleIf?: string;
  /** Alias for `visibleIf`. */
  condition?: string;
}

/** Where an image sits on the result page. */
export type ResultImagePlacement = "banner" | "afterScore" | "beforeActions";

export interface ResultImage {
  id: string;
  /** An http(s), relative, blob: or data:image URL. */
  src: string;
  /** Read out by screen readers; empty marks the image as decorative. */
  alt?: string;
  caption?: string;
  placement?: ResultImagePlacement;
  /** `cover` fills the frame and crops; `contain` shows the whole image. */
  fit?: "cover" | "contain";
  /**
   * Shows the image only while the score falls in this status tier (an index
   * into `statusLabels`); unset shows it for every result.
   */
  tier?: number;
  /**
   * Condition expression evaluated against survey answers, calculated values,
   * and external variables/props. Shows the image only when true.
   */
  visibleIf?: string;
  /** Alias for `visibleIf`. */
  condition?: string;
}

/** A part of the result page the layout places. */
export type ResultBlockType =
  /** The check mark, title, subtitle and description. */
  | "hero"
  /** The score display chosen in `scoreDisplay`. */
  | "score"
  /** `noteText`, with its info icon. */
  | "note"
  /** The images whose `placement` is the block's `placement`. */
  | "images"
  /** The `actions` buttons. */
  | "actions"
  /** The author's own HTML, sanitized; `{name}` puts in an answer. */
  | "html"
  /** A horizontal rule. */
  | "divider"
  /** The `metrics` as value cards: chosen answers or score values. */
  | "metrics"
  /** Callout box: notice, recommendation, warning or alert. */
  | "callout"
  /** Action checklist or recommendation items. */
  | "checklist";

export type ResultCalloutType = "info" | "success" | "warning" | "danger";

export interface ResultCallout {
  type?: ResultCalloutType;
  title?: string;
  message?: string;
}

export interface ResultChecklistItem {
  id: string;
  text: string;
  checked?: boolean;
}

export interface ResultChecklist {
  title?: string;
  items: ResultChecklistItem[];
}

export type ResultShadow = "none" | "sm" | "md" | "lg";

/** One card of a `metrics` block. */
export interface ResultMetric {
  id: string;
  label: string;
  /**
   * What the card shows: an answer's or calculated value's name, or one of
   * `$score`, `$status`, `$min`, `$max` (or `$` and the score variable's name, same as `$status`).
   */
  value: string;
  /** Shown after the value, e.g. `L` or `%`. */
  unit?: string;
  /** The value as text; set when the page is rendered from the answers. */
  text?: string;
}

/** How one block of the result page looks; every field is optional and unset keeps the default. */
export interface ResultBlockStyle {
  /** Where the block's content sits across the page. */
  align?: "start" | "center" | "end";
  /** A colour: hex, rgb(a), hsl(a) or `var(--name)`. */
  background?: string;
  /** The text colour, in the same forms. */
  color?: string;
  /** Corner radius in px (0 to 48); shows with a background. */
  radius?: number;
  /** Space around the content inside the block, in px (0 to 64). */
  padding?: number;
  /** Extra space above the block, in px (0 to 96). */
  spaceBefore?: number;
  /** Border width in px (0 to 8). */
  borderWidth?: number;
  /** Border colour (hex, rgb(a), hsl(a) or `var(--name)`). */
  borderColor?: string;
  /** Box shadow elevation. */
  shadow?: ResultShadow;
}

/** Page-wide look of the result template; every field is optional and unset keeps the default. */
export interface ResultAppearance {
  /** The card's maximum width in px (320 to 960). */
  maxWidth?: number;
  /** The card's corner radius in px (0 to 48). */
  radius?: number;
  /** Space between blocks in px (0 to 64). */
  gap?: number;
  /** `false` hides the brand header. */
  showHeader?: boolean;
  /** The category chip's background colour (hex, rgb(a), hsl(a) or `var(--name)`). */
  chipBackground?: string;
  /** The category chip's text colour, in the same forms. */
  chipColor?: string;
  /** `false` hides the hero's icon. */
  showHeroIcon?: boolean;
  /** The hero icon's name in the host's icon set; empty keeps the check mark. */
  heroIcon?: string;
  /** The hero icon's colour, in the same forms as the chip's. */
  heroIconColor?: string;
  /** Alignment of the hero title, subtitle and description. */
  heroAlign?: "start" | "center" | "end";
  /** The least width of a metric card in px (96 to 320); wider means fewer columns. */
  metricsMinWidth?: number;
  /** Shape of the buttons. */
  buttonShape?: "rounded" | "pill" | "square";
  /** Elevation shadow of the result card. */
  cardShadow?: ResultShadow;
  /** Custom background colour of the result card. */
  cardBackground?: string;
  /** Custom border colour of the result card. */
  cardBorderColor?: string;
  /** Custom border width of the result card in px (0 to 8). */
  cardBorderWidth?: number;
}

export interface ResultBlock {
  /** Stable id; the built-in blocks use their type (and placement) as id. */
  id: string;
  type: ResultBlockType;
  /** An `images` block's slot: the images with this placement show in it. */
  placement?: ResultImagePlacement;
  /** An `html` block's markup. */
  html?: string;
  /** A `metrics` block's cards. */
  metrics?: ResultMetric[];
  /** A `callout` block's configuration. */
  callout?: ResultCallout;
  /** A `checklist` block's configuration. */
  checklist?: ResultChecklist;
  /** Kept in the layout but not shown. */
  hidden?: boolean;
  /**
   * Shows the block only while the score falls in this status tier (an index
   * into `statusLabels`); unset shows it for every result.
   */
  tier?: number;
  /** The block's own look: alignment, colours, radius and spacing. */
  style?: ResultBlockStyle;
  /**
   * Condition expression evaluated against survey answers, calculated values,
   * and external variables/props. Shows the block only when true.
   */
  visibleIf?: string;
  /** Alias for `visibleIf`. */
  condition?: string;
}

export interface SurveyResultProps {
  score?: number | string;
  /** The score variable's name; `{$name}` in a text shows the status label. Set by RenderResult. */
  scoreVariable?: string;
  min?: number;
  max?: number;
  scoreDisplay?: ScoreDisplayVariant;
  tableRows?: TableRow[];

  logoSrc?: string;
  brandName?: string;
  brandTagline?: string;
  categoryChip?: string;

  title?: string;
  subtitle?: string;
  description?: string;
  noteText?: string;

  /** The page's buttons, in order. When unset, the three legacy labels below make the buttons. */
  actions?: ResultAction[];
  images?: ResultImage[];
  /**
   * The page's blocks, top to bottom. When unset the page shows its standard
   * order: banner images, hero, score, images, note, images, buttons.
   */
  layout?: ResultBlock[];

  /** @deprecated Use `actions`; read only while `actions` is unset. */
  primaryLabel?: string;
  /** @deprecated Use `actions`; read only while `actions` is unset. */
  secondaryLabel?: string;
  /** @deprecated Use `actions`; read only while `actions` is unset. */
  closeLabel?: string;

  /** What the score is measured in, shown beside it; unset shows none. */
  scoreUnit?: string;

  /** Status labels shared across all widgets. Drives the per-tier status text. */
  statusLabels?: string[];
  /**
   * The note for each status tier, by the index of `statusLabels`. A tier
   * without one shows `noteText`.
   */
  tierNotes?: string[];
  /**
   * The colour of each status tier (#hex, rgb(), hsl() or var(--name)), by the
   * index of `statusLabels`. A tier without one gets a green-to-red default.
   */
  tierColors?: string[];
  /**
   * Custom score point bounds for each status tier, by index of `statusLabels`.
   * When unset, the range is split equally among tiers.
   */
  tierBounds?: StatusTierBound[];
  /** Page-wide look: card size, header, chip, hero icon, spacing, button shape. */
  appearance?: ResultAppearance;
  /**
   * External variables and properties (e.g. `{ role: 'doctor' }`) to resolve expressions
   * and conditions against.
   */
  variables?: Record<string, unknown>;
  /** External survey instance (SurveyModel) to evaluate conditions and read variables from. */
  survey?: any;
}

export interface RecurringSurveyData {
  id: string | number;
  createdAt: string | number;
  [key: string]: string | number | null;
}

export interface RecurringSurveyHandlers {
  data: Ref<RecurringSurveyData[]>;
  loading: Ref<boolean>;
  currentPage: Ref<number>;
  totalPages: Ref<number>;
  handleNextPage: () => void;
  handlePrevPage: () => void;
  refresh: () => void;
}

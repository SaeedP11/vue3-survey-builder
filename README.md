# 🧱 Form Builder

> A powerful, AI-assisted, drag-and-drop form builder Vue 3 component library — built on top of [SurveyJS](https://surveyjs.io/), with full **Persian (Farsi) / English** bilingual support and **AI-powered form generation**.

[![npm version](https://img.shields.io/npm/v/vue3-survey-builder?color=2dd4bf&label=npm)](https://www.npmjs.com/package/vue3-survey-builder)
[![Vue 3](https://img.shields.io/badge/Vue-3.x-4FC08D?logo=vue.js)](https://vuejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript)](https://www.typescriptlang.org/)

---

## ✨ Features

- 🎨 **Visual drag-and-drop form designer** powered by SurveyJS Creator
- 💬 **Conversational Chat Survey** — interactive chat mode with `SurveyChat` (also exported as `ChatSurvey`), inline, modal, and widget container shells
- 🤖 **AI-driven form generation** — describe your form in natural language; your app calls the model and returns the JSON schema
- 📅 **Persian / Gregorian DateTime Picker** — native Jalali date and time picker integrated into questions and designer toolbox
- 🧾 **Highlighted JSON editor** — the designer's JSON Editor tab colours the JSON and formats it (toolbar button or Shift+Alt+F)
- 📈 **Chart question** — a built-in, display-only bar, line or donut chart of the answers, live as the form is filled
- 📊 **Result templates** — a score card for completed surveys, customizable status tier bounds, and runtime `RenderResult` component
- 🔌 **Custom question types and logic** — async dropdowns, designer-only pickers, custom Conditional Logic triggers
- 🌗 **Dark & Light themes**, following the `dark` class on `<html>`
- 🌐 **Bilingual support** — Persian (Farsi) & English with complete RTL handling
- 🖼️ **Icon Picker** — a Lucide icon for the survey logo, picked from the survey header
- 📦 **Dual build output** — ESM (`.mjs`) + UMD (`.umd.js`) + TypeScript declarations

---

## 📦 Installation

The SurveyJS packages, Vue, vue-i18n and Tailwind are peer dependencies,
shared with your app rather than bundled. pnpm and npm install missing
peers automatically; with yarn, or with peer auto-install turned off,
add them yourself:

```bash
pnpm add vue3-survey-builder

# only if your package manager does not install peers:
pnpm add survey-core survey-creator-core survey-creator-vue survey-vue3-ui vue vue-i18n tailwindcss
```

survey-core and survey-creator-core keep global registries (custom
properties, question types, locale strings), so the app and this library
must share one copy. Import SurveyJS APIs from either package: this library
re-exports `survey-core`.

---

## 🚀 Usage

The components translate their own text with vue-i18n, so the app must
install it (Composition API mode). Its current locale (`en` or `fa`) also
drives the SurveyJS locale.

```ts
// main.ts
import { createI18n } from "vue-i18n";

app.use(createI18n({ legacy: false, locale: "fa", messages: {} }));
```

### Designer

```vue
<script setup lang="ts">
import { ref } from "vue";
import {
  FormBuilder,
  SurveySchemaPrompt,
  provideAiAssistantConfig,
} from "vue3-survey-builder";
import "vue3-survey-builder/style.css";

const json = ref<object>({});

// Optional: the toolbar's AI button sends the prompt here. Return the survey
// JSON (or a Promise of it); return undefined to leave the form unchanged.
provideAiAssistantConfig({
  onSubmit: async (prompt) => {
    const messages = [...SurveySchemaPrompt, { role: "user", content: prompt }];
    const reply = await callYourModel(messages); // your LLM call
    return JSON.parse(reply.match(/\[JSON\]([\s\S]*?)\[\/JSON\]/)![1]);
  },
});
</script>

<template>
  <FormBuilder
    v-model:json="json"
    :variables="{ role: 'doctor', isDoctor: true }"
  />
</template>
```

`v-model:json` receives the survey JSON on every autosave, and setting it
loads a new schema into the designer (automatically activating the designer
tab and selecting the first question).

#### Image uploads (`uploadFile`)

By default an image picked in the designer (logo, image question, image-picker
choice, result image) is embedded in the form JSON as a data URL, capped at 1 MB.
Pass `uploadFile` to store it elsewhere; it receives the `File` and resolves to
the URL the form keeps:

```vue
<FormBuilder
  v-model:json="json"
  :upload-file="async (file) => (await myStorage.upload(file)).url"
/>
```

It also gets an `onProgress(percent)` callback (0-100) as a second argument; while an
upload runs the builder shows its progress in a toast (an indeterminate bar until the
first value). It is read once, when the builder mounts.

#### Attachment image

Every question has a **Attachment image** in the designer (with a description for screen readers):
a picture that helps answer it, such as a body diagram or a pain scale. It is picked with
SurveyJS's file field and goes through `uploadFile` like other designer images. The form JSON
keeps `attachmentImage` and `attachmentImageAlt`, plus a gallery, `attachments` (an image-items list; each item has an image and an optional caption, edited in the **Images & files** tab as two sections, **Images** and **Documents**, each a grid of cards with its own add tile (a card moves only within its section): drop or pick pictures and documents, see each upload's progress, describe, reorder and remove them; a document (PDF, Word, Excel, PowerPoint, text, CSV) is an item that also keeps `fileName`, `fileType` and `fileSize`, and is shown as a row under the pictures (with both kinds, each group gets a heading in the form and the chat) that opens it in a tab when a browser can show it (PDF, TXT, CSV) and always has a Download button); it shows between the question and its answer, and in
a bubble in chat mode.

The stored value is whatever `uploadFile` returns for the `attachmentImage` property (or `attachments` for a gallery picture or document; the gallery needs `uploadFile`, it never embeds a file in the form), so a host
whose links expire can store a file id instead and turn it into addresses when the form is
shown with `setAttachmentResolver` (also exported from `/runtime`). The resolver returns one
address or a list, tried in order until one loads:

```ts
setAttachmentResolver((value) => [`/files/${value}?token=${currentToken()}`]);
```

#### External variables (`variables`)

Pass a dictionary of contextual variables (`:variables="{ role: 'doctor' }"`)
to `FormBuilder`. In the **Preview** tab and in the **Result Template Editor**,
conditions and calculated expressions (such as `{role} = 'doctor'`) evaluate
against these external variables alongside question answers.

#### Eligibility rule (`eligibilityExpression`)

The survey has an **Eligibility rule** property (General category) holding a
SurveyJS expression about who may open and fill the form:

```json
{ "eligibilityExpression": "{age} >= 18 and {gender} = 'FEMALE' and {diagnoses} contains 'E11'" }
```

The library only stores it. The host supplies the variables (`age`, `gender`,
`diagnoses`, ...) and evaluates it with `new ConditionRunner(expr).runValues(vars)`;
an empty rule means everyone. Hiding a form in the UI is not access control,
so the backend must evaluate the same rule when it serves and accepts the form.

#### Text direction

The designer follows the locale's direction: right to left in `fa` (and
other RTL languages), left to right in `en`, switching with the locale. Pass
`dir="ltr"` or `dir="rtl"` to fix it instead. SurveyJS mounts its popups on
`<body>` and reads their direction from it, so keep `<html dir>` in step with
the locale (a Nuxt i18n app does this) for menus and dropdowns to match.

### Filling a survey

```vue
<script setup lang="ts">
import { SurveyComponent, useSurveyModel } from "vue3-survey-builder";
import "vue3-survey-builder/style.css";

const survey = useSurveyModel(surveyJson);
survey.onComplete.add((sender) => save(sender.data));
</script>

<template>
  <SurveyComponent :model="survey" />
</template>
```

`useSurveyModel` builds the `Model`, keeps its locale and theme in step with
the app, and scrolls to the first invalid question on validation. It must be
called from a component's `setup()`. A Persian survey renders right to left on
its own; an English one takes the page's direction.

### Option hints

Each choice of a radio group, checkboxes, dropdown or tag box takes a `hint`,
a short note shown while that option is picked. The designer has a Hint field
in each choice's panel.

```json
{
  "type": "radiogroup",
  "name": "cyanosis",
  "title": "Cyanosis",
  "choices": [
    { "value": "yes", "text": "Yes", "hint": "Needs a cardiac assessment" },
    { "value": "no", "text": "No" }
  ]
}
```

In classic mode the hints of the picked options appear in the question's
description slot, after its own description, and go away when the answer
changes. In chat mode they follow the answer as muted notes. A hint is plain
text and is not translated: a survey in several languages keeps one hint per
choice.

### Option descriptions

Where a hint shows after an option is picked, a `description` shows with the
option from the start, so it can be read before choosing:

```json
{
  "type": "checkbox",
  "name": "diagnoses",
  "choices": [
    { "value": "asthma", "text": "Asthma", "description": "Starts before 35, symptoms come and go" },
    { "value": "tb", "text": "Tuberculosis", "description": { "text": "Contact with a patient", "tone": "warning" } }
  ]
}
```

One described option is enough for a radio group or checkbox question to draw
all of its options as cards, in classic and chat mode; `colCount` sets how many
stand side by side in classic mode. A description is plain text (line breaks
kept), may be a localized string, and takes a tone as below. The designer edits
it in each choice's panel. Dropdowns and tag boxes show descriptions in chat
mode only.

### Description and hint colours

A question's description and an option's hint can take a colour with a tone:
`info`, `success`, `warning` or `danger`. Without one they keep the default
look. The designer has a "Description color" dropdown in a question's General
panel and a "Hint color" one in each choice's panel.

```json
{
  "type": "radiogroup",
  "name": "cyanosis",
  "description": { "text": "Doctor's guide: look at the lips", "tone": "info" },
  "choices": [
    { "value": "yes", "text": "Yes", "hint": { "text": "Refer today", "tone": "danger" } },
    { "value": "no", "text": "No" }
  ]
}
```

A plain string still works for `description` and `hint` (no colour), `text` may
be a localized string (`{ "default": "…", "fa": "…" }`), and the older
`descriptionTone` / `hintTone` keys still load; the JSON is written as
`{ text, tone }`.

In classic mode the tone becomes `fb-tone fb-tone--<tone>` classes on the
description (styled in the library's stylesheet, light and dark). The
description follows the most severe tone among the hints shown with it, so a
picked "danger" hint turns the whole note red until the answer changes. In chat
mode each note takes the tone's colour and icon.

### 💬 Chat Mode: Conversational Surveys

Run any survey schema as a mobile-responsive, conversational chat flow. Available in both full and runtime builds.

The bot opens with a greeting: set it for one survey in its JSON (`"chatConfig": { "greeting": "..." }`), which wins over the `persona.greeting` the host passes. Add `"startButton": true` (or a label, `"startButton": "Begin"`) beside it and the bot waits for a tap on a Start button before asking the first question.

`persona.avatarUrl` is the bot's picture, shown in the header and beside its messages: an image's address, or an icon's name (`lucide:heart-pulse`) when the host gives `provideIconPicker` an `icon` to draw it with. A robot icon stands in when there is none or the image fails to load.

#### 1. Embedded / Inline Chat Form

Embed directly inside a support page, contact card, or article:

```vue
<script setup lang="ts">
import { SurveyChatInline } from "vue3-survey-builder";
import "vue3-survey-builder/style.css";

const supportSurveyJson = { /* ... */ };
</script>

<template>
  <div class="max-w-xl h-[600px] mx-auto">
    <SurveyChatInline
      :json="supportSurveyJson"
      :persona="{ name: 'Support Concierge', greeting: 'Hi there! How can we help?' }"
      @complete="(result) => submitTicket(result)"
    />
  </div>
</template>
```

#### 2. Floating Widget (Support & Feedback)

Floating launcher button on the bottom corner that expands into a conversational popup:

```vue
<script setup lang="ts">
import { SurveyChatWidget } from "vue3-survey-builder";
import "vue3-survey-builder/style.css";
</script>

<template>
  <SurveyChatWidget
    :json="feedbackSurveyJson"
    position="bottom-right"
    :persona="{ name: 'Feedback Bot', greeting: 'Got a second to rate your experience?' }"
  />
</template>
```

#### 3. Lightbox Modal Dialog

```vue
<script setup lang="ts">
import { ref } from "vue";
import { SurveyChatModal } from "vue3-survey-builder";

const isModalOpen = ref(false);
</script>

<template>
  <button @click="isModalOpen = true">Give Feedback</button>
  <SurveyChatModal
    :open="isModalOpen"
    :json="surveyJson"
    @close="isModalOpen = false"
  />
</template>
```

#### 4. Headless Composable

Build completely custom conversational survey UI with `useSurveyChat`:

```ts
import { useSurveyChat } from "vue3-survey-builder";

const { messages, activeQuestion, isTyping, progress, submitAnswer, skipQuestion, editAnswer } = useSurveyChat(surveyJson, {
  persona: { name: "Concierge", typingSpeedMs: 300 },
  autoAdvanceOnSelect: true,
  allowEditPastAnswers: true,
});
```

A bot message's `text` is HTML from the survey (titles, descriptions, greeting) and may carry
answers piped into it. `SurveyChat` sanitizes it; in your own UI, run it through a sanitizer
such as DOMPurify before `v-html`.

#### Question types and options

- Choices (with an "Other" text), yes/no, rating, ranking, image picker, matrix, file and signature questions have an input made for the chat. Date and time questions show the Jalali calendar.
- Tables, dynamic panels and multiple text (`matrixdropdown`, `matrixdynamic`, `paneldynamic`, `multipletext`) and the async dropdown are drawn by SurveyJS inside the chat, with a Confirm button.
- In a survey of several pages, each page's title is shown where the page starts; `"showPageTitles": false` in the survey's JSON turns it off. In `messages` it is a bot message with a `pageName`.
- `html`, `image` and `expression` questions and charts are read in the chat; Continue moves on, and they add nothing to the answers.
- Register an input for a type of your own in `chatQuestionRegistry`; without one it gets a text box.

`SurveyChat` and its three containers take these props besides those above:

| Prop | Default | |
| --- | --- | --- |
| `model` | | A survey model you built. It wins over `json` and keeps its own language and theme; a survey given as `json` follows the app's. |
| `allowSkip` | `true` | A Skip button on questions that are not required. The chat emits `skip` with the question's name. |
| `allowEditPastAnswers` | `true` | A pencil on past answers, which goes back to that question. |
| `showProgress` | `false` | A bar with how many questions are done. |
| `persistKey` | | Keeps the answers in `localStorage` under this key (and `<key>:passed`), so a reload carries on. Cleared on completion and restart. |
| `completed` | `false` | Opens a survey that was already finished: its answers, then the result. `complete` is not emitted. The `result` slot replaces the built-in result. |

#### 5. Survey Presentation Mode

Surveys can declare presentation mode directly in the schema using the top-level `mode` property:
- `"simple"`: Standard SurveyJS questionnaire view.
- `"chat"`: Conversational interactive view.

---

## 📅 Persian & Gregorian DateTime Picker

The library bundles a bilingual date and time picker supporting both **Jalali (Persian)** and **Gregorian (ISO)** calendars.

- Automatically enhances text questions with `inputType: "date"`, `"datetime-local"`, or `"time"`.
- Adds dedicated **Persian Date**, **Persian Date & Time**, and **Time** toolbox items to the form designer.
- Configurable `dateFormat` property per question (`"jalali"` or `"gregorian"`).
- Standalone `<PersianDateTimePicker>` component is exported for custom workflows in both main and runtime entries:

```vue
<script setup lang="ts">
import { ref } from "vue";
import { PersianDateTimePicker } from "vue3-survey-builder";

const selectedDate = ref("1403/08/25");
</script>

<template>
  <PersianDateTimePicker
    v-model="selectedDate"
    mode="date"
    calendar="jalali"
  />
</template>
```

#### Without the designer: `vue3-survey-builder/runtime`

A page that only shows surveys can import from the `runtime` entry instead. It
has everything above, survey-core's exports, the chart question and the
survey's own properties (`icon`, `repetition`, `resultTemplate`), but not the
designer, so survey-creator-core and its stylesheet stay out of the page
(about 450 KB of script and 120 KB of CSS, brotli).

```ts
import { SurveyComponent, useSurveyModel } from "vue3-survey-builder/runtime";
import "vue3-survey-builder/runtime.css";
```

Both entries share one copy of their common code, so an app that uses the
designer on some pages and the runtime on others registers everything once.
The runtime entry is ES only; the UMD build is the full library.

---

## 🎨 Styling

Import the library stylesheet where you use the components:

```ts
import "vue3-survey-builder/style.css";
```

Some components (the result template, its editor and the toasts) are styled
with Tailwind v4 utilities, which your app's Tailwind build generates. Add
the library's Tailwind entry to your app's CSS, after Tailwind itself:

```css
@import "tailwindcss";
@import "vue3-survey-builder/tailwind.css";
```

It names the library's sources for Tailwind to scan (Tailwind skips
`node_modules` otherwise) and registers the `fb-*` colours those components
use.

To match the designer and surveys to your app's palette, set these CSS
variables (for example on `:root`, and again under `.dark`); `style.css`
maps them onto SurveyJS's own variables:

| Variable | Used for |
| -------- | -------- |
| `--color-formbilder-background` | Page and input backgrounds |
| `--color-formbilder-surface-background` | Panels and the designer surface |
| `--color-formbilder-primary` | Brand and accent colour |
| `--color-formbilder-error`, `--color-formbilder-error-light` | Validation errors |
| `--font-formbilder-family` | Font of the whole builder and of surveys: SurveyJS and the library's own components (`font-fb`). Set it to your app's font, e.g. `var(--font-sans)`; code views stay monospace |
| `--font-formbilder-size`, `--font-formbilder-question-size`, `--font-formbilder-weight` | Typography |
| `--radius-formbilder` | Corner radius of forms, inputs and buttons |
| `--color-formbilder-json-key`, `-string`, `-number`, `-boolean`, `-null`, `-punctuation`, `-comment` | Token colours in the JSON Editor tab (light and dark defaults otherwise) |

---

## 🔌 Async Dropdown (custom question)

Register a server-driven dropdown question that the form designer and the
rendered survey can both use. Search, pagination, and item state are owned
by your app; the component just renders them and calls your handlers.

### 1. Register the question

`registerAsyncDropdown()` uses `getCurrentInstance()` internally, so you
**must call it from inside a component's `setup()`** (or `<script setup>`)
— typically the same parent that mounts `FormBuilder`.

```vue
<script setup lang="ts">
import { ref } from "vue";
import {
  FormBuilder,
  registerAsyncDropdown,
  type ItemType,
} from "vue3-survey-builder";

const items = ref<ItemType[]>([]);
const currentPage = ref(1);
const totalPages = ref(1);
let lastQuery = "";

async function load(query: string, page: number) {
  const res = await fetch(
    `/api/items?q=${encodeURIComponent(query)}&page=${page}`,
  );
  const data = await res.json();
  items.value = data.items;          // [{ value, text }, ...]
  currentPage.value = data.page;
  totalPages.value = data.totalPages;
  lastQuery = query;
}

registerAsyncDropdown("asyncDropdown", {
  items,
  currentPage,
  totalPages,
  handleSearch: (q) => load(q, 1),
  handleNextPage: () => load(lastQuery, currentPage.value + 1),
  handlePrevPage: () => load(lastQuery, currentPage.value - 1),
});

// optional: prime the list
load("", 1);
</script>

<template>
  <FormBuilder />
</template>
```

### 2. Use it in a survey JSON

The first argument to `registerAsyncDropdown` (`"asyncDropdown"` above) is
the question `type`. Reference it in any survey JSON:

```json
{
  "elements": [
    {
      "type": "asyncDropdown",
      "name": "country",
      "title": "Country"
    }
  ]
}
```

### Handler contract

The same `AsyncDropdownHandlers` interface is used by both
`registerAsyncDropdown` and [`registerAdvancedTextInput`](#-advanced-text-input-designer-only-async-dropdown).

| Field            | Type                                            | Notes                                                                                  |
| ---------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------- |
| `items`          | `Ref<ItemType[]>`                               | Current page of options — `{ value, text }`                                            |
| `currentPage`    | `Ref<number>`                                   | 1-based current page                                                                   |
| `totalPages`     | `Ref<number>`                                   | Total page count; set `0` to hide the pager                                            |
| `handleSearch`   | `(query: string) => void`                       | Called on every keystroke — debounce if needed                                         |
| `handleNextPage` | `() => void`                                    | Called when the next button is pressed                                                 |
| `handlePrevPage` | `() => void`                                    | Called when the previous button is pressed                                             |
| `onSelect?`      | `(question: Question, item: ItemType) => void`  | **Only invoked by `registerAdvancedTextInput`** — ignored by the runtime dropdown      |

> ⚠️ `items`, `currentPage`, and `totalPages` **must be Vue `Ref`s** —
> the component reads `.value` and re-renders reactively when you mutate them.

---

## 📝 Advanced Text Input (designer-only async dropdown)

`registerAdvancedTextInput` registers a question that **renders as a
regular text input at runtime**, but whose **`convertInputType` button
in the form designer** opens your async dropdown instead of the default
subtype list. When the designer picks an item, your `onSelect` callback
runs and can mutate the question — e.g. set `name` and `title` from the
chosen item.

Use this when you want the form designer to choose from a server-backed
catalogue (FHIR codes, country lists, glossary terms…) but want
end-users to type freely into a normal text field.

### 1. Register the type

Same `AsyncDropdownHandlers` shape as `registerAsyncDropdown`, plus the
optional `onSelect`. Must be called from a component's `setup()`.

```vue
<script setup lang="ts">
import { computed, ref } from "vue";
import {
  FormBuilder,
  registerAdvancedTextInput,
  type AsyncDropdownHandlers,
  type ItemType,
} from "vue3-survey-builder";

const COUNTRIES: ItemType[] = [
  { value: "IR", text: "Iran" },
  { value: "US", text: "United States" },
  { value: "GB", text: "United Kingdom" },
  // …
];

const PAGE_SIZE = 5;
const query = ref("");
const currentPage = ref(1);

const filtered = computed(() => {
  const q = query.value.toLowerCase().trim();
  return q
    ? COUNTRIES.filter((c) => c.text.toLowerCase().includes(q))
    : COUNTRIES;
});
const totalPages = computed(() =>
  Math.max(1, Math.ceil(filtered.value.length / PAGE_SIZE)),
);
const items = computed(() =>
  filtered.value.slice(
    (currentPage.value - 1) * PAGE_SIZE,
    currentPage.value * PAGE_SIZE,
  ),
);

const handlers: AsyncDropdownHandlers = {
  items,
  currentPage,
  totalPages,
  handleSearch: (q) => {
    query.value = q;
    currentPage.value = 1;
  },
  handleNextPage: () => {
    if (currentPage.value < totalPages.value) currentPage.value++;
  },
  handlePrevPage: () => {
    if (currentPage.value > 1) currentPage.value--;
  },
  // designer-only — runs when an item is picked from the convertInputType popup
  onSelect: (question, item) => {
    question.name = item.value;
    question.title = item.text;
  },
};

registerAdvancedTextInput("countryAsync", handlers);
</script>

<template>
  <FormBuilder />
</template>
```

### 2. Use the type in survey JSON

```json
{
  "elements": [
    { "type": "countryAsync", "name": "country" }
  ]
}
```

In the designer, click the question's **convertInputType** button (the
chevron next to the type label) — your async list pops up. Pick an
item, and:

- the question's properties update via your `onSelect`,
- the popup closes,
- the selection is highlighted on next open, and
- the action button's title becomes the selected item's `text`.

At runtime the question is a plain text input — the popup never appears.

### How it differs from `registerAsyncDropdown`

| Aspect                   | `registerAsyncDropdown`                    | `registerAdvancedTextInput`                              |
| ------------------------ | ------------------------------------------ | -------------------------------------------------------- |
| Runtime render           | Custom dropdown Vue component              | Native text input (`survey-text`)                        |
| Where the user picks     | At survey-fill time                        | In the designer's `convertInputType` popup               |
| What selection does      | Sets `question.value = item.value`         | Calls `handlers.onSelect(question, item)` — you decide   |
| `onSelect` handler       | Ignored                                    | Required for anything to happen                          |

### Internals (for the curious)

- The popup component (`survey-text-input-popup`) is registered
  globally on the active Vue app on first call.
- `QuestionAdornerViewModel.prototype.createConvertInputType` is
  monkey-patched **once** to swap in the async popup for questions
  registered through this helper. Other question types keep their
  default behaviour.
- The registered class extends `QuestionTextModel` and overrides
  `getType()` (so the JSON round-trips with your custom type),
  `getTemplate()` / `getCssType()` → `"text"` (so SurveyJS renders +
  styles it as a regular text input).

---

## 🧠 Custom Logic (Conditional Logic tab)

`registerCustomLogic` adds a new entry to the form designer's
**Conditional Logic** tab — alongside the built-in *Skip to question*,
*Complete survey*, *Set answer*, etc. The user picks it from the action
dropdown, types an expression, and the survey JSON gains a matching
entry in its `triggers` array:

```json
"triggers": [
  { "type": "reminder", "expression": "{question1} = 10" }
]
```

An optional `onFire` callback runs at survey-fill time the moment the
expression flips to `true`, so you can react in the host app (toast,
log, emit an event, schedule a notification, …).

### 1. Register the logic type

Unlike `registerAsyncDropdown` / `registerAdvancedTextInput`, this
helper does **not** need a Vue component context — call it at module
load time, before the creator is instantiated:

```ts
import { registerCustomLogic } from "vue3-survey-builder";

registerCustomLogic({
  type: "reminder",
  locales: {
    en: {
      displayName: "Reminder",
      description: "Send a reminder when the condition is met",
    },
    fa: {
      displayName: "یادآور",
      description: "ارسال یادآور هنگام برقراری شرط",
    },
  },
  onFire: ({ survey, expression, properties }) => {
    console.log("[reminder] fired:", expression, survey.data, properties);
  },
});
```

The label shown in the Logic-tab dropdown (`displayName`) and the help
text below it (`description`) automatically switch with the creator's
current locale.

### 2. Use it in the designer

Open the **Logic** tab, click *Add New*, set a condition, then pick
*Reminder* (or whatever you named it) from the action dropdown. Save —
the produced survey JSON contains a trigger of your custom `type`.

### 3. React at runtime (optional)

When the survey is filled and the trigger's `expression` evaluates to
`true`, your `onFire` callback runs with:

| Field        | Type                       | Notes                                            |
| ------------ | -------------------------- | ------------------------------------------------ |
| `survey`     | `SurveyModel`              | The live survey instance — read `survey.data`    |
| `expression` | `string`                   | The expression text the user authored            |
| `properties` | `Record<string, unknown>`  | SurveyJS-supplied context (keys, navigation, …)  |

If `onFire` is omitted the trigger is JSON-only — your app can still
inspect `survey.triggers` itself.

### API

```ts
interface RegisterCustomLogicOptions {
  type: string;                       // value placed in triggers[].type
  locales: Record<                    // per-locale label + description
    string,
    { displayName: string; description?: string }
  >;
  onFire?: (ctx: {                    // optional runtime hook
    survey: SurveyModel;
    expression: string;
    properties: Record<string, unknown>;
  }) => void;
}
```

The call is **idempotent** — re-invoking with the same `type` updates
only the `onFire` handler; the serializer class, Logic-tab entry, and
locale strings are added once.

### Internals (for the curious)

- A `SurveyTrigger` subclass is registered with survey-core's
  `Serializer` (parent `"surveytrigger"`, single `expression` property)
  so JSON round-trips with `{ "type": "<your type>", "expression": "…" }`.
- A `trigger_<type>` entry is pushed into `SurveyLogic.types`
  (publicly-exposed static accessor), which is what the Logic-tab
  dropdown reads.
- Display strings are merged into `editorLocalization` under
  `lg.trigger_<type>Name` / `lg.trigger_<type>Description` — the same
  keys the built-in triggers use, so locale switching just works.
- `onFire` is wired to the trigger's `onSuccess` hook (fires only when
  the expression result transitions from `false` → `true`, per
  SurveyJS semantics).

---


## 📈 Chart question (built in)

A display-only question that charts numbers the form already holds. It is
built in: importing the library registers it, so the designer's toolbox
lists **Chart** and every survey rendered with `SurveyComponent` draws it,
with nothing to call.

Each data row is a label and a SurveyJS expression evaluated against the
answers as the respondent fills the form: a question (`{weight}`), a
calculation (`{a} + {b}`, `min(100, {steps} * 10)`), a calculated value or a
constant. A row whose expression names an unanswered question stays empty
instead of drawing a zero. The chart adds nothing to the survey's data and
never blocks completion.

```json
{
  "type": "chart",
  "name": "today",
  "title": "Today at a glance",
  "chartType": "bar",
  "unit": "h",
  "maxValue": 12,
  "items": [
    { "value": "sleep", "text": "Sleep", "expression": "{sleep}" },
    { "value": "goal", "text": "Goal", "expression": "8", "color": "#1baf7a" }
  ]
}
```

| Property    | Values                                          | Default |
| ----------- | ----------------------------------------------- | ------- |
| `chartType` | `bar`, `horizontalBar`, `line`, `donut`         | `bar`   |
| `items`     | `{ value, text, expression, color? }[]`         | `[]`    |
| `unit`      | text after each value (`kg`, `%`, ...)          |         |
| `maxValue`  | top of the value axis; empty fits the data      |         |

- Bars and lines use one colour (the first palette slot, or a row's
  `color`); a donut gives each slice the next slot of a fixed eight-colour,
  colour-blind-checked palette, with light and dark steps that follow the
  `dark` class on `<html>`. A ninth slice and later fold into "Other".
- Hovering or focusing a bar, point or slice shows its value; each chart
  carries a screen-reader summary and a hidden table of its numbers.
- Right-to-left forms put the value axis on the right; numbers are
  formatted for vue-i18n's locale (Persian digits in `fa`).
- In the designer the chart shows sample numbers, labelled as such.
- `QuestionChartModel` and `ChartItemValue` are exported for code that
  builds or inspects chart questions.

---

## 📊 Result template

The designer toolbar's **desktop** button opens the result-template editor:
a live preview on the left, settings on the right. The settings are stored
in the survey JSON under `resultTemplate` (a hidden survey property):

| Setting | Notes |
| ------- | ----- |
| `scoreDisplay` | `default`, `linear`, `radial`, `temperature`, `donut`, `bullet`, `thermometer`, `pills` or `table` |
| `score` | Name of the question or calculated value that holds the score |
| `min`, `max` | Score range |
| `statusLabels` | Tier labels shared by every display; the range is split into this many tiers |
| `tierBounds` | Optional custom `{ min, max }` score point boundaries for each status tier |
| `tableRows` | Rows for the `table` display: `metric`, `value` (a variable name or a number), `min`, `max`, `unit` |
| Brand and copy | `logoSrc`, `brandName`, `brandTagline`, `categoryChip`, `title`, `subtitle`, `description`, `noteText` |
| `images` | `{ id, src, alt?, caption?, placement?, fit?, tier? }[]`: see below |
| `actions` | `{ id, label, type, variant?, icon?, url?, newTab?, condition?, minScore?, maxScore?, tier? }[]`: the page's buttons, see below |
| `layout` | `{ id, type, placement?, html?, hidden?, tier?, condition?, style? }[]`: the page's blocks, top to bottom, see below |
| `appearance` | `{ maxWidth?, radius?, gap?, showHeader?, chipBackground?, chipColor?, showHeroIcon?, heroIconColor?, metricsMinWidth?, buttonShape? }`: the page-wide look, see below |

**Images.** `placement` is `banner` (full width under the header),
`afterScore` (the default) or `beforeActions`; `fit` is `cover` (fill and
crop) or `contain`. With `tier` set (an index into `statusLabels`), the image
shows only when the score lands in that tier, so each tier can have its own
illustration. The editor uploads a file through the creator's
[`onUploadFile`](https://surveyjs.io/survey-creator/documentation/api-reference/survey-creator#onUploadFile)
event (with `elementType: "resultImage"` and `propertyName: "resultTemplate"`),
so a host that handles it stores images on its own server; without a handler
the image is saved in the survey JSON as a data URL, up to 1 MB. The logo
field uploads the same way. Only http(s), relative, `blob:` and raster
`data:image` addresses are shown.

**Layout.** The page is a list of blocks: `hero` (check mark, title,
subtitle and description), `score`, `note`, `images` (with a `placement`:
the images placed there show in it), `actions` (the buttons), and the
author's own `html` and `divider` blocks. Without `layout` the page keeps
its standard order (banner images, hero, score, images, note, images,
buttons), so templates saved before it look as they did. Any block can be
`hidden`, limited to one status `tier` like an image, or given its own
`style` (`align`, `background`, `color`, `radius`, `padding`, `spaceBefore`;
invalid values are ignored).

**Appearance.** `appearance` styles the whole page: `maxWidth` (320–960 px) and
`radius` (0–48) of the card, `gap` (0–64) between blocks, `showHeader: false` and
`showHeroIcon: false` to hide the brand header or the hero check mark,
`chipBackground` / `chipColor` for the category chip, `heroIconColor`,
`metricsMinWidth` (96–320) for the metric cards, and `buttonShape`
(`rounded`, `pill` or `square`). Numbers are clamped, colours must be hex,
`rgb()`, `hsl()` or `var(--x)`, and anything else is ignored. The status-tier
`tierColors` apply to every score widget. `SurveyResult` also has `header`
(replaces the brand header; gets `brandName`, `brandTagline`, `categoryChip`,
`logoSrc`), `before` and `after` slots around the blocks.

In the editor, blocks are arranged by dragging them, on the preview or in the
**Layout** panel. The panel also has move up/down buttons, and a focused
preview block moves with Alt+↑/↓. New blocks are dragged in from the panel's
palette, or clicked to go after the selected block; a removed built-in block
goes back to the palette.

**HTML blocks.** An `html` block shows the author's markup, styled inline.
DOMPurify sanitizes it before it is shown: scripts, event handlers,
`<style>`, form controls, frames and `<template>` go; links must be http(s),
`mailto:`, `tel:` or relative; `target` may only be `_blank` (and gets
`rel="noopener noreferrer"`); and `id`/`name` are prefixed so they cannot
clobber the page's globals. The block is CSS-contained, so even
`position: fixed` stays inside it. `{name}` puts in an answer or calculated
value as text (HTML-escaped, so an answer never adds markup); `{$score}`,
`{$status}`, `{$min}` and `{$max}` put in the score, its status label and
the range. The editor's preview shows the placeholders as written.

**Buttons.** `variant` is `primary`, `secondary` or `text`; up to two filled
buttons share a row, with more the primary ones get their own row, and text
buttons go last. `icon` is one of `none`, `arrow`, `external`, `download`,
`print`, `calendar`, `phone`, `message`, `share`, `restart`. `type` says what
a click does:

| `type` | Click |
| ------ | ----- |
| `link` | Opens `url` (http(s), `mailto:`, `tel:` or relative; other schemes are refused). `{name}` in it is replaced with that answer or calculated value, URL-encoded: `https://clinic.example/book?score={riskScore}` |
| `restart` | Emits `restart`; the Preview tab starts the survey again |
| `close` | Emits `close`; the Preview tab hides the result |
| `print` | Opens the browser's print dialog (which also saves as PDF) |
| `custom` | Nothing but the `action` event: the host tells buttons apart by `id` |

Every click emits `action` with the button. A template saved before `actions`
existed keeps `primaryLabel`, `secondaryLabel` and `closeLabel` (now
deprecated): it shows those three buttons, which still emit `primary`,
`secondary` and `close`, and the editor turns them into `actions` when it is
next saved. The template editor's preview never follows links or prints, and
it shows every image and block, marking those that belong to one tier or are
hidden.

When a survey is completed in the designer's **Preview** tab, the template
is rendered over the preview with the score read from the answers. Saving a
survey without a template shows a one-time reminder.

### Standalone Result Rendering (`RenderResult` & `SurveyResult`)

You can render survey result templates outside the designer in your production applications (available in both `vue3-survey-builder` and `vue3-survey-builder/runtime`):

```vue
<script setup lang="ts">
import { RenderResult } from "vue3-survey-builder/runtime";

const resultTemplate = surveyJson.resultTemplate;
const surveyAnswers = { score: 85, age: 34 };
</script>

<template>
  <RenderResult
    :templateProps="resultTemplate"
    :result="surveyAnswers"
    @action="(btn) => handleAction(btn)"
  />
</template>
```

#### Result buttons that open another form (`provideResultForms`)

A `form` button opens another of the host's forms and a `back` button returns from it. The
library only reports the click; the host navigates.

```ts
import { provideResultForms } from "vue3-survey-builder";
provideResultForms(forms); // [{ id, label }], or a ref of it, for the editor's picker
```

```vue
<RenderResult :template-props="template" :result="answers" :can-go-back="hasPrevious"
  @form="(id) => openForm(id)" @back="goBack" />
```

`can-go-back="false"` hides `back` buttons; a `form` button without a form is hidden too.

#### Result buttons that open a dialog (`provideResultDialogs`)

A result button of type **Open a dialog** asks the host app to open one of its own dialogs
(for example a booking chooser). The library never renders the dialog: the app lists the
dialogs authors may pick from, and handles the `dialog` event on the result page.

```ts
// Above FormBuilder: what the form's author can choose
import { provideResultDialogs } from "vue3-survey-builder";
provideResultDialogs([{ id: "service-options", label: "Consultation & booking" }]);
```

```vue
<!-- Where the result is shown -->
<RenderResult :templateProps="resultTemplate" :result="answers" @dialog="(id) => (openDialog = id)" />
<ServiceOptionsDialog :visible="openDialog === 'service-options'" @update:visible="openDialog = null" />
```

`dialog` carries the registered id and the button; `action` is emitted too. Without registered
dialogs the editor says there is nothing to open, and the editor's preview never emits.

To use your own template component and editor, provide them from an
ancestor of `FormBuilder`:

```ts
import { provideSurveyResultTemplate } from "vue3-survey-builder";
import MyResult from "./MyResult.vue"; // receives the settings as props
import MyResultEditor from "./MyResultEditor.vue"; // v-model:props

provideSurveyResultTemplate({
  id: "my-result",
  component: MyResult,
  editor: MyResultEditor, // optional; defaults to the built-in editor
});
```

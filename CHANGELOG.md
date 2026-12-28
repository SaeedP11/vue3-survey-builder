# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [3.29.1] - 2026-12-28

### Fixed

- The designer keeps the host's submission rules (`notifications`, `diagnoses` and `diagnosisRules` in the survey JSON). It dropped them on the first edit, so a host that read them back lost every rule.

## [3.29.0] - 2026-12-27

### Added

- The chat's `persona.avatarUrl` shows beside the bot's messages and result too, not only in the header. It may also be an icon's name (`lucide:heart-pulse`), drawn by the `icon` given to `provideIconPicker`.

### Fixed

- An avatar image that fails to load gives way to the robot icon.

## [3.28.0] - 2026-12-27

### Added

- The chat shows a page's title where the page starts, in surveys of more than one page. `showPageTitles: false` turns it off.
- An option can have a `description`, shown before it is picked (a `hint` shows after). Radio groups and checkboxes with one draw their options as cards, in classic and chat mode.

## [3.27.0] - 2026-12-26

### Added

- `SurveyChat.continueWith()`: goes on to another form in the same conversation.

### Fixed

- The chat no longer asks for a read-only question, such as a calculated field: it shows its value.
- A number typed in the chat may be a decimal; the question's `step` applies when set.

## [3.26.0] - 2026-12-26

### Added

- `SurveyChat` has a `result` slot, drawn as the last message of a finished chat.
- `completed` prop on `SurveyChat`: opens an already finished survey as its conversation and result.

### Changed

- The chat shows the result as a bot message, scrolled to its top.

## [3.25.0] - 2026-12-26

### Added

- The result editor's preview can be tried with a score or status level (`SurveyResult`'s
  `simulate` prop).
- `scoreUnit` on the result template: what the score is measured in.
- Result page buttons can open another form (`form`, with `provideResultForms`) and return
  from it (`back`, with the `canGoBack` prop of `RenderResult`).

### Fixed

- The radial gauge no longer labels every score "BPM", nor the bullet chart "%". A form that
  relied on either sets `scoreUnit`.
- The result editor's inactive tabs and help text are dark enough to read.
- On a narrow screen the result editor no longer runs off the side.
- The result editor can be opened on a phone, from SurveyJS's bottom bar.

## [3.24.0] - 2026-12-24

### Added
- `SurveyChat` and its inline, modal and widget containers: a Skip button on questions that are not required (`allowSkip`, on by default; `skip` event), a progress bar (`showProgress`, off by default), a text field for "Other", the Jalali calendar for date and time questions, and SurveyJS's own inputs for `matrixdropdown`, `matrixdynamic`, `paneldynamic`, `multipletext` and `asyncdropdown`. `useSurveyChat` returns `skipQuestion` and `progress`.
- `persistKey` brings back the conversation after a reload and carries on from there; it only restored the answers.

### Changed
- The designer's chat preview is `SurveyChat`, the chat respondents get, instead of a separate implementation.
- `vue3-survey-builder/runtime` is 69 KB of JavaScript instead of 188 KB (brotli), and the full entry 113 KB instead of 232 KB: only the designer's icon picker loads the whole Lucide set, when it opens or draws a saved icon.
- The icon picker lists each icon once, not again under every alias.
- A survey given to the chat as `json` follows the app's language and light or dark mode.

### Fixed
- **Chat answers that were stored wrong:** a `matrix` answer lost its rows (all were stored under `"undefined"`), a yes/no question ignored `valueTrue` and `valueFalse`, a rating with text values stored `NaN`, and a question with `valueName` stored its answer a second time under its own name.
- A number question in the chat stopped it with an error on typing.
- `html`, `image` and `expression` questions show their content in the chat; they asked for a typed answer under their internal name.
- Editing an answer or restarting while the bot is typing no longer asks a question twice.
- Matrix, ranking and "Other" answers are shown by their titles, not the stored values.
- The chat works with a model kept in a plain `ref`, and where the browser blocks `localStorage`.
- The chat's image picker takes several images with `multiSelect`, and its options can be reached with the keyboard.

## [3.23.1] - 2026-12-24

### Security
- `SurveyChat` (also exported as `ChatSurvey`, and used by the inline, modal and widget chats) sanitizes the survey's greeting, titles, descriptions and closing message. It showed them as raw HTML, so a form, or an answer piped into a title, could run script in the respondent's page. A UI built on `useSurveyChat` must sanitize a bot message's `text` itself.

### Fixed
- The upload toast shows the progress `uploadFile` reports; it stayed indeterminate. With several uploads it follows the newest.
- The AI assistant says when generating a form failed and keeps the dialog and the prompt for another try; it closed without a word.

## [3.23.0] - 2026-12-21

### Changed
- Guide images are now **attachments**: `setAttachmentResolver` and the `AttachmentResolver` type replace `setGuideImageResolver` and `GuideImageResolver` (both old names stay as deprecated aliases for one release), and the stored keys are `attachments`, `attachmentImage` and `attachmentImageAlt` (were `guideImages`, `guideImage` and `guideImageAlt`). **Breaking for saved forms:** a form saved with the old keys does not show its images or documents; there is no migration.
- The `fb-guide-*` classes and `data-fb-guide-*` attributes are `fb-attachment-*` and `data-fb-attachment-*`.

## [3.22.0] - 2026-12-21

### Added
- A question can hold a gallery of images and documents (PDF, Word, Excel, PowerPoint, text, CSV), edited in the **Images & files** tab as two sections with a card grid each. Files go through `uploadFile` and the form keeps their ids, which `setGuideImageResolver` turns into addresses when shown. A document has Open (when a browser can show it) and Download.
- With both kinds on a question, the form and the chat show an **Images** and a **Documents** heading.

## [3.21.0] - 2026-12-20

### Added
- Guide image: every question takes a `guideImage` (with `guideImageAlt`), edited in the designer with the file field (upload or link, with a preview). It shows between the question and its answer in classic mode and in the question's bubble in chat mode.
- `uploadFile` gets an `onProgress(percent)` second argument, and the builder shows a progress toast while a designer image uploads (and an error toast if it fails).

## [3.20.0] - 2026-12-20

### Added
- `FormBuilder` takes an `uploadFile(file) => Promise<string>` prop. Images picked in the designer (logo, image question, image-picker choice, result image) go through it and the form keeps the returned URL, instead of embedding a data URL in the JSON, which pushed saved schemas past request size limits. Without it nothing changes (embedded, up to 1 MB).

## [3.19.0] - 2026-12-16

### Added
- Tones: a question's `description` and a choice's `hint` take a colour (`info`, `success`, `warning` or `danger`), written in the JSON as `{ "text": "…", "tone": "info" }` (the old `descriptionTone` / `hintTone` keys still load), shown in classic mode and as the notes in chat mode. Both are in the designer; without one the look is unchanged.
- Option hints: every choice of a radio group, checkboxes, dropdown or tag box has a `hint`, edited in the choice's panel in the designer. While the option is picked, its hint shows under the question (classic mode) or as a note under the answer (chat mode).

## [3.18.0] - 2026-12-13

### Added
- Chat footer: question options tray and a text composer, with larger centered option buttons.
- `chatConfig.greeting` and `startButton` in the builder's chat preview and in classic mode (a start page, or an intro block without a start button).

## [3.16.0] - 2026-11-22

### Added

- **Result Templates**: Allow customizable score point bounds for status tiers (`tierBounds`).
- **Designer**: Automatically open on the designer tab and select the first question upon JSON form load.

## [3.15.0] - 2026-11-16

### Added

- **Chat Survey Mode**: Implement modular chat mode architecture with adaptive shells (`SurveyChat`, `SurveyChatInline`, `SurveyChatModal`, `SurveyChatWidget`, and `useSurveyChat`) and polymorphic question inputs.
- **Persian Datetime**: Add Jalali/Persian datetime picker for survey questions and designer toolbox.
- **Serialization**: Register survey `mode` (`"simple"` | `"chat"`) and `chatConfig` serializer properties.
- **Playground**: Add 10 diverse domain example forms and interactive showcase test forms.

### Fixed

- **Chat**: Enhance responsiveness across different screen sizes and add support for date question types in chat mode.
- **Playground**: Auto-sanitize unescaped control characters in the JSON preview panel.

## [3.14.0] - 2026-11-16

### Added

- **Conversational Forms**: Introduce `ChatSurvey` component, in-designer preview, and interactive playground studio.
- **Showcase**: Add bilingual conversational showcase test form and quick load action.

## [3.13.0] - 2026-11-15

### Added

- **Datetime Picker**: Persian datetime picker for survey questions.

## [3.12.0] - 2026-11-10

### Added

- **External Variables**: Support external variables in `FormBuilder` preview and condition suggestions via `:variables`.
- **Conditional Logic**: Support conditions on external variables and props for result actions and blocks.

## [3.10.0] - 2026-11-08

### Added

- **Result Templates**: Add appearance presets, visual score display selector, and revert action.
- **Blocks**: Modularize layout tools; add callout and checklist blocks; elevate appearance tab.

### Fixed

- **Components**: Hook `registerComponent` and support `__vccOpts` in survey component patch.
- **List Items**: Patch survey list item components to prevent extraneous non-props Vue warnings.

## [3.9.1] - 2026-11-07

### Performance

- **Bundle Size**: Lazy load Lucide icons in the icon picker to reduce overall package bundle size.

## [3.9.0] - 2026-11-07

### Added

- **Result Templates**: Configurable icon picker (`provideIconPicker`), hero icon for result templates, optional brand header, and per-block styling.
- **Theming**: Result HTML blocks follow host font and color mode.

## [3.8.0] - 2026-11-02

### Added

- **Result Templates**: Support `{$<score variable>}` status labels in template text, metrics block for survey answers, and per-status notes and colors.

### Fixed

- **Result Preview**: Close result page when editing survey schema triggers a preview rebuild.

## [3.7.1] - 2026-11-01

### Refactored

- **Result Templates**: Remove hideable section controls in favor of block-based layout.

## [3.7.0] - 2026-11-01

### Added

- **Runtime Entry**: Export `RenderResult` and `SurveyResult` components for standalone runtime result rendering without designer dependencies.

## [3.6.1] - 2026-10-19

### Fixed

- **Result Editor**: Prevent tab strip scrollbars in host applications with aggressive scrollbar styles.

## [3.6.0] - 2026-10-19

### Added

- **Result Actions**: Result page action buttons can be conditioned on status tiers or score ranges.

## [3.5.0] - 2026-10-18

### Added

- **Result Editor**: Organize template settings into structured editor tabs.

## [3.4.2] - 2026-10-17

### Fixed

- **Result Editor**: Improve accessibility and responsive dialog styling.

## [3.4.1] - 2026-10-17

### Fixed

- **Status Labels**: New result templates initialize with clean, non-defaulted status labels.
- **Typography**: Form builder components inherit host application typography.

## [3.4.0] - 2026-10-13

### Added

- **Runtime Entry**: Dedicated `vue3-survey-builder/runtime` entry point excluding `survey-creator-core` (~450 KB reduction).
- **Result Templates**: Drag-and-drop layout builder, HTML blocks, actions, and custom image placements.

## [3.3.0] - 2026-10-11

### Added

- **Charts**: Built-in `chart` question supporting bar, horizontal bar, line, and donut chart visualizations based on live survey expressions.

### Fixed

- **JSON Editor**: Automatically apply schema changes without needing to switch tabs.

## [3.2.0] - 2026-10-10

### Added

- **RTL Support**: Designer text direction dynamically matches active vue-i18n locale (`fa`/`en`).

### Fixed

- **Buttons**: Explicitly mark all internal buttons with `type="button"`.

## [3.1.0] - 2026-10-08

### Added

- **JSON Editor Tab**: Syntax-highlighted and formatted JSON editor tab directly in FormBuilder.

## [3.0.0] - 2026-09-29

### Added

- Initial major release as `vue3-survey-builder`: Visual form designer powered by SurveyJS Creator, AI assistant prompt provider, custom async dropdown questions, and bilingual English/Persian support.

import { computed, defineComponent, h, resolveDynamicComponent, type Component, type PropType } from "vue";
import { Serializer, type ItemValue, type LocalizableString, type QuestionSelectBase } from "survey-core";
import { ComponentFactory, useBase, useLocString } from "survey-vue3-ui";
import { TONES, normalizeTone, type Tone } from "./tones";

export interface OptionDescription {
  text: string;
  /** The description's colour, "" for the default look. */
  tone: Tone | "";
}

type DescribedItem = ItemValue & { description?: unknown; descriptionTone?: unknown; locDescription?: LocalizableString };

/** An option's own description, in the survey's language; undefined for an option without one. */
export function optionDescription(item: ItemValue): OptionDescription | undefined {
  const { description, descriptionTone } = item as DescribedItem;
  const text = String(description ?? "").trim();
  return text ? { text, tone: normalizeTone(descriptionTone) } : undefined;
}

/** Whether the options are drawn as cards: one described option is enough, so that they all match. */
export function hasOptionDescriptions(choices: ItemValue[]): boolean {
  return choices.some((item) => optionDescription(item));
}

/** The description inside a card. It is a second label of the option's input: clicking it picks the option. */
const OptionDescriptionLabel = defineComponent({
  props: {
    question: { type: Object as PropType<QuestionSelectBase>, required: true },
    item: { type: Object as PropType<DescribedItem>, required: true },
  },
  setup(props) {
    // Follows the text and the survey's language
    const text = useLocString(() => props.item.locDescription!);
    const described = computed(() => (void text.value, optionDescription(props.item)));
    return () =>
      described.value &&
      h(
        "label",
        {
          for: props.question.getItemId(props.item),
          class: "fb-option-card__description",
          // As on SurveyJS's own label: an answer given with the mouse may turn the page by itself
          onMousedown: () => (props.question as { onMouseDown?: () => void }).onMouseDown?.(),
        },
        h(
          "span",
          {
            dir: "auto",
            class: ["fb-option-card__text", described.value.tone && `fb-tone fb-tone--${described.value.tone}`],
          },
          described.value.text,
        ),
      );
  },
});

const wrapped = new WeakSet<object>();

/** SurveyJS's option component, inside a card when the question's options have descriptions. */
function withCard(original: string | Component): Component {
  const component = defineComponent({
    name: "FbOptionCard",
    inheritAttrs: false,
    props: {
      question: { type: Object as PropType<QuestionSelectBase>, required: true },
      item: { type: Object as PropType<ItemValue>, required: true },
      hideLabel: Boolean,
    },
    setup(props, { attrs }) {
      useBase(() => props.item);
      return () => {
        const { question, item } = props;
        const option = h(resolveDynamicComponent(original) as Component, { ...attrs, ...props });
        // A matrix cell shows the input alone
        if (props.hideLabel || !hasOptionDescriptions(question.visibleChoices)) return option;
        return h(
          "div",
          {
            class: [
              "fb-option-card",
              {
                "fb-option-card--checked": question.isItemSelected(item),
                "fb-option-card--disabled": !question.getItemEnabled(item),
              },
            ],
          },
          [option, optionDescription(item) && h(OptionDescriptionLabel, { question, item: item as DescribedItem })],
        );
      };
    },
  });
  wrapped.add(component);
  return component;
}

const ITEM_COMPONENTS = ["survey-radiogroup-item", "survey-checkbox-item"];

let registered = false;

/**
 * Gives every option of a choice question a `description`: a note shown with
 * the option before it is picked, where a `hint` shows after. Radio groups and
 * checkboxes then draw their options as cards (styled in
 * sv-creator-bridge.css); the chat does the same. Idempotent, so both entries
 * can call it.
 */
export default function registerOptionDescriptions(): void {
  if (registered) return;
  registered = true;

  Serializer.addProperty("choiceitem", {
    name: "description",
    displayName: "Description",
    type: "text",
    isLocalizable: true,
    isSerializable: true,
  });
  Serializer.addProperty("choiceitem", {
    name: "descriptionTone",
    displayName: "Description color",
    type: "dropdown",
    choices: ["none", ...TONES],
    default: "none",
  });

  const factory = ComponentFactory.Instance;
  for (const name of ITEM_COMPONENTS) factory.registerComponent(name, withCard(factory.getComponent(name)));
  // `app.use(surveyPlugin)` registers SurveyJS's components again
  const register = factory.registerComponent.bind(factory);
  factory.registerComponent = (name, component) =>
    register(name, ITEM_COMPONENTS.includes(name) && !wrapped.has(component) ? withCard(component) : component);
}

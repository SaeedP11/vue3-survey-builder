import { JsonObject, Question, QuestionSelectBase, Serializer } from "survey-core";
import { selectedOptionHintItems } from "./registerOptionHints";
import { TONES, mostSevereTone, normalizeTone, type Tone } from "./tones";

/**
 * The colour of a question's description: the most severe tone among the
 * option hints shown with it, else the question's own `descriptionTone`.
 */
export function descriptionToneOf(question: Question): Tone | "" {
  const hints =
    "visibleChoices" in question
      ? selectedOptionHintItems(question as QuestionSelectBase)
      : [];
  return (
    mostSevereTone(hints.map((h) => h.tone)) ||
    normalizeTone((question as { descriptionTone?: unknown }).descriptionTone)
  );
}

/** [text property, tone property] pairs that the JSON writes as one `{ text, tone }` object. */
const TONED = [
  ["description", "descriptionTone"],
  ["hint", "hintTone"],
] as const;

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

/**
 * Reads `description: { text, tone }` and `hint: { text, tone }` (a localized
 * text may sit in `text`) into the text and tone properties. A localized
 * string ({ default, fa }) has neither key, so it is left alone.
 */
export function splitToneJson<T>(json: T, type: string): T {
  if (!isPlainObject(json)) return json;
  let out: Record<string, unknown> | undefined;
  for (const [textKey, toneKey] of TONED) {
    const value = json[textKey];
    if (!isPlainObject(value) || !("text" in value || "tone" in value)) continue;
    if (!Serializer.findProperty(type, toneKey)) continue;
    out ??= { ...json };
    delete out[textKey];
    if (value.text !== undefined) out[textKey] = value.text;
    if (value.tone !== undefined) out[toneKey] = value.tone;
  }
  return (out ?? json) as T;
}

let registered = false;

/**
 * Lets a question description and an option hint take a colour (info,
 * success, warning, danger): `descriptionTone` on every question and
 * `hintTone` on every choice, both edited in the designer. Classic mode gets
 * the colour as `fb-tone--<tone>` classes on the description (styled in
 * sv-creator-bridge.css), chat mode on its notes. Idempotent, so both entries
 * can call it.
 */
export default function registerDescriptionTones(): void {
  if (registered) return;
  registered = true;

  const restyle = (obj: { setPropertyValue: (n: string, v: unknown) => void; updateElementCss?: (r?: boolean) => void }, name: string, v: unknown) => {
    obj.setPropertyValue(name, v);
    obj.updateElementCss?.(true);
  };

  Serializer.addProperty("question", {
    name: "descriptionTone",
    displayName: "Description color",
    type: "dropdown",
    choices: ["none", ...TONES],
    default: "none",
    category: "general",
    onSetValue: (obj: any, value: unknown) => restyle(obj, "descriptionTone", value),
  });
  Serializer.addProperty("itemvalue", {
    name: "hintTone",
    displayName: "Hint color",
    type: "dropdown",
    choices: ["none", ...TONES],
    default: "none",
    // the hint's colour restyles the description of the question it is picked in
    onSetValue: (obj: any, value: unknown) => {
      obj.setPropertyValue("hintTone", value);
      (obj.locOwner as { updateElementCss?: (r?: boolean) => void } | undefined)?.updateElementCss?.(true);
    },
  });

  // JSON: `description` and `hint` carry their tone as `{ text, tone }`
  const onSerializing = Serializer.onSerializingProperty;
  Serializer.onSerializingProperty = (obj, prop, value, result) => {
    const pair = TONED.find(([, toneKey]) => toneKey === prop.name);
    if (!pair) return onSerializing ? onSerializing(obj, prop, value, result) : false;
    const text = result[pair[0]];
    result[pair[0]] = text === undefined ? { tone: value } : { text, tone: value };
    return true;
  };
  const jsonProto = JsonObject.prototype as unknown as {
    toObjectCore: (json: unknown, obj: { getType?: () => string }, options?: unknown) => void;
  };
  const toObjectCore = jsonProto.toObjectCore;
  jsonProto.toObjectCore = function (this: unknown, json, obj, options) {
    toObjectCore.call(this, obj.getType ? splitToneJson(json, obj.getType()) : json, obj, options);
  };

  const proto = Question.prototype as unknown as {
    onCalcCssClasses: (classes: { description?: string }) => void;
  };
  const onCalcCssClasses = proto.onCalcCssClasses;
  proto.onCalcCssClasses = function (this: Question, classes) {
    onCalcCssClasses.call(this, classes);
    const tone = descriptionToneOf(this);
    if (tone && typeof classes.description === "string") {
      classes.description += ` fb-tone fb-tone--${tone}`;
    }
  };
}

import { Model, Serializer, type Question } from "survey-core";
import { describe, expect, test } from "vitest";
import registerOptionHints from "../../src/utils/registerOptionHints.ts";
import registerDescriptionTones, {
  descriptionToneOf,
} from "../../src/utils/registerDescriptionTones.ts";
import { mostSevereTone, normalizeTone } from "../../src/utils/tones.ts";

registerOptionHints();
registerDescriptionTones();

const survey = (question: object) => new Model({ elements: [{ name: "q", ...question }] });
const descriptionClass = (q: Question) => (q.cssClasses as { description: string }).description;

describe("tones", () => {
  test("normalizeTone keeps the four tones and drops anything else", () => {
    expect(normalizeTone("warning")).toBe("warning");
    expect(normalizeTone("none")).toBe("");
    expect(normalizeTone("purple")).toBe("");
    expect(normalizeTone(undefined)).toBe("");
  });

  test("mostSevereTone ranks danger over warning over info over success", () => {
    expect(mostSevereTone(["info", "danger", "warning"])).toBe("danger");
    expect(mostSevereTone(["success", "info"])).toBe("info");
    expect(mostSevereTone(["", "none"])).toBe("");
  });
});

describe("description tone", () => {
  test("questions and choices have serializable tone properties", () => {
    expect(Serializer.findProperty("question", "descriptionTone")?.isSerializable).toBe(true);
    expect(Serializer.findProperty("itemvalue", "hintTone")?.isSerializable).toBe(true);
  });

  test("the description gets the tone's classes, and none without a tone", () => {
    const toned = survey({ type: "text", description: "Note", descriptionTone: "warning" });
    const q = toned.getQuestionByName("q");
    expect(descriptionToneOf(q)).toBe("warning");
    expect(descriptionClass(q)).toContain("fb-tone--warning");

    const plain = survey({ type: "text", description: "Note" }).getQuestionByName("q");
    expect(descriptionClass(plain)).not.toContain("fb-tone");
    expect(plain.toJSON().descriptionTone).toBeUndefined();
  });

  test("the JSON carries description and hint as { text, tone }", () => {
    const json = {
      type: "radiogroup",
      name: "q",
      description: { text: "Guide", tone: "info" },
      choices: [{ value: "yes", hint: { text: "Refer", tone: "danger" } }, { value: "no", hint: "Fine" }, "x"],
    };
    const q = survey(json).getQuestionByName("q") as unknown as {
      description: string;
      descriptionTone: string;
      choices: { hint: string; hintTone: string }[];
      toJSON: () => any;
    };
    expect(q.description).toBe("Guide");
    expect(q.descriptionTone).toBe("info");
    expect(q.choices[0]).toMatchObject({ hint: "Refer", hintTone: "danger" });
    expect(q.choices[1]).toMatchObject({ hint: "Fine", hintTone: "none" });
    const out = q.toJSON();
    expect(out.description).toEqual({ text: "Guide", tone: "info" });
    expect(out.descriptionTone).toBeUndefined();
    expect(out.choices[0]).toEqual({ value: "yes", hint: { text: "Refer", tone: "danger" } });
    expect(out.choices[1].hint).toBe("Fine");
  });

  test("a localized description keeps its locales and the old tone keys still load", () => {
    const q = survey({
      type: "text",
      description: { text: { default: "Note", fa: "یادداشت" }, tone: "warning" },
    }).getQuestionByName("q");
    expect(q.toJSON().description).toEqual({ text: { default: "Note", fa: "یادداشت" }, tone: "warning" });
    const old = survey({ type: "text", description: "Note", descriptionTone: "info" }).getQuestionByName("q");
    expect(descriptionToneOf(old)).toBe("info");
    expect(old.toJSON().description).toEqual({ text: "Note", tone: "info" });
    const loc = survey({ type: "text", description: { default: "Note", fa: "x" } }).getQuestionByName("q");
    expect(loc.toJSON().description).toEqual({ default: "Note", fa: "x" });
  });

  test("changing the tone restyles the description", () => {
    const q = survey({ type: "text", description: "Note", descriptionTone: "info" }).getQuestionByName("q");
    expect(descriptionClass(q)).toContain("fb-tone--info");
    (q as unknown as { descriptionTone: string }).descriptionTone = "danger";
    expect(descriptionClass(q)).toContain("fb-tone--danger");
    expect(descriptionClass(q)).not.toContain("fb-tone--info");
  });

  test("a picked option's hint tone wins over the description's, and goes with the answer", () => {
    const q = survey({
      type: "radiogroup",
      description: "Guide",
      descriptionTone: "info",
      choices: [
        { value: "yes", hint: "Refer", hintTone: "danger" },
        { value: "no", hint: "Fine" },
      ],
    }).getQuestionByName("q");
    expect(descriptionToneOf(q)).toBe("info");
    q.value = "yes";
    expect(descriptionToneOf(q)).toBe("danger");
    expect(descriptionClass(q)).toContain("fb-tone--danger");
    q.value = "no";
    expect(descriptionToneOf(q)).toBe("info");
    expect(descriptionClass(q)).toContain("fb-tone--info");
    expect(descriptionClass(q)).not.toContain("fb-tone--danger");
  });
});

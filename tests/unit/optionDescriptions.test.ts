import { mount } from "@vue/test-utils";
import { Model, Serializer, type QuestionSelectBase } from "survey-core";
import { ComponentFactory, SurveyComponent, surveyPlugin } from "survey-vue3-ui";
import { afterEach, describe, expect, test } from "vitest";
import "../../src/runtime.ts";
import SurveyChat from "../../src/components/chat/SurveyChat.vue";
import { optionDescription } from "../../src/utils/registerOptionDescriptions.ts";
import { createTestI18n, flush } from "./helpers.ts";

const CHOICES = [
  { value: "asthma", text: "Asthma", description: "Starts before 35" },
  { value: "tb", text: "TB", description: { text: "Contact with a patient", tone: "warning" } },
  { value: "none", text: "Neither" },
];
const form = (type = "checkbox", extra: object = {}) => ({ elements: [{ type, name: "dx", title: "Which?", choices: CHOICES, ...extra }] });
const itemsOf = (survey: Model) => (survey.getQuestionByName("dx") as QuestionSelectBase).visibleChoices;

async function classic(json: object, plugins: any[] = []) {
  const survey = new Model(json);
  const wrapper = mount(SurveyComponent, { props: { model: survey }, global: { plugins }, attachTo: document.body });
  await flush();
  const cards = () => wrapper.findAll(".fb-option-card");
  return { survey, wrapper, cards };
}

async function chat(json: object) {
  const survey = new Model(json);
  const wrapper = mount(SurveyChat, {
    global: { plugins: [createTestI18n()] },
    props: { model: survey, persona: { typingSpeedMs: 0 } },
    attachTo: document.body,
  });
  await flush();
  return { survey, wrapper, cards: () => wrapper.findAll("footer [data-option-card]") };
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("an option's description", () => {
  test("is a property of choices, read and written with its colour", () => {
    expect(Serializer.findProperty("choiceitem", "description")).toBeTruthy();
    const survey = new Model(form());
    expect(itemsOf(survey).map(optionDescription)).toEqual([
      { text: "Starts before 35", tone: "" },
      { text: "Contact with a patient", tone: "warning" },
      undefined,
    ]);
    expect(survey.toJSON().pages[0].elements[0].choices).toEqual(CHOICES);
  });

  test("may be localized", () => {
    const survey = new Model(form("radiogroup", { choices: [{ value: 1, description: { default: "Dry", fa: "خشک" } }] }));
    expect(optionDescription(itemsOf(survey)[0])?.text).toBe("Dry");
    survey.locale = "fa";
    expect(optionDescription(itemsOf(survey)[0])?.text).toBe("خشک");
  });
});

describe("classic mode", () => {
  test.each(["radiogroup", "checkbox"])("%s draws a card per option, its description there before choosing", async (type) => {
    const { survey, cards } = await classic(form(type));
    expect(survey.getValue("dx")).toBeUndefined();
    expect(cards().map((c) => c.text())).toEqual([
      expect.stringMatching(/Asthma\s*Starts before 35/),
      expect.stringMatching(/TB\s*Contact with a patient/),
      "Neither",
    ]);
    expect(cards()[1].find(".fb-tone--warning").exists()).toBe(true);
  });

  test("clicking the description picks the option", async () => {
    const { survey, cards } = await classic(form());
    (cards()[0].get(".fb-option-card__description").element as HTMLElement).click();
    await flush();
    expect(survey.getValue("dx")).toEqual(["asthma"]);
    expect(cards().map((c) => c.classes("fb-option-card--checked"))).toEqual([true, false, false]);
  });

  test("a question without descriptions looks as before", async () => {
    const { wrapper, cards } = await classic(form("checkbox", { choices: ["a", "b"] }));
    expect(cards()).toHaveLength(0);
    expect(wrapper.findAll(".sd-item")).toHaveLength(2);
  });

  test("the Other option's comment is inside its card", async () => {
    const { survey, cards } = await classic(form("radiogroup", { showOtherItem: true }));
    survey.setValue("dx", "other");
    await flush();
    expect(cards().at(-1)?.find("textarea, input:not([type=radio])").exists()).toBe(true);
  });

  test("the text follows an edit and the survey's language", async () => {
    const { survey, cards } = await classic(form("radiogroup", { choices: [{ value: 1, description: { default: "Dry", fa: "خشک" } }] }));
    (itemsOf(survey)[0] as unknown as { description: string }).description = "Wet";
    await flush();
    expect(cards()[0].text()).toContain("Wet");
    survey.locale = "fa";
    await flush();
    expect(cards()[0].text()).toContain("خشک");
  });

  test("cards survive app.use(surveyPlugin)", async () => {
    const before = ["survey-radiogroup-item", "survey-checkbox-item"].map((n) => ComponentFactory.Instance.getComponent(n));
    try {
      const { cards } = await classic(form(), [surveyPlugin]);
      expect(cards()).toHaveLength(3);
    } finally {
      ["survey-radiogroup-item", "survey-checkbox-item"].forEach((n, i) => ComponentFactory.Instance.registerComponent(n, before[i]));
    }
  });
});

describe("chat mode", () => {
  test("checkbox cards show the descriptions first, and several can be picked", async () => {
    const { survey, wrapper, cards } = await chat(form());
    expect(cards()[0].text()).toContain("Starts before 35");
    await cards()[0].trigger("click");
    await cards()[1].trigger("click");
    expect(cards().map((c) => c.attributes("aria-pressed"))).toEqual(["true", "true", "false"]);
    await wrapper.findAll("footer button").find((b) => b.text().startsWith("Confirm"))!.trigger("click");
    await flush();
    expect(survey.getValue("dx")).toEqual(["asthma", "tb"]);
  });

  test("a radio group's card answers at once", async () => {
    const { survey, cards } = await chat(form("radiogroup"));
    await cards()[1].trigger("click");
    await flush();
    expect(survey.getValue("dx")).toBe("tb");
  });

  test("a dropdown lists the descriptions; plain options stay buttons", async () => {
    const dropdown = await chat(form("dropdown"));
    expect(dropdown.wrapper.get("footer").text()).toContain("Starts before 35");
    expect((await chat(form("checkbox", { choices: ["a"] }))).cards()).toHaveLength(0);
  });
});

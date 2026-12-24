import { mount } from "@vue/test-utils";
import { describe, expect, test } from "vitest";
import { Model } from "survey-core";
import SurveyChat from "../../src/components/chat/SurveyChat.vue";
import { createTestI18n, flush } from "./helpers.ts";

const json = {
  elements: [
    { type: "radiogroup", name: "r", title: "R?", choices: ["Red", "Blue"] },
    { type: "text", name: "t", title: "T?" },
  ],
};

describe("SurveyChat footer", () => {
  test("options without a composer for choices, composer for text", async () => {
    const survey = new Model(json);
    const wrapper = mount(SurveyChat, {
      global: { plugins: [createTestI18n("en")] },
      props: { model: survey, persona: { typingSpeedMs: 0 } },
    });
    await flush();
    let footer = wrapper.find("footer");
    expect(footer.text()).toContain("Red");
    expect(footer.find("form").exists()).toBe(false);
    await footer.findAll("button").filter((b) => b.text().includes("Blue"))[0].trigger("click");
    await flush();
    footer = wrapper.find("footer");
    expect(footer.find("form").exists()).toBe(true);
    expect(footer.find("input").exists()).toBe(true);
  });
});

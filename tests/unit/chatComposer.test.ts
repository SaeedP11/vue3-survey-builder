import { mount } from "@vue/test-utils";
import { describe, expect, test } from "vitest";
import { Model } from "survey-core";
import ChatSurvey from "../../src/components/ChatSurvey.vue";
import SurveyChat from "../../src/components/chat/SurveyChat.vue";
import { createTestI18n, flush } from "./helpers.ts";

const json = {
  elements: [
    { type: "radiogroup", name: "r", title: "R?", choices: ["Red", "Blue"] },
    { type: "text", name: "t", title: "T?" },
  ],
};

describe.each([
  ["ChatSurvey", ChatSurvey, { typingDelay: 0 }],
  ["SurveyChat", SurveyChat, { persona: { typingSpeedMs: 0 } }],
])("%s footer", (_name, Comp, extra) => {
  test("options without a composer for choices, composer for text", async () => {
    const survey = new Model(json);
    const wrapper = mount(Comp as never, {
      global: { plugins: [createTestI18n("en")] },
      props: { model: survey, ...extra } as never,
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

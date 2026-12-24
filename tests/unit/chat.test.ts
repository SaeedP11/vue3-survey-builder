import { mount } from "@vue/test-utils";
import { describe, expect, test, vi } from "vitest";
import { Model } from "survey-core";
import { createTestI18n, flush } from "./helpers";
import { useSurveyChat } from "../../src/composables/useSurveyChat";
import { chatQuestionRegistry, ChatQuestionRegistry } from "../../src/components/chat/registry";
import "../../src/utils/surveyProperties";
import registerOptionHints from "../../src/utils/registerOptionHints";
import registerDescriptionTones from "../../src/utils/registerDescriptionTones";
import "../../src/components/chat/registerBuiltInQuestions";
import ChatInputCheckbox from "../../src/components/chat/questions/ChatInputCheckbox.vue";
import SurveyChat from "../../src/components/chat/SurveyChat.vue";
import SurveyChatWidget from "../../src/components/chat/SurveyChatWidget.vue";
import SurveyChatModal from "../../src/components/chat/SurveyChatModal.vue";
import SurveyChatInline from "../../src/components/chat/SurveyChatInline.vue";
import { defineComponent, h } from "vue";

registerOptionHints();
registerDescriptionTones();

describe("useSurveyChat composable", () => {
  const sampleSurveyJson = {
    title: "Customer Feedback",
    pages: [
      {
        name: "page1",
        elements: [
          {
            type: "text",
            name: "customerName",
            title: "What is your name?",
            isRequired: true,
          },
          {
            type: "radiogroup",
            name: "experience",
            title: "How was your experience?",
            choices: [
              { value: "good", text: "Good" },
              { value: "bad", text: "Bad" },
            ],
            isRequired: true,
          },
          {
            type: "comment",
            name: "feedbackDetail",
            title: "What went wrong?",
            visibleIf: "{experience} = 'bad'",
            isRequired: true,
          },
          {
            type: "rating",
            name: "score",
            title: "Rate us from 1 to 5",
            rateMin: 1,
            rateMax: 5,
          },
        ],
      },
    ],
  };

  test("initializes greeting and first question without typing delay", async () => {
    const model = new Model(sampleSurveyJson);
    const chat = useSurveyChat(model, {
      persona: {
        name: "Support Bot",
        greeting: "Hello, welcome!",
        typingSpeedMs: 0,
      },
    });

    chat.start();
    await flush();

    expect(chat.messages.value.length).toBe(2);
    expect(chat.messages.value[0].sender).toBe("bot");
    expect(chat.messages.value[0].text).toBe("Hello, welcome!");

    expect(chat.messages.value[1].sender).toBe("bot");
    expect(chat.messages.value[1].questionName).toBe("customerName");
    expect(chat.activeQuestion.value?.name).toBe("customerName");
  });

  test("the survey's chatConfig.greeting wins over the persona greeting", async () => {
    const model = new Model({ ...sampleSurveyJson, chatConfig: { greeting: "Hi from the survey" } });
    const chat = useSurveyChat(model, {
      persona: { greeting: "Hello, welcome!", typingSpeedMs: 0 },
    });

    chat.start();
    await flush();

    expect(chat.messages.value[0].text).toBe("Hi from the survey");
    expect(chat.activeQuestion.value?.name).toBe("customerName");
  });

  test("chatConfig.startButton holds the first question until begin()", async () => {
    const model = new Model({
      ...sampleSurveyJson,
      chatConfig: { greeting: "Hi", startButton: "Go" },
    });
    const chat = useSurveyChat(model, { persona: { typingSpeedMs: 0 } });

    chat.start();
    await flush();
    expect(chat.messages.value.length).toBe(1);
    expect(chat.activeQuestion.value).toBeNull();
    expect(chat.startButtonLabel.value).toBe("Go");

    chat.begin();
    await flush();
    expect(chat.startButtonLabel.value).toBeNull();
    expect(chat.activeQuestion.value?.name).toBe("customerName");
  });

  test("a question's description is pushed as a hint message, not a plain bot bubble", async () => {
    const chat = useSurveyChat(
      new Model({ elements: [{ type: "text", name: "q1", title: "Q", description: "Note" }] }),
      { persona: { typingSpeedMs: 0 } },
    );
    chat.start();
    await flush();
    const [question, note] = chat.messages.value;
    expect(question.hint).toBeUndefined();
    expect(note).toMatchObject({ text: "Note", hint: true });
  });

  test("the hint of a picked option follows the answer as a hint note", async () => {
    const chat = useSurveyChat(
      new Model({
        elements: [
          {
            type: "radiogroup",
            name: "cyanosis",
            title: "Cyanosis",
            choices: [
              { value: "yes", text: "Yes", hint: "Needs <b>cardiac</b> care" },
              { value: "no", text: "No" },
            ],
          },
          { type: "text", name: "next", title: "Next" },
        ],
      }),
      { persona: { typingSpeedMs: 0 } },
    );
    chat.start();
    await flush();
    await chat.submitAnswer(chat.activeQuestion.value!, "yes");
    await flush();
    const [, answer, hint, nextQuestion] = chat.messages.value;
    expect(answer.sender).toBe("user");
    expect(hint).toMatchObject({ sender: "bot", hint: true, answerHint: true, text: "Needs &lt;b>cardiac&lt;/b> care" });
    expect(nextQuestion.questionName).toBe("next");

    // an option without a hint adds no note
    const quiet = useSurveyChat(
      new Model({
        elements: [
          {
            type: "radiogroup",
            name: "cyanosis",
            choices: [{ value: "yes", hint: "Hint" }, { value: "no" }],
          },
        ],
      }),
      { persona: { typingSpeedMs: 0 } },
    );
    quiet.start();
    await flush();
    await quiet.submitAnswer(quiet.activeQuestion.value!, "no");
    expect(quiet.messages.value.some((m) => m.hint)).toBe(false);
  });

  test("description and option hint notes carry their tone", async () => {
    const chat = useSurveyChat(
      new Model({
        elements: [
          {
            type: "radiogroup",
            name: "q1",
            title: "Q",
            description: "Guide",
            descriptionTone: "info",
            choices: [{ value: "yes", hint: "Refer", hintTone: "danger" }, { value: "no" }],
          },
        ],
      }),
      { persona: { typingSpeedMs: 0 } },
    );
    chat.start();
    await flush();
    expect(chat.messages.value[1]).toMatchObject({ hint: true, tone: "info" });
    await chat.submitAnswer(chat.activeQuestion.value!, "yes");
    expect(chat.messages.value.find((m) => m.answerHint)).toMatchObject({ text: "Refer", tone: "danger" });
  });

  test("showCompletedPage: false leaves out the closing bot message", async () => {
    const answerAll = async (json: object) => {
      const chat = useSurveyChat(new Model(json), { persona: { typingSpeedMs: 0 } });
      chat.start();
      await flush();
      await chat.submitAnswer(chat.activeQuestion.value!, "Alice");
      await flush();
      await chat.submitAnswer(chat.activeQuestion.value!, "good");
      await flush();
      await chat.submitAnswer(chat.activeQuestion.value!, 5);
      await flush();
      return chat;
    };

    const shown = await answerAll({ ...sampleSurveyJson, completedHtml: "Thanks!" });
    expect(shown.messages.value.at(-1)?.text).toBe("Thanks!");

    const hidden = await answerAll({ ...sampleSurveyJson, completedHtml: "Thanks!", showCompletedPage: false });
    expect(hidden.isCompleted.value).toBe(true);
    expect(hidden.messages.value.some((m) => m.text === "Thanks!")).toBe(false);
  });

  test("a checkbox answer shows the choice texts, and a dash when empty", async () => {
    const json = {
      pages: [
        {
          name: "p",
          elements: [
            {
              type: "checkbox",
              name: "risks",
              choices: [
                { value: "family_history", text: "Family history" },
                { value: "smoking", text: "Smoking" },
              ],
            },
          ],
        },
      ],
    };
    const answer = async (value: string[]) => {
      const chat = useSurveyChat(new Model(json), { persona: { typingSpeedMs: 0 } });
      chat.start();
      await flush();
      await chat.submitAnswer(chat.activeQuestion.value!, value);
      return chat.messages.value.find((m) => m.sender === "user")?.renderedDisplayValue;
    };

    expect(await answer(["family_history", "smoking"])).toBe("Family history, Smoking");
    expect(await answer([])).toBe("—");
  });

  test("validates required questions and rejects empty answers", async () => {
    const model = new Model(sampleSurveyJson);
    const chat = useSurveyChat(model, { persona: { typingSpeedMs: 0 } });
    chat.start();
    await flush();

    const q1 = chat.activeQuestion.value!;
    const success = await chat.submitAnswer(q1, "");

    expect(success).toBe(false);
    expect(chat.errorMessage.value).toBeTruthy();
    expect(chat.activeQuestion.value?.name).toBe("customerName");
  });

  test("advances and follows conditional branching (visibleIf)", async () => {
    const model = new Model(sampleSurveyJson);
    const chat = useSurveyChat(model, { persona: { typingSpeedMs: 0 } });
    chat.start();
    await flush();

    // Answer Q1: customerName
    await chat.submitAnswer(chat.activeQuestion.value!, "Alice");
    await flush();

    expect(chat.activeQuestion.value?.name).toBe("experience");

    // Answer Q2: experience = 'good' -> feedbackDetail should be SKIPPED because visibleIf: "{experience} = 'bad'"
    await chat.submitAnswer(chat.activeQuestion.value!, "good");
    await flush();

    expect(chat.activeQuestion.value?.name).toBe("score");
  });

  test("shows conditional question when visibleIf condition is met", async () => {
    const model = new Model(sampleSurveyJson);
    const chat = useSurveyChat(model, { persona: { typingSpeedMs: 0 } });
    chat.start();
    await flush();

    // Answer Q1: customerName
    await chat.submitAnswer(chat.activeQuestion.value!, "Bob");
    await flush();

    // Answer Q2: experience = 'bad' -> feedbackDetail SHOULD be presented
    await chat.submitAnswer(chat.activeQuestion.value!, "bad");
    await flush();

    expect(chat.activeQuestion.value?.name).toBe("feedbackDetail");
  });

  test("completes survey when all visible questions are answered", async () => {
    const model = new Model(sampleSurveyJson);
    const completeSpy = vi.fn();
    model.onComplete.add(completeSpy);

    const chat = useSurveyChat(model, { persona: { typingSpeedMs: 0 } });
    chat.start();
    await flush();

    await chat.submitAnswer(chat.activeQuestion.value!, "Alice");
    await flush();
    await chat.submitAnswer(chat.activeQuestion.value!, "good");
    await flush();
    await chat.submitAnswer(chat.activeQuestion.value!, 5);
    await flush();

    expect(chat.isCompleted.value).toBe(true);
    expect(chat.activeQuestion.value).toBeNull();
    expect(completeSpy).toHaveBeenCalledTimes(1);
    expect(model.data).toMatchObject({
      customerName: "Alice",
      experience: "good",
      score: 5,
    });
  });

  test("editAnswer rolls back message stream and re-presents question", async () => {
    const model = new Model(sampleSurveyJson);
    const chat = useSurveyChat(model, { persona: { typingSpeedMs: 0 } });
    chat.start();
    await flush();

    await chat.submitAnswer(chat.activeQuestion.value!, "Alice");
    await flush();
    expect(chat.activeQuestion.value?.name).toBe("experience");

    // Roll back Q1 answer (message index 1 is user answer)
    const userMsgIndex = chat.messages.value.findIndex((m) => m.sender === "user");
    expect(userMsgIndex).toBeGreaterThan(-1);

    chat.editAnswer(userMsgIndex);
    await flush();

    expect(chat.activeQuestion.value?.name).toBe("customerName");
    expect(model.getValue("customerName")).toBeUndefined();
  });
});

describe("chatQuestionRegistry", () => {
  test("allows custom question registration", () => {
    const registry = new ChatQuestionRegistry();
    const DummyComponent = defineComponent({ render: () => h("div", "dummy") });

    registry.register("myCustomType", {
      component: DummyComponent,
      placement: "inline",
      formatHistoryDisplay: (val) => `custom: ${val}`,
    });

    expect(registry.has("mycustomtype")).toBe(true);
    expect(registry.get("mycustomtype")?.placement).toBe("inline");

    const q = { getType: () => "mycustomtype", displayValue: "" } as any;
    expect(registry.formatValue("123", q)).toBe("custom: 123");
  });

  test("the checkbox's none item excludes the other choices", async () => {
    const model = new Model({
      elements: [
        { type: "checkbox", name: "c", choices: ["a", "b"], showNoneItem: true, noneText: "None" },
      ],
    });
    const wrapper = mount(ChatInputCheckbox, {
      props: { question: model.getQuestionByName("c") as any },
      global: { plugins: [createTestI18n()] },
    });
    const pick = async (text: string) => {
      await wrapper.findAll("button").find((b) => b.text().includes(text))!.trigger("click");
    };
    const confirm = async () => {
      await wrapper.findAll("button").at(-1)!.trigger("click");
      return wrapper.emitted("submit")!.at(-1)![0];
    };

    await pick("a");
    await pick("b");
    await pick("None");
    expect(await confirm()).toEqual(["none"]);
    await pick("a");
    expect(await confirm()).toEqual(["a"]);
  });

  test("has built-in types registered in global registry", () => {
    expect(chatQuestionRegistry.has("radiogroup")).toBe(true);
    expect(chatQuestionRegistry.has("checkbox")).toBe(true);
    expect(chatQuestionRegistry.has("rating")).toBe(true);
    expect(chatQuestionRegistry.has("matrix")).toBe(true);
    expect(chatQuestionRegistry.has("file")).toBe(true);
    expect(chatQuestionRegistry.has("signaturepad")).toBe(true);
  });
});

describe("SurveyChat components", () => {
  const i18n = createTestI18n();
  const simpleSurvey = {
    pages: [
      {
        name: "p1",
        elements: [
          { type: "text", name: "q1", title: "Question 1" },
        ],
      },
    ],
  };

  test("SurveyChat renders header and messages", async () => {
    const wrapper = mount(SurveyChat, {
      props: {
        json: simpleSurvey,
        persona: { name: "Test Bot", typingSpeedMs: 0 },
      },
      global: { plugins: [i18n] },
    });

    await flush();
    expect(wrapper.text()).toContain("Test Bot");
    expect(wrapper.text()).toContain("Question 1");
  });

  test("SurveyChat strips scripts, handlers and unsafe links from the survey's text, and keeps its formatting", async () => {
    const evil = '<img src="x" onerror="alert(1)"><script>alert(2)</script><a href="javascript:alert(3)">link</a>';
    const wrapper = mount(SurveyChat, {
      props: {
        json: {
          chatConfig: { greeting: `Greeting ${evil}` },
          completedHtml: `Completed ${evil}`,
          elements: [
            { type: "text", name: "q1", title: `<b>Title</b> ${evil}`, description: `Description ${evil}` },
          ],
        },
        persona: { typingSpeedMs: 0 },
      },
      global: { plugins: [i18n] },
    });
    await flush();
    await wrapper.find("form input").setValue("answer");
    await wrapper.find("form").trigger("submit");
    await flush();

    for (const text of ["Greeting", "Title", "Description", "Completed"]) {
      expect(wrapper.text()).toContain(text);
    }
    expect(wrapper.find("b").text()).toBe("Title");
    expect(wrapper.html()).not.toMatch(/onerror|<script|javascript:/i);
  });

  test("SurveyChat strips markup that an answer piped into a title carries", async () => {
    const wrapper = mount(SurveyChat, {
      props: {
        json: {
          elements: [
            { type: "text", name: "name", title: "Name" },
            { type: "text", name: "next", title: "Hello {name}" },
          ],
        },
        persona: { typingSpeedMs: 0 },
      },
      global: { plugins: [i18n] },
    });
    await flush();
    await wrapper.find("form input").setValue('Sara<img src="x" onerror="alert(1)">');
    await wrapper.find("form").trigger("submit");
    await flush();

    expect(wrapper.text()).toContain("Hello Sara");
    expect(wrapper.find("img[onerror]").exists()).toBe(false);
  });

  test("SurveyChat keeps a plain < and & in a title", async () => {
    const wrapper = mount(SurveyChat, {
      props: {
        json: { elements: [{ type: "text", name: "q1", title: "Is BP < 120 & stable?" }] },
        persona: { typingSpeedMs: 0 },
      },
      global: { plugins: [i18n] },
    });
    await flush();
    expect(wrapper.text()).toContain("Is BP < 120 & stable?");
  });

  test("SurveyChatWidget opens and closes on button click", async () => {
    const wrapper = mount(SurveyChatWidget, {
      props: {
        json: simpleSurvey,
        defaultOpen: false,
        persona: { typingSpeedMs: 0 },
      },
      global: { plugins: [i18n] },
    });

    expect(wrapper.find(".survey-chat-container").exists()).toBe(false);

    // Click launcher button
    await wrapper.find("button").trigger("click");
    expect(wrapper.find(".survey-chat-container").exists()).toBe(true);

    // Toggle close
    await wrapper.find("button").trigger("click");
    expect(wrapper.find(".survey-chat-container").exists()).toBe(false);
  });

  test("SurveyChatModal emits close on escape key", async () => {
    const wrapper = mount(SurveyChatModal, {
      props: {
        open: true,
        json: simpleSurvey,
        persona: { typingSpeedMs: 0 },
      },
      global: { plugins: [i18n] },
    });

    await flush();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(wrapper.emitted("close")).toBeTruthy();
  });

  test("SurveyChatInline mounts container with chat view", async () => {
    const wrapper = mount(SurveyChatInline, {
      props: {
        json: simpleSurvey,
        persona: { typingSpeedMs: 0 },
      },
      global: { plugins: [i18n] },
    });

    await flush();
    expect(wrapper.find(".survey-chat-inline-wrapper").exists()).toBe(true);
    expect(wrapper.find(".survey-chat-container").exists()).toBe(true);
  });
});

import { mount } from "@vue/test-utils";
import { Model, type SurveyModel } from "survey-core";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { nextTick } from "vue";
import "../../src/runtime.ts";
import SurveyChat from "../../src/components/chat/SurveyChat.vue";
import PersianDateTimePicker from "../../src/components/PersianDateTimePicker.vue";
import ChatPreviewModal from "../../src/components/ChatPreviewModal.vue";
import { useSurveyChat } from "../../src/composables/useSurveyChat.ts";
import { ICON_PICKER_KEY } from "../../src/provider/iconPickerKey.ts";
import { createTestI18n, flush, mountWithCreator, newCreator } from "./helpers.ts";

/** Mounts the chat over `json` with no typing delay; the model is the host's unless `own` is false. */
async function setup(json: object, { locale = "en", own = true, props = {} }: { locale?: string; own?: boolean; props?: object } = {}) {
  const survey = new Model(json);
  const wrapper = mount(SurveyChat, {
    global: { plugins: [createTestI18n(locale)] },
    props: { ...(own ? { model: survey } : { json }), persona: { typingSpeedMs: 0 }, ...props },
    attachTo: document.body,
  });
  await flush();
  const stream = () => wrapper.get(".survey-chat-stream").text();
  const button = (text: string) => wrapper.findAll("footer button").find((b) => b.text() === text);
  const click = async (text: string) => {
    const found = button(text);
    if (!found) throw new Error(`no "${text}" button in: ${wrapper.get("footer").text()}`);
    await found.trigger("click");
    await flush();
  };
  const type = async (text: string) => {
    await wrapper.get("footer form input, footer form textarea").setValue(text);
    await wrapper.get("footer form").trigger("submit");
    await flush();
  };
  /** The text of the user's last bubble. */
  const lastAnswer = () => wrapper.findAll(".survey-chat-stream .bg-blue-600").at(-1)?.text();
  return { wrapper, survey, stream, button, click, type, lastAnswer };
}

const NEXT = { type: "text", name: "next", title: "Next?" };

afterEach(() => {
  document.body.innerHTML = "";
  localStorage.clear();
});

describe("answering", () => {
  test("walks a survey to its end: choices, yes/no, text, with conditions", async () => {
    const { survey, stream, click, type, wrapper } = await setup({
      title: "Customer Satisfaction",
      elements: [
        { type: "radiogroup", name: "feedback", title: "How satisfied are you?", choices: ["Good", "Bad"] },
        { type: "text", name: "why", title: "What went wrong?", visibleIf: "{feedback} = 'Bad'" },
        { type: "boolean", name: "recommend", title: "Recommend us?" },
        { type: "comment", name: "more", title: "Anything else?" },
      ],
    });
    expect(wrapper.text()).toContain("Customer Satisfaction");
    await click("Good");
    expect(stream()).not.toContain("What went wrong?");
    await click("No");
    await type("Great");
    expect(survey.state).toBe("completed");
    expect(survey.data).toEqual({ feedback: "Good", recommend: false, more: "Great" });
    expect(wrapper.emitted("complete")).toEqual([[survey.data]]);
  });

  test("a yes/no question with its own values stores and shows those", async () => {
    const json = {
      elements: [
        { type: "boolean", name: "smokes", title: "Smoke?", valueTrue: "yes", valueFalse: "no", labelTrue: "I do", labelFalse: "I don't" },
        { type: "text", name: "quit", title: "When did you quit?", visibleIf: "{smokes} = 'no'" },
      ],
    };
    const { survey, stream, click, lastAnswer } = await setup(json);
    await click("I don't");
    expect(survey.getValue("smokes")).toBe("no");
    expect(lastAnswer()).toBe("I don't");
    expect(stream()).toContain("When did you quit?");
  });

  test("an answer is stored under valueName alone", async () => {
    const { survey, type } = await setup({ elements: [{ type: "text", name: "q1", valueName: "age", inputType: "number" }, NEXT] });
    await type("42");
    expect(survey.data).toEqual({ age: 42 });
  });

  test("a text question starts from the value it already has", async () => {
    const { survey, wrapper } = await setup({ elements: [{ type: "text", name: "city", defaultValue: "Tehran" }, NEXT] });
    expect(wrapper.get<HTMLInputElement>("footer input").element.value).toBe("Tehran");
    await wrapper.get("footer form").trigger("submit");
    await flush();
    expect(survey.getValue("city")).toBe("Tehran");
    expect(wrapper.get<HTMLInputElement>("footer input").element.value).toBe("");
  });

  test("an edited answer is asked again", async () => {
    const { wrapper, survey, stream, click } = await setup({
      elements: [{ type: "radiogroup", name: "pet", title: "Pick a pet", choices: ["Cat", "Dog"] }, NEXT],
    });
    await click("Cat");
    await wrapper.get("button[title='Edit answer']").trigger("click");
    await flush();
    expect(stream()).not.toContain("Next?");
    await click("Dog");
    expect(survey.getValue("pet")).toBe("Dog");
    expect(stream()).toContain("Next?");
  });
});

test("a restart after completing starts from an empty survey", async () => {
  const { wrapper, survey, type, stream } = await setup({ elements: [NEXT] });
  await type("x");
  expect(survey.state).toBe("completed");
  await wrapper.get("button[title='Restart']").trigger("click");
  await flush();
  expect(survey.data).toEqual({});
  expect(stream()).toContain("Next?");
  expect(wrapper.find("footer form").exists()).toBe(true);
});

test("a condition on a yes/no question's own value works", async () => {
  const { stream, click } = await setup({
    elements: [{ type: "boolean", name: "smoker", valueTrue: "yes", valueFalse: "no" }, { ...NEXT, visibleIf: "{smoker} = 'yes'" }],
  });
  await click("Yes");
  expect(stream()).toContain("Next?");
});

test("a number question takes a typed number", async () => {
  const { survey, type, lastAnswer } = await setup({ elements: [{ type: "text", inputType: "number", name: "age" }, NEXT] });
  await type("42");
  expect(survey.data).toEqual({ age: 42 });
  expect(lastAnswer()).toBe("42");
});

test("a rating with text values stores the value picked", async () => {
  const { survey, click } = await setup({
    elements: [{ type: "rating", name: "r", rateValues: [{ value: "low", text: "Low" }, { value: "high", text: "High" }] }, NEXT],
  });
  await click("High");
  expect(survey.data).toEqual({ r: "high" });
});

test("an image picker takes one image at once, or several with multiSelect", async () => {
  const picker = { type: "imagepicker", name: "p", choices: [{ value: "a", text: "Lion" }, { value: "b", text: "Tiger" }] };
  const one = await setup({ elements: [picker, NEXT] });
  await one.click("Lion");
  expect(one.survey.data).toEqual({ p: "a" });

  const many = await setup({ elements: [{ ...picker, multiSelect: true }, NEXT] });
  await many.click("Lion");
  await many.click("Tiger");
  expect(many.button("Lion")!.attributes("aria-pressed")).toBe("true");
  await many.click("Confirm");
  expect(many.survey.data).toEqual({ p: ["a", "b"] });
  expect(many.lastAnswer()).toBe("Lion, Tiger");
});

test("showProgress counts the questions done, not those that only show something", async () => {
  const json = { elements: [{ type: "html", name: "i", html: "Hi" }, { type: "boolean", name: "a" }, NEXT] };
  const { wrapper, click, type } = await setup(json, { props: { showProgress: true } });
  const shown = () => wrapper.get(".survey-chat-progress").text();
  expect(shown()).toBe("0 of 2");
  await click("Continue");
  expect(shown()).toBe("0 of 2");
  await click("Yes");
  expect(shown()).toBe("1 of 2");
  expect(wrapper.get("[role=progressbar]").attributes("aria-valuenow")).toBe("1");
  await type("x");
  expect(shown()).toBe("2 of 2");
  expect((await setup(json)).wrapper.find(".survey-chat-progress").exists()).toBe(false);
});

describe("page titles", () => {
  const ask = (name: string) => ({ type: "radiogroup", name, title: `${name}?`, isRequired: true, choices: ["Yes", "No"] });
  const PAGES = [
    { name: "p1", title: "History", elements: [ask("cough"), ask("sputum")] },
    { name: "p2", title: "Examination", elements: [ask("cyanosis")] },
  ];
  type Wrapper = Awaited<ReturnType<typeof setup>>["wrapper"];
  const titles = (wrapper: Wrapper) => wrapper.findAll(".survey-chat-page-title").map((el) => el.text());

  test("each page's title comes once, before its first question", async () => {
    const { wrapper, stream, click } = await setup({ pages: PAGES });
    expect(titles(wrapper)).toEqual(["History"]);
    await click("Yes");
    expect(titles(wrapper)).toEqual(["History"]);
    await click("Yes");
    expect(titles(wrapper)).toEqual(["History", "Examination"]);
    expect(stream().indexOf("sputum?")).toBeLessThan(stream().indexOf("Examination"));
    expect(stream().indexOf("Examination")).toBeLessThan(stream().indexOf("cyanosis?"));
  });

  test("editing an answer neither repeats nor loses a title", async () => {
    const chat = useSurveyChat(new Model({ pages: PAGES }), { persona: { typingSpeedMs: 0 } });
    const pages = () => chat.messages.value.flatMap((m) => m.pageName ?? []);
    const answer = async () => {
      await chat.submitAnswer(chat.activeQuestion.value!, "Yes");
      await flush();
    };
    const edit = async (name: string) => {
      chat.editAnswer(chat.messages.value.findIndex((m) => m.sender === "user" && m.questionName === name));
      await flush();
    };
    chat.start();
    await flush();
    await answer();
    await edit("cough");
    expect(pages()).toEqual(["p1"]);
    await answer();
    await answer();
    expect(pages()).toEqual(["p1", "p2"]);
    await edit("sputum");
    expect(pages()).toEqual(["p1"]);
    await answer();
    expect(pages()).toEqual(["p1", "p2"]);
  });

  test("a single page, an untitled one and showPageTitles: false show none", async () => {
    expect(titles((await setup({ pages: [PAGES[0]] })).wrapper)).toEqual([]);
    expect(titles((await setup({ pages: [{ ...PAGES[0], title: "" }, PAGES[1]] })).wrapper)).toEqual([]);
    expect(titles((await setup({ showPageTitles: false, pages: PAGES })).wrapper)).toEqual([]);
  });

  test("a title cannot run script", async () => {
    const { wrapper } = await setup({ pages: [{ ...PAGES[0], title: "Hi <img src=x onerror=alert(1)>" }, PAGES[1]] });
    expect(wrapper.get(".survey-chat-page-title").html()).not.toContain("onerror");
  });
});

describe("skipping", () => {
  const optional = { type: "radiogroup", name: "color", title: "Colour?", choices: ["Red"] };

  test("an optional question has a Skip button that leaves it unanswered", async () => {
    const { wrapper, survey, stream, click, lastAnswer } = await setup({ elements: [optional, NEXT] });
    await click("Skip");
    expect(lastAnswer()).toBe("Skipped");
    expect(stream()).toContain("Next?");
    expect(survey.data).toEqual({});
    expect(wrapper.emitted("skip")).toEqual([["color"]]);
    expect(wrapper.emitted("answer")).toBeUndefined();
  });

  test("a required question has none, nor does any with allowSkip off", async () => {
    expect((await setup({ elements: [{ ...optional, isRequired: true }] })).button("Skip")).toBeUndefined();
    expect((await setup({ elements: [optional] }, { props: { allowSkip: false } })).button("Skip")).toBeUndefined();
  });

  test("sending an empty optional text skips it", async () => {
    const { survey, type, lastAnswer } = await setup({ elements: [{ type: "text", name: "phone" }, NEXT] });
    await type("");
    expect(lastAnswer()).toBe("Skipped");
    expect(survey.data).toEqual({});
  });
});

describe("questions that only show something", () => {
  test("HTML is read in its bubble, sanitized, and Continue moves on without an answer", async () => {
    const { wrapper, survey, stream, button, click } = await setup({
      elements: [{ type: "html", name: "intro", html: '<b>Read this</b><img src="x" onerror="alert(1)">' }, NEXT],
    });
    expect(wrapper.get(".survey-chat-stream b").text()).toBe("Read this");
    expect(wrapper.html()).not.toContain("onerror");
    expect(wrapper.find("footer form").exists()).toBe(false);
    expect(button("Skip")).toBeUndefined();
    await click("Continue");
    expect(stream()).toContain("Next?");
    expect(survey.data).toEqual({});
    expect(wrapper.findAll(".survey-chat-stream .bg-blue-600")).toHaveLength(0);
    expect(wrapper.emitted("answer")).toBeUndefined();
  });

  test("an image shows its picture, an expression its value", async () => {
    const { wrapper, stream, click } = await setup({
      elements: [
        { type: "image", name: "scale", imageLink: "https://x.test/scale.png", altText: "Pain scale" },
        { type: "expression", name: "sum", title: "Total", expression: "1 + 1" },
        NEXT,
      ],
    });
    expect(wrapper.get(".survey-chat-stream img").attributes()).toMatchObject({ src: "https://x.test/scale.png", alt: "Pain scale" });
    await click("Continue");
    expect(stream()).toContain("Total: 2");
    await click("Continue");
    expect(stream()).toContain("Next?");
  });

  test("a chart adds nothing to the answers", async () => {
    const { survey, stream, click } = await setup({
      elements: [{ type: "chart", name: "today", title: "Today", items: [{ value: "a", text: "A", expression: "3" }] }, NEXT],
    });
    await click("Done");
    expect(stream()).toContain("Next?");
    expect(survey.data).toEqual({});
  });
});

describe("the Other option", () => {
  const other = { choices: ["a", "b"], showOtherItem: true, otherText: "Other", isRequired: true };

  test.each(["radiogroup", "dropdown"])("a %s asks for its text and stores it as the comment", async (kind) => {
    const { wrapper, survey, stream, button, click, lastAnswer } = await setup({
      elements: [{ type: kind, name: "q", ...other }, NEXT],
    });
    await click("Other");
    expect(stream()).not.toContain("Next?");
    expect(button("Confirm")!.attributes("disabled")).toBeDefined();
    await wrapper.get("[data-fb-chat-other]").setValue("my own");
    await click("Confirm");
    expect(survey.data).toEqual({ q: "other", "q-Comment": "my own" });
    expect(lastAnswer()).toBe("my own");
    expect(stream()).toContain("Next?");
  });

  test("a checkbox takes it beside other choices", async () => {
    const { wrapper, survey, click, lastAnswer } = await setup({ elements: [{ type: "checkbox", name: "q", ...other }, NEXT] });
    await click("a");
    await click("Other");
    await wrapper.get("[data-fb-chat-other]").setValue("my own");
    await wrapper.get("[data-fb-chat-other]").trigger("keydown.enter");
    await flush();
    expect(survey.data).toEqual({ q: ["a", "other"], "q-Comment": "my own" });
    expect(lastAnswer()).toBe("a, my own");
  });

  test("with storeOthersAsComment off the text is the answer", async () => {
    const { wrapper, survey, click } = await setup({
      storeOthersAsComment: false,
      elements: [{ type: "radiogroup", name: "q", ...other }, NEXT],
    });
    await click("Other");
    await wrapper.get("[data-fb-chat-other]").setValue("my own");
    await click("Confirm");
    expect(survey.data).toEqual({ q: "my own" });
  });
});

describe("dates", () => {
  const pickDay = async (wrapper: ReturnType<typeof mount>, day: string) => {
    const picker = wrapper.getComponent(PersianDateTimePicker);
    await picker.findAll("button").find((b) => b.text() === day)!.trigger("click");
    await flush();
  };

  test("the Jalali calendar is in the tray; a day answers and is stored as Jalali by default", async () => {
    const { wrapper, survey, stream, lastAnswer } = await setup({ elements: [{ type: "text", inputType: "date", name: "born" }, NEXT] });
    expect(wrapper.find("footer form").exists()).toBe(false);
    await pickDay(wrapper as never, "15");
    expect(survey.getValue("born")).toMatch(/^1[34]\d\d\/\d\d\/15$/);
    expect(lastAnswer()).toBe(survey.getValue("born"));
    expect(stream()).toContain("Next?");
  });

  test("a Gregorian one is stored as ISO and still shown as Jalali, in Persian digits in fa", async () => {
    const json = { locale: "fa", elements: [{ type: "text", inputType: "date", name: "born", dateFormat: "gregorian" }, NEXT] };
    const { wrapper, survey, lastAnswer } = await setup(json, { locale: "fa" });
    await pickDay(wrapper as never, "۱۵");
    expect(survey.getValue("born")).toMatch(/^20\d\d-\d\d-\d\d$/);
    expect(lastAnswer()).toMatch(/^۱۴[۰-۹]{2}\/[۰-۹]{2}\/۱۵$/);
  });

  test("a time is answered with Apply", async () => {
    const { wrapper, survey } = await setup({ elements: [{ type: "text", inputType: "time", name: "at" }, NEXT] });
    await wrapper.get(".fb-datetime-picker__apply").trigger("click");
    await flush();
    expect(survey.getValue("at")).toMatch(/^\d\d:\d\d$/);
  });
});

describe("questions with parts, drawn by SurveyJS", () => {
  test.each([
    [{ type: "matrixdropdown", columns: [{ name: "dose", cellType: "text" }], rows: [{ value: "am", text: "Morning" }] }, { am: { dose: "7" } }, "Morning (dose: 7)"],
    [{ type: "matrixdynamic", columns: [{ name: "dose", cellType: "text" }], rowCount: 1 }, [{ dose: "7" }], "dose: 7"],
    [{ type: "multipletext", items: [{ name: "dose", title: "Dose" }] }, { dose: "7" }, "Dose: 7"],
    [{ type: "paneldynamic", templateElements: [{ type: "text", name: "dose" }], panelCount: 1 }, [{ dose: "7" }], "dose: 7"],
  ])("$type stores its parts and shows them by title", async (question, value, shown) => {
    const { wrapper, survey, stream, click, lastAnswer } = await setup({ elements: [{ name: "q", ...question }, NEXT] });
    expect(wrapper.find("footer form").exists()).toBe(false);
    const input = wrapper.get<HTMLInputElement>(".survey-chat-tray input");
    await input.setValue("7");
    await input.trigger("change");
    await input.trigger("blur");
    await click("Confirm");
    expect(survey.data).toEqual({ q: value });
    expect(lastAnswer()).toBe(shown);
    expect(stream()).toContain("Next?");
  });

  test("a required one left empty is not passed", async () => {
    const { wrapper, stream, click } = await setup({
      elements: [{ type: "multipletext", name: "q", isRequired: true, items: [{ name: "a" }] }, NEXT],
    });
    await click("Confirm");
    expect(stream()).not.toContain("Next?");
    expect(wrapper.find(".survey-chat-stream .text-rose-500").exists()).toBe(true);
  });

  test("matrix and ranking answers show titles, not stored keys", async () => {
    const { survey, click, lastAnswer } = await setup({
      elements: [
        { type: "matrix", name: "m", columns: [{ value: 1, text: "Agree" }], rows: [{ value: "r1", text: "Easy" }] },
        { type: "ranking", name: "r", choices: [{ value: "x", text: "Price" }, { value: "y", text: "Speed" }] },
        NEXT,
      ],
    });
    await click("Agree");
    expect(lastAnswer()).toBe("Easy: Agree");
    expect(survey.getValue("m")).toEqual({ r1: 1 });
    await click("Confirm");
    expect(lastAnswer()).toBe("Price → Speed");
  });
});

describe("language", () => {
  const json = { elements: [{ type: "text", name: "q", title: { default: "Name?", fa: "نام؟" }, isRequired: true, validators: [{ type: "email" }] }] };

  test("a survey built from json follows the app's", async () => {
    const { wrapper, stream, type } = await setup(json, { locale: "fa", own: false });
    expect(wrapper.attributes("dir")).toBe("rtl");
    expect(stream()).toContain("نام؟");
    await type("x");
    expect(wrapper.get(".survey-chat-stream .text-rose-500").text()).toMatch(/[آ-ی]/);
  });

  test("a host's own model keeps its language", async () => {
    const { survey, stream } = await setup(json, { locale: "fa" });
    expect(survey.locale).toBe("");
    expect(stream()).toContain("Name?");
  });
});

describe("resuming with persistKey", () => {
  const json = {
    elements: [
      { type: "html", name: "intro", html: "Welcome" },
      { type: "radiogroup", name: "a", title: "A?", choices: [{ value: 1, text: "One" }] },
      { type: "text", name: "b", title: "B?" },
      { type: "text", name: "c", title: "C?" },
      { type: "text", name: "d", title: "D?", defaultValue: "preset" },
    ],
  };
  const props = { persistKey: "form-1" };

  test("a reload shows what was answered and skipped, and asks the next question", async () => {
    const first = await setup(json, { props });
    await first.click("Continue");
    await first.click("One");
    await first.click("Skip");
    first.wrapper.unmount();

    const { survey, stream, type } = await setup(json, { props });
    for (const text of ["Welcome", "A?", "One", "B?", "Skipped", "C?"]) expect(stream()).toContain(text);
    // A default is not an answer the user gave
    expect(stream()).not.toContain("D?");
    await type("see");
    expect(stream()).toContain("D?");
    await type("done");
    expect(survey.data).toEqual({ a: 1, c: "see", d: "done" });
    expect(localStorage.length).toBe(0);
  });

  test("answers saved by an earlier version, without the list of questions, are asked again", async () => {
    localStorage.setItem("form-1", JSON.stringify({ a: 1 }));
    const { survey, stream } = await setup(json, { props });
    expect(survey.getValue("a")).toBe(1);
    expect(stream()).not.toContain("A?");
  });
});

test("storage the browser blocks does not break the chat", async () => {
  const blocked = vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
    throw new DOMException("denied", "SecurityError");
  });
  try {
    const { type, lastAnswer } = await setup({ elements: [NEXT, { type: "text", name: "last" }] }, { props: { persistKey: "k" } });
    await type("Sara");
    expect(lastAnswer()).toBe("Sara");
  } finally {
    blocked.mockRestore();
  }
});

describe("while the bot is typing", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const json = { elements: [{ type: "text", name: "a", title: "A?" }, { type: "text", name: "b", title: "B?" }] };
  const asked = (chat: ReturnType<typeof useSurveyChat>) => chat.messages.value.filter((m) => m.sender === "bot").map((m) => m.questionName ?? m.text);

  test("editing an answer drops the question on its way", async () => {
    const chat = useSurveyChat(new Model(json) as SurveyModel, { persona: { typingSpeedMs: 100 } });
    chat.start();
    await vi.advanceTimersByTimeAsync(100);
    await chat.submitAnswer(chat.activeQuestion.value!, "x");
    await vi.advanceTimersByTimeAsync(50);
    chat.editAnswer(chat.messages.value.findIndex((m) => m.sender === "user"));
    await vi.advanceTimersByTimeAsync(500);
    expect(asked(chat)).toEqual(["a"]);
    expect(chat.activeQuestion.value?.name).toBe("a");
    expect(chat.isTyping.value).toBe(false);
  });

  test("a restart drops the message on its way", async () => {
    const chat = useSurveyChat(new Model(json) as SurveyModel, { persona: { typingSpeedMs: 100, greeting: "Hi" } });
    chat.start();
    await vi.advanceTimersByTimeAsync(50);
    chat.restart();
    await vi.advanceTimersByTimeAsync(500);
    expect(asked(chat)).toEqual(["Hi", "a"]);
  });
});

describe("the designer's chat preview", () => {
  test("is the chat respondents get, result page included", async () => {
    const creator = newCreator({
      elements: [{ type: "boolean", name: "ok", title: "OK?" }],
      resultTemplate: { title: "Your result" },
    });
    const { wrapper } = mountWithCreator(ChatPreviewModal, { creator });
    creator.toolbar.getActionById("chat-preview").action();
    await nextTick();
    const chat = wrapper.getComponent(SurveyChat);
    await vi.waitFor(() => expect(chat.text()).toContain("OK?"));
    await chat.findAll("footer button").find((b) => b.text() === "Yes")!.trigger("click");
    await vi.waitFor(() => expect(chat.text()).toContain("Your result"));
  });
});

describe("the result of a finished chat", () => {
  const json = {
    elements: [
      { type: "text", name: "who", title: "Who?" },
      { type: "text", name: "note", title: "Note?" },
    ],
  };

  test("a reopened chat shows the answers and the host's result, without completing again", async () => {
    const model = new Model(json);
    model.data = { who: "Sara" };
    const wrapper = mount(SurveyChat, {
      props: { model, completed: true },
      slots: { result: '<p class="host-result">Done</p>' },
      global: { plugins: [createTestI18n()] },
    });
    await flush();

    const stream = wrapper.find(".survey-chat-stream");
    expect(stream.find(".host-result").exists()).toBe(true);
    expect(stream.text()).toContain("Who?");
    expect(stream.text()).toContain("Sara");
    expect(stream.text()).toContain("Note?");
    expect(wrapper.find(".survey-chat-bottom-bar").exists()).toBe(false);
    expect(wrapper.emitted("complete")).toBeUndefined();
    wrapper.unmount();
  });
});

describe("going on to another form", () => {
  test("keeps the finished conversation and its result above the next form", async () => {
    const model = new Model({ elements: [{ type: "text", name: "first", title: "First?" }] });
    const wrapper = mount(SurveyChat, {
      props: { model, persona: { typingSpeedMs: 0, greeting: "Hello" } },
      slots: { result: '<p class="live-result">Done</p>' },
      global: { plugins: [createTestI18n()] },
    });
    await flush();
    await wrapper.find(".survey-chat-bottom-bar input, .survey-chat-bottom-bar textarea").setValue("one");
    await wrapper.find(".survey-chat-bottom-bar form").trigger("submit");
    await flush();
    expect(wrapper.emitted("complete")).toHaveLength(1);

    model.fromJSON({ elements: [{ type: "text", name: "second", title: "Second?" }] });
    await (wrapper.vm as unknown as { continueWith: (o: object) => Promise<void> }).continueWith({
      label: "Next form",
      result: { template: { title: "Kept result" }, answers: { first: "one" } },
    });
    await flush();

    const stream = wrapper.find(".survey-chat-stream");
    const text = stream.text();
    expect(text.indexOf("First?")).toBeLessThan(text.indexOf("Kept result"));
    expect(text.indexOf("Kept result")).toBeLessThan(text.indexOf("Next form"));
    expect(text.indexOf("Next form")).toBeLessThan(text.indexOf("Second?"));
    expect(text.match(/Hello/g)).toHaveLength(1);
    expect(stream.find(".survey-chat-past-result").attributes("inert")).toBeDefined();
    expect(stream.find(".live-result").exists()).toBe(false);
    wrapper.unmount();
  });
});

describe("a number typed in the chat", () => {
  test.each([
    [{}, "any"],
    [{ step: 0.5 }, "0.5"],
  ])("may be a decimal unless the question sets a step (%o)", async (extra, step) => {
    const model = new Model({ elements: [{ type: "text", inputType: "number", name: "fvc", ...extra }] });
    const wrapper = mount(SurveyChat, {
      props: { model, persona: { typingSpeedMs: 0 } },
      global: { plugins: [createTestI18n()] },
    });
    await flush();
    expect(wrapper.find(".survey-chat-bottom-bar input").attributes("step")).toBe(step);
    wrapper.unmount();
  });
});

describe("a calculated read-only question", () => {
  test("is shown with its value instead of being asked", async () => {
    const model = new Model({
      elements: [
        { type: "text", inputType: "number", name: "fev1" },
        {
          type: "text",
          name: "ratio",
          title: "Ratio",
          readOnly: true,
          isRequired: true,
          setValueExpression: "{fev1} * 2",
        },
      ],
    });
    const wrapper = mount(SurveyChat, {
      props: { model, persona: { typingSpeedMs: 0 } },
      global: { plugins: [createTestI18n()] },
    });
    await flush();
    await wrapper.find(".survey-chat-bottom-bar input").setValue("2");
    await wrapper.find(".survey-chat-bottom-bar form").trigger("submit");
    await flush();

    expect(wrapper.find(".survey-chat-stream").text()).toContain("Ratio: 4");
    expect(wrapper.find(".survey-chat-bottom-bar input").exists()).toBe(false);
    await wrapper.find(".survey-chat-tray button").trigger("click");
    await flush();
    expect(wrapper.emitted("complete")?.[0]?.[0]).toMatchObject({ ratio: 4 });
    wrapper.unmount();
  });
});

describe("the bot's avatar", () => {
  const json = { elements: [{ type: "text", name: "a", title: "A?" }] };
  const HostIcon = { props: ["name"], template: `<i class="host-icon">{{ name }}</i>` };
  const mountWith = async (avatarUrl: string | undefined, icon?: object) => {
    const wrapper = mount(SurveyChat, {
      global: { plugins: [createTestI18n("en")], provide: icon ? { [ICON_PICKER_KEY as symbol]: { icon } } : {} },
      props: { model: new Model(json), persona: { typingSpeedMs: 0, avatarUrl } },
    });
    await flush();
    return wrapper;
  };

  test("an image shows in the header and beside messages, and gives way to the robot when it fails", async () => {
    const wrapper = await mountWith("https://example.org/bot.png");
    const images = wrapper.findAll(".survey-chat-avatar-bot img");
    expect(images).toHaveLength(2);
    expect(wrapper.find(".survey-chat-stream .survey-chat-avatar-bot img").attributes("src")).toBe("https://example.org/bot.png");
    for (const image of images) await image.trigger("error");
    expect(wrapper.find(".survey-chat-avatar-bot img").exists()).toBe(false);
    expect(wrapper.findAll(".survey-chat-avatar-bot svg")).toHaveLength(2);
  });

  test("an icon's name is drawn by the host, never as an image", async () => {
    const hosted = await mountWith("lucide:heart-pulse", HostIcon);
    expect(hosted.findAll(".survey-chat-avatar-bot .host-icon").map((i) => i.text())).toEqual(["lucide:heart-pulse", "lucide:heart-pulse"]);
    const alone = await mountWith("lucide:heart-pulse");
    expect(alone.find(".survey-chat-avatar-bot img").exists()).toBe(false);
    expect(alone.findAll(".survey-chat-avatar-bot svg")).toHaveLength(2);
  });

  test("the robot stands in when there is none", async () => {
    expect((await mountWith(undefined, HostIcon)).findAll(".survey-chat-avatar-bot svg")).toHaveLength(2);
  });
});

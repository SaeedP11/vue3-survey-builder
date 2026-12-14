import { describe, expect, test } from "vitest";
import { nextTick, ref } from "vue";
import RenderResult from "../../src/components/RenderResult.vue";
import ResultActionsEditor from "../../src/components/ResultActionsEditor.vue";
import SurveyResult from "../../src/components/templates/SurveyResult.vue";
import { provideResultDialogs } from "../../src/provider/resultDialogsKey.ts";
import { surveyResultEditor } from "../../src/locales/index.ts";
import type { ResultAction } from "../../src/types/index.ts";
import { mountWithCreator } from "./helpers.ts";

const T = surveyResultEditor.en;
const open: ResultAction = { id: "open", label: "Options", type: "dialog", dialog: "service-options" };

describe("a dialog button on the result page", () => {
  test("emits dialog with the registered id, and action too", async () => {
    const { wrapper, child } = mountWithCreator(RenderResult, {
      props: { templateProps: { actions: [open] }, result: {} },
    });
    await wrapper.findAll("button").find((b) => b.text() === "Options")!.trigger("click");
    expect(child.emitted("dialog")?.[0]).toEqual(["service-options", expect.objectContaining({ id: "open" })]);
    expect(child.emitted("action")).toHaveLength(1);
  });

  test("emits nothing for a button without a target", async () => {
    const { wrapper, child } = mountWithCreator(RenderResult, {
      props: { templateProps: { actions: [{ ...open, dialog: undefined }] }, result: {} },
    });
    await wrapper.findAll("button").find((b) => b.text() === "Options")!.trigger("click");
    expect(child.emitted("dialog")).toBeUndefined();
  });

  test("stays put in the editor's preview", async () => {
    const { wrapper, child } = mountWithCreator(SurveyResult, {
      props: { actions: [open], preview: true },
    });
    await wrapper.findAll("button").find((b) => b.text() === "Options")!.trigger("click");
    expect(child.emitted("dialog")).toBeUndefined();
  });
});

describe("the dialog button in the editor", () => {
  const mountEditor = (dialogs: { id: string; label: string }[], actions: ResultAction[]) => {
    const model = ref<ResultAction[]>(actions);
    const mounted = mountWithCreator(ResultActionsEditor, {
      props: { modelValue: model.value, "onUpdate:modelValue": (v: ResultAction[]) => (model.value = v) },
      setup: () => provideResultDialogs(dialogs),
    });
    return { ...mounted, model };
  };

  test("lists the dialogs the app registered and stores the chosen id", async () => {
    const { child, model } = mountEditor(
      [{ id: "service-options", label: "Consultation & booking" }],
      [{ id: "a", label: "A", type: "dialog" }],
    );
    const select = child.findAll("select").find((s) => s.text().includes("Consultation & booking"))!;
    await select.setValue("service-options");
    await nextTick();
    expect(model.value[0]).toMatchObject({ type: "dialog", dialog: "service-options" });
  });

  test("says so when the app registered no dialogs", () => {
    const { child } = mountEditor([], [{ id: "a", label: "A", type: "dialog" }]);
    expect(child.text()).toContain(T.actions.dialogNone);
  });
});

import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import RenderResult from "../../src/components/RenderResult.vue";
import type { ResultAction } from "../../src/types/index.ts";
import { createTestI18n } from "./helpers.ts";

const open: ResultAction = { id: "next", label: "Next form", type: "form", form: "abc" };
const back: ResultAction = { id: "prev", label: "Previous form", type: "back" };

function render(actions: ResultAction[], props: Record<string, unknown> = {}) {
  return mount(RenderResult, {
    props: { templateProps: { actions }, result: {}, ...props },
    global: { plugins: [createTestI18n()] },
  });
}

const button = (wrapper: ReturnType<typeof render>, label: string) =>
  wrapper.findAll("button").find((b) => b.text() === label);

describe("form and back result buttons", () => {
  it("emits the form to open", async () => {
    const wrapper = render([open]);
    await button(wrapper, "Next form")!.trigger("click");
    expect(wrapper.emitted("form")?.[0]).toEqual(["abc", expect.objectContaining({ id: "next" })]);
  });

  it("hides a form button without a form", () => {
    expect(button(render([{ ...open, form: undefined }]), "Next form")).toBeUndefined();
  });

  it("emits back, and hides it with nowhere to go", async () => {
    const wrapper = render([back]);
    await button(wrapper, "Previous form")!.trigger("click");
    expect(wrapper.emitted("back")).toHaveLength(1);
    expect(button(render([back], { canGoBack: false }), "Previous form")).toBeUndefined();
  });
});

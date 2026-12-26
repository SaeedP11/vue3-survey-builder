import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import ResultScorePreview from "../../src/components/ResultScorePreview.vue";
import RenderResult from "../../src/components/RenderResult.vue";
import SurveyResult from "../../src/components/templates/SurveyResult.vue";
import { tierIndex } from "../../src/utils/statusTiers.ts";
import { createTestI18n } from "./helpers.ts";

const global = { plugins: [createTestI18n()] };
const template = { min: 0, max: 90, statusLabels: ["Low", "Mid", "High"] };

describe("trying a score in the result editor", () => {
  it("picks a score inside the chosen status level", async () => {
    const wrapper = mount(ResultScorePreview, { props: { template }, global });
    await wrapper.findAll("button").find((b) => b.text() === "High")!.trigger("click");
    const score = wrapper.emitted("update:modelValue")![0]![0] as number;
    expect(tierIndex(score, 0, 90, 3)).toBe(2);
  });

  it("shows what that score's respondent gets, ignoring conditions on answers", () => {
    const actions = [
      { id: "low", label: "LOW-ONLY", type: "custom" as const, tier: 0 },
      { id: "high", label: "HIGH-ONLY", type: "custom" as const, tier: 2 },
      { id: "doc", label: "DOCTOR", type: "custom" as const, visibleIf: "{role} = 'doctor'" },
    ];
    const show = (extra: object) =>
      mount(SurveyResult, { props: { ...template, actions, preview: true, ...extra }, global }).text();

    expect(show({})).toContain("LOW-ONLY");
    const high = show({ score: 80, simulate: true });
    expect(high).toContain("HIGH-ONLY");
    expect(high).toContain("DOCTOR");
    expect(high).not.toContain("LOW-ONLY");
  });

  it("labels a score only with the unit the author set", () => {
    const show = (scoreUnit?: string) =>
      mount(RenderResult, {
        props: { templateProps: { scoreDisplay: "radial" as const, score: 5, scoreUnit }, result: {} },
        global,
      }).text();
    expect(show()).not.toContain("BPM");
    expect(show("mmHg")).toContain("mmHg");
  });
});

import { describe, expect, test } from "vitest";
import { Model, Serializer } from "survey-core";
import "../../src/utils/surveyProperties.ts";
import { flush, newCreator } from "./helpers.ts";

const rules = {
  notifications: [
    { title: "High BP", expression: "{sys} >= 140", channels: ["push"], clinicalAlert: { severity: "critical" }, props: { a: 1 } },
  ],
  diagnoses: [{ title: "HTN", expression: "{sys} >= 140", isChronic: false, roles: ["doctor"] }],
  diagnosisRules: [{ title: "Legacy", action: "suggest" }],
};
const json = { ...rules, elements: [{ type: "text", name: "sys" }] };

describe("the host's submission rules", () => {
  test("round-trip through a survey unchanged", () => {
    expect(new Model(json).toJSON()).toMatchObject(rules);
  });

  test("a form without rules gets no empty keys", () => {
    const saved = new Model({ elements: [{ type: "text", name: "q" }] }).toJSON();
    for (const name of Object.keys(rules)) expect(saved).not.toHaveProperty(name);
  });

  test("survive an edit in the designer", async () => {
    const creator = newCreator(json);
    let saved: Record<string, unknown> = {};
    creator.autoSaveEnabled = true;
    creator.autoSaveDelay = 0;
    creator.saveSurveyFunc = () => (saved = creator.JSON);
    creator.survey.getQuestionByName("sys").title = "Systolic";
    await flush();
    await flush();
    expect(JSON.stringify(saved)).toContain("Systolic");
    expect(saved).toMatchObject(rules);
  });

  test("stay out of the property grid", () => {
    for (const name of Object.keys(rules)) expect(Serializer.findProperty("survey", name)?.visible).toBe(false);
  });
});

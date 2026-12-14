import { describe, expect, it } from "vitest";
import { ConditionRunner, Model } from "survey-core";
import "../../src/utils/surveyProperties";

const rule = "{age} >= 18 and {gender} = 'FEMALE' and {diagnoses} contains 'E11'";

describe("eligibilityExpression", () => {
  it("round-trips through the survey JSON", () => {
    const survey = new Model({ eligibilityExpression: rule, elements: [] });
    expect((survey as unknown as Record<string, unknown>).eligibilityExpression).toBe(rule);
    expect(survey.toJSON().eligibilityExpression).toBe(rule);
  });

  it("evaluates against host variables", () => {
    const run = (values: Record<string, unknown>) =>
      new ConditionRunner(rule).runValues(values);
    expect(run({ age: 30, gender: "FEMALE", diagnoses: ["E11", "I10"] })).toBe(true);
    expect(run({ age: 17, gender: "FEMALE", diagnoses: ["E11"] })).toBe(false);
    expect(run({ age: 30, gender: "MALE", diagnoses: ["E11"] })).toBe(false);
    expect(run({ age: 30, gender: "FEMALE", diagnoses: [] })).toBe(false);
  });
});

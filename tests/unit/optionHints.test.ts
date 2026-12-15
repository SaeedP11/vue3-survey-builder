import { Model, Serializer, type QuestionSelectBase } from "survey-core";
import { describe, expect, test } from "vitest";
import registerOptionHints, {
  selectedOptionHints,
} from "../../src/utils/registerOptionHints.ts";

registerOptionHints();

const yesNo = (extra: object = {}) => ({
  elements: [
    {
      type: "radiogroup",
      name: "cyanosis",
      title: "Cyanosis",
      ...extra,
      choices: [
        { value: "yes", text: "Yes", hint: "Needs a cardiac assessment" },
        { value: "no", text: "No" },
      ],
    },
  ],
});

describe("option hints", () => {
  test("every choice has a serializable hint", () => {
    expect(Serializer.findProperty("itemvalue", "hint")).toBeTruthy();
    const survey = new Model(yesNo());
    const json = survey.toJSON();
    expect(json.pages[0].elements[0].choices[0].hint).toBe(
      "Needs a cardiac assessment",
    );
  });

  test("the hint of the picked option shows under the question, and goes with the answer", () => {
    const survey = new Model(yesNo());
    const question = survey.getQuestionByName("cyanosis");
    expect(question.hasDescription).toBe(false);

    question.value = "yes";
    expect(question.hasDescription).toBe(true);
    expect(question.locDescription.renderedHtml).toBe("Needs a cardiac assessment");

    question.value = "no";
    expect(question.hasDescription).toBe(false);
    expect(question.locDescription.renderedHtml).toBe("");

    question.clearValue();
    expect(question.hasDescription).toBe(false);
  });

  test("it follows the answer set through the survey", () => {
    const survey = new Model(yesNo());
    survey.setValue("cyanosis", "yes");
    expect(survey.getQuestionByName("cyanosis").locDescription.renderedHtml).toBe(
      "Needs a cardiac assessment",
    );
  });

  test("the question's own description stays, with the hint after it", () => {
    const survey = new Model(yesNo({ description: "Look at the lips" }));
    const question = survey.getQuestionByName("cyanosis");
    expect(question.hasDescription).toBe(true);
    expect(question.locDescription.renderedHtml).toBe("Look at the lips");

    question.value = "yes";
    expect(question.locDescription.renderedHtml).toBe(
      "Look at the lips Needs a cardiac assessment",
    );
  });

  test("checkboxes show the hint of every picked option that has one", () => {
    const survey = new Model({
      elements: [
        {
          type: "checkbox",
          name: "signs",
          choices: [
            { value: "a", hint: "Hint A" },
            { value: "b" },
            { value: "c", hint: "Hint C" },
          ],
        },
      ],
    });
    const question = survey.getQuestionByName("signs") as QuestionSelectBase;
    question.value = ["c", "b", "a"];
    expect(selectedOptionHints(question)).toEqual(["Hint A", "Hint C"]);
    expect(question.locDescription.renderedHtml).toBe("Hint A Hint C");
  });

  test("a question loaded with an answer already shows its hint", () => {
    const survey = new Model(yesNo());
    survey.data = { cyanosis: "yes" };
    expect(survey.getQuestionByName("cyanosis").locDescription.renderedHtml).toBe(
      "Needs a cardiac assessment",
    );
  });
});

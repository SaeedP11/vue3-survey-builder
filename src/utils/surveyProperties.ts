import { Serializer } from "survey-core";

// The survey's own properties, which a survey needs to load its JSON with
// them intact, and the designer to edit them. No survey-creator-core here,
// so the runtime entry can import it.
Serializer.addProperty("survey", {
  isSerializable: true,
  name: "icon",
  type: "text",
});

Serializer.addProperty("survey", {
  name: "repetition:boolean",
  displayName: "Does the survey repeat?",
  category: "general",
  default: false,
  isSerializable: true,
});

Serializer.addProperty("survey", {
  name: "resultTemplate",
  default: null,
  isSerializable: true,
  visible: false,
});

Serializer.addProperty("survey", {
  name: "mode",
  displayName: "Presentation Mode",
  choices: ["simple", "chat"],
  default: "simple",
  category: "general",
  isSerializable: true,
});

Serializer.addProperty("survey", {
  name: "chatConfig",
  default: null,
  isSerializable: true,
  visible: false,
});

// Who may open and fill the form, as a SurveyJS expression over the host's
// variables (for example `{age} >= 18 and {gender} = 'FEMALE'`). The designer
// only stores it; the host evaluates it, and a backend must enforce it.
Serializer.addProperty("survey", {
  name: "eligibilityExpression:condition",
  displayName: "Eligibility rule",
  category: "general",
  isSerializable: true,
});

// The host's rules, evaluated when the form is submitted: patient notices and
// clinical alerts (`notifications`), and diagnoses (`diagnoses`, once saved as
// `diagnosisRules`). The host edits them outside the designer, which only has to
// keep them: SurveyJS drops a property it does not know from the JSON it saves.
for (const name of ["notifications", "diagnoses", "diagnosisRules"]) {
  Serializer.addProperty("survey", {
    name,
    default: null,
    isSerializable: true,
    visible: false,
  });
}

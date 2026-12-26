/** Two forms joined by result page buttons, to try `form` and `back` in the Fill tab. */
const form = (title: string, name: string, question: string, actions: object[]) => ({
  title,
  pages: [{ name: "page1", elements: [{ type: "text", name, title: question, isRequired: true }] }],
  resultTemplate: { title: `Result of ${title}`, description: `You answered {${name}}`, actions },
});

export const LINKED_FORMS = [
  {
    id: "linked-a",
    name: "Linked form A (opens B)",
    json: form("Form A", "name", "Your name", [
      { id: "next", label: "Open form B", type: "form", form: "linked-b", icon: "arrow" },
    ]),
  },
  {
    id: "linked-b",
    name: "Linked form B (goes back)",
    json: form("Form B", "city", "Your city", [{ id: "back", label: "Back to the previous form", type: "back" }]),
  },
];

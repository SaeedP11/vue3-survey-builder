import { Question, Serializer, type Base } from "survey-core";
import { PropertyGridEditorCollection } from "survey-creator-core";

/** The type of the property grid question that edits a question's `attachments`. */
export const ATTACHMENTS_TYPE = "attachmentseditor";

/** The property grid question behind the gallery editor; `owner` is the question being edited. */
export class AttachmentsModel extends Question {
  owner?: Base;
  getType(): string {
    return ATTACHMENTS_TYPE;
  }
}

/** Stores a picked file and returns the value kept in the form; progress is 0-100. */
export type AttachmentUploader = (file: File, onProgress?: (percent: number) => void) => Promise<string>;

let uploader: AttachmentUploader | undefined;

/** The builder sets how files are stored (the host's `uploadFile`); without one an upload fails, nothing is embedded in the form. */
export function setAttachmentUploader(next: AttachmentUploader | undefined) {
  uploader = next;
}

export function getAttachmentUploader(): AttachmentUploader | undefined {
  return uploader;
}

let registered = false;

/** Swaps the gallery's table for a grid of pictures in the designer's property grid. */
export default function registerAttachmentsEditor() {
  if (registered) return;
  registered = true;
  Serializer.addClass(ATTACHMENTS_TYPE, [], () => new AttachmentsModel(""), "question");
  PropertyGridEditorCollection.register({
    fit: (prop) => prop.name === "attachments",
    getJSON: () => ({ type: ATTACHMENTS_TYPE, titleLocation: "hidden" }),
    onCreated: (obj, question) => {
      (question as AttachmentsModel).owner = obj;
    },
  });
}

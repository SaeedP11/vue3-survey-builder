import { Question, Serializer, type Base } from "survey-core";
import { PropertyGridEditorCollection } from "survey-creator-core";

/** The type of the property grid question that edits a question's `guideImages`. */
export const GUIDE_GALLERY_TYPE = "guideimagegallery";

/** The property grid question behind the gallery editor; `owner` is the question being edited. */
export class GuideGalleryModel extends Question {
  owner?: Base;
  getType(): string {
    return GUIDE_GALLERY_TYPE;
  }
}

/** Stores a picked file and returns the value kept in the form; progress is 0-100. */
export type GuideGalleryUploader = (file: File, onProgress?: (percent: number) => void) => Promise<string>;

let uploader: GuideGalleryUploader | undefined;

/** The builder sets how files are stored (the host's `uploadFile`); without one an upload fails, nothing is embedded in the form. */
export function setGuideGalleryUploader(next: GuideGalleryUploader | undefined) {
  uploader = next;
}

export function getGuideGalleryUploader(): GuideGalleryUploader | undefined {
  return uploader;
}

let registered = false;

/** Swaps the gallery's table for a grid of pictures in the designer's property grid. */
export default function registerGuideGallery() {
  if (registered) return;
  registered = true;
  Serializer.addClass(GUIDE_GALLERY_TYPE, [], () => new GuideGalleryModel(""), "question");
  PropertyGridEditorCollection.register({
    fit: (prop) => prop.name === "guideImages",
    getJSON: () => ({ type: GUIDE_GALLERY_TYPE, titleLocation: "hidden" }),
    onCreated: (obj, question) => {
      (question as GuideGalleryModel).owner = obj;
    },
  });
}

import { inject, provide, toValue, type InjectionKey, type MaybeRefOrGetter } from "vue";

/** A form of the host app that a result page button can open. */
export interface ResultForm {
  /** Stable id, stored in the form's result template (`ResultAction.form`). */
  id: string;
  /** What the form's author sees when choosing it. */
  label: string;
}

export const RESULT_FORMS_KEY: InjectionKey<MaybeRefOrGetter<ResultForm[]>> = Symbol("resultForms");

/**
 * Lets a host app list the forms a result page button can open. The editor offers them
 * for a "form" button; the result page emits `form` with the id and the host opens it.
 * Pass a ref when the list is loaded later.
 */
export function provideResultForms(forms: MaybeRefOrGetter<ResultForm[]>): void {
  provide(RESULT_FORMS_KEY, forms);
}

/** A getter for the forms a host provided, or none; it follows a ref that fills in later. */
export function useResultForms(): () => ResultForm[] {
  const forms = inject(RESULT_FORMS_KEY, []);
  return () => toValue(forms);
}

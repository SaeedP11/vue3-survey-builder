import { inject, provide, type InjectionKey } from "vue";

/** A dialog the host app can open from a result page button. */
export interface ResultDialog {
  /** Stable id, stored in the form's result template (`ResultAction.dialog`). */
  id: string;
  /** What the form's author sees when choosing it. */
  label: string;
}

export const RESULT_DIALOGS_KEY: InjectionKey<ResultDialog[]> = Symbol("resultDialogs");

/**
 * Lets a host app list the dialogs a result page button can open. The editor offers them
 * for a "dialog" button; the result page emits `dialog` with the id and the host opens it.
 */
export function provideResultDialogs(dialogs: ResultDialog[]): void {
  provide(RESULT_DIALOGS_KEY, dialogs);
}

/** The dialogs a host provided, or none. */
export function useResultDialogs(): ResultDialog[] {
  return inject(RESULT_DIALOGS_KEY, []);
}

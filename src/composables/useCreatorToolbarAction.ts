import type { SurveyCreatorModel } from "survey-creator-core";
import type { IAction } from "survey-core";
import { onScopeDispose, watch } from "vue";

/**
 * Adds an icon-only button to the creator's toolbar while the calling scope
 * lives. `title` names it (tooltip and accessible name), and is re-read when
 * it changes, e.g. with the locale.
 *
 * `onPhone` adds it to the bar SurveyJS shows on phones instead of the toolbar;
 * without it the button cannot be reached there.
 */
export default function useCreatorToolbarAction(
  creator: SurveyCreatorModel,
  action: IAction & { id: string },
  title?: () => string,
  { onPhone = false } = {},
): void {
  const bars = [creator.toolbar, ...(onPhone && creator.footerToolbar ? [creator.footerToolbar] : [])];
  const added = bars.map((bar) => {
    bar.removeActionById(action.id);
    return bar.addAction({
      showTitle: false,
      ...action,
      title: title?.() ?? action.title,
    });
  });
  if (title) watch(title, (next) => added.forEach((item) => (item.title = next)));
  onScopeDispose(() => {
    bars.forEach((bar) => bar.removeActionById(action.id));
  });
}

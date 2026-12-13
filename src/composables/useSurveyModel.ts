import immediateWatch from "../utils/immediateWatch";
import useScrollToError from "./useScrollToError";
import { Model, SurveyModel } from "survey-core";
import useColorMode from "./useColorMode";
// The survey's own Persian strings (buttons, errors) and its RTL flag; SurveyJS
// ships each language separately.
import "survey-core/i18n/persian";
import { useI18n } from "vue-i18n";
import {
  DefaultDarkPanelless,
  DefaultLightPanelless,
} from "survey-core/themes";

export function useSurveyModel(jsonObj?: object): SurveyModel {
  const survey = new Model(jsonObj);
  applyChatGreeting(survey, jsonObj);
  const { isDark } = useColorMode();
  const { locale } = useI18n();

  useScrollToError(survey);

  immediateWatch([locale], () => (survey.locale = locale.value));
  immediateWatch([isDark], () => {
    survey.applyTheme(
      isDark.value ? DefaultDarkPanelless : DefaultLightPanelless,
    );
  });

  return survey;
}

/**
 * Classic mode has no chat bubbles, so the survey's `chatConfig` greeting becomes a
 * start page (with `startButton` as its button label) or, without a start button,
 * an intro block on top of the first page.
 */
function applyChatGreeting(survey: SurveyModel, jsonObj?: object) {
  const chatConfig = (
    jsonObj as { chatConfig?: { greeting?: string; startButton?: boolean | string } | null } | undefined
  )?.chatConfig;
  const greeting = chatConfig?.greeting;
  if (!greeting || survey.pageCount === 0 || survey.firstPageIsStartPage) return;

  const startButton = chatConfig?.startButton;
  const html = `<p dir="auto" style="font-size:1.125rem;line-height:1.7">${greeting
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")}</p>`;
  if (startButton) {
    const page = survey.addNewPage("chatGreeting", 0);
    page.addNewQuestion("html", "chatGreetingText").html = html;
    survey.firstPageIsStartPage = true;
    if (typeof startButton === "string") survey.startSurveyText = startButton;
  } else {
    const intro = survey.pages[0].addNewQuestion("html", "chatGreetingText", 0);
    intro.html = html;
  }
}

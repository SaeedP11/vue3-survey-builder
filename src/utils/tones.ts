/** The colours a question description or an option hint can take. */
export const TONES = ["info", "success", "warning", "danger"] as const;

export type Tone = (typeof TONES)[number];

const SEVERITY: Record<Tone, number> = { success: 0, info: 1, warning: 2, danger: 3 };

/** A known tone, or "" for the default look (anything else, "none" included). */
export function normalizeTone(value: unknown): Tone | "" {
  return (TONES as readonly unknown[]).includes(value) ? (value as Tone) : "";
}

/** The most severe of several tones (danger, warning, info, success), "" when none is set. */
export function mostSevereTone(tones: unknown[]): Tone | "" {
  let found: Tone | "" = "";
  for (const raw of tones) {
    const tone = normalizeTone(raw);
    if (tone && (!found || SEVERITY[tone] > SEVERITY[found])) found = tone;
  }
  return found;
}

// How much of a person's time the assistant saved. Pure and client-safe.
//
// A manual follow-up call means finding the number, dialling, small talk,
// asking, and updating the sheet or WhatsApp group afterwards. We count a
// conservative 6 minutes for a call that was answered and 3 for one that
// rang out (dial, wait, note "call again"). Shown as an estimate, with the
// assumption on hover.

export const MINUTES_PER_ANSWERED_CALL = 6;
export const MINUTES_PER_MISSED_CALL = 3;
export const TIME_SAVED_ASSUMPTION = `Estimate: ${MINUTES_PER_ANSWERED_CALL} min per answered call (find number, dial, talk, update the sheet), ${MINUTES_PER_MISSED_CALL} min per call that rang out.`;

export function minutesSaved(answered: number, missed: number): number {
  return answered * MINUTES_PER_ANSWERED_CALL + missed * MINUTES_PER_MISSED_CALL;
}

/** "2 h 40 min", "45 min"; Hindi "2 घंटे 40 मिनट". */
export function formatDuration(minutes: number, lang: "en" | "hi" = "en"): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (lang === "hi") return [h ? `${h} घंटे` : "", m || !h ? `${m} मिनट` : ""].filter(Boolean).join(" ");
  return [h ? `${h} h` : "", m || !h ? `${m} min` : ""].filter(Boolean).join(" ");
}

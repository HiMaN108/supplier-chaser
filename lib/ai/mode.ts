import "server-only";

// "AI off" on the dashboard: a batch started in that mode runs on rules only
// (call outcomes and live-call replies), to show the fallback working live.
// Kept in memory: after a restart every batch is back to normal.

const rulesOnlyBatches = new Set<string>();

export function markRulesOnly(batchId: string) {
  rulesOnlyBatches.add(batchId);
  if (rulesOnlyBatches.size > 500) rulesOnlyBatches.delete(rulesOnlyBatches.values().next().value!);
}

export function isRulesOnly(batchId: string | null | undefined): boolean {
  return Boolean(batchId && rulesOnlyBatches.has(batchId));
}

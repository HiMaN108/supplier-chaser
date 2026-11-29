import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "../db/client";
import { calls, orders, suppliers, tasks, type Call, type CallExtraction, type CallTurn, type Order, type Supplier } from "../db/schema";
import { addDays, formatDate, resolveRelativeDate, todayISO } from "../dates";
import { extractOutcome, statusForOrder } from "../ai/extract";
import { agentLines, callCtx, DEFAULT_SCENARIO, greetArgs, greetingWithMemory, SCENARIOS, SUPPLIER_YES, type Line, type ScenarioTruth } from "./scripts";
import { roleConfig } from "../business";
import { lastBrokenPromise, settlePromises } from "../promises";
import { canPlaceRealCalls } from "../providers";
import { startRealCall } from "./twilio";
import { forgetRuleState, isPhoneOnline, MAX_CALL_MS, RING_TIMEOUT_MS, ruleOutcome } from "./live";

const CONCURRENCY = 3;
// SIM_SPEED=2 makes simulated calls twice as fast (handy for recording the demo).
const SPEED = Math.max(0.25, Number(process.env.SIM_SPEED) || 1);

const g = globalThis as unknown as { __runningBatches?: Set<string> };
const running = (g.__runningBatches ??= new Set());

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms / SPEED));
const now = () => new Date().toISOString();
/** Roughly how long a line takes to say. */
const speakMs = (text: string) => Math.min(1200 + text.length * 45, 6000);

// ---------- Batch runner ----------

/** Runs every queued call in a batch (idempotent: a batch runs once at a time). */
export async function runBatch(batchId: string): Promise<void> {
  if (running.has(batchId)) return;
  running.add(batchId);
  try {
    const db = getDb();
    const queue = db.select().from(calls).where(and(eq(calls.batchId, batchId), eq(calls.state, "queued"))).all();
    let next = 0;
    const worker = async () => {
      while (next < queue.length) {
        const call = queue[next++];
        try {
          await runCall(call.id);
        } catch (err) {
          console.error(`[calls] call ${call.id} failed:`, err);
          db.update(calls).set({ state: "failed", endedAt: now() }).where(eq(calls.id, call.id)).run();
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, worker));
  } finally {
    running.delete(batchId);
  }
}

export async function runCall(callId: number): Promise<void> {
  const db = getDb();
  const call = db.select().from(calls).where(eq(calls.id, callId)).get();
  if (!call) return;
  const supplier = db.select().from(suppliers).where(eq(suppliers.id, call.supplierId)).get()!;
  const callOrders = db.select().from(orders).where(inArray(orders.id, call.orderIds)).all();

  if (call.mode === "real") {
    if (canPlaceRealCalls() && !isPhoneOnline(call.supplierId)) {
      // The Twilio webhooks drive the conversation and call finishCall() at the end.
      await startRealCall(call, supplier, callOrders);
    } else {
      await runLiveCall(call);
    }
    return;
  }
  await runSimulatedCall(call, supplier, callOrders);
}

// ---------- Live call (supplier answers on the /supplier phone page) ----------

/** Rings the supplier's phone page, waits for the conversation to end, then extracts the outcome. */
async function runLiveCall(call: Call) {
  setState(call.id, "dialling", { startedAt: now(), transcript: [] });
  const db = getDb();
  const stateOf = () => db.select({ state: calls.state }).from(calls).where(eq(calls.id, call.id)).get()?.state;
  const started = Date.now();

  // Real time, not SIM_SPEED: a person is on the other end.
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  while (stateOf() === "dialling" && Date.now() - started < RING_TIMEOUT_MS) await wait(500);
  if (stateOf() === "dialling") setState(call.id, "no_answer", { endedAt: now() });

  while (stateOf() === "talking" && Date.now() - started < MAX_CALL_MS) await wait(500);
  if (stateOf() === "talking") setState(call.id, "done", { endedAt: now() });

  forgetRuleState(call.id);
  const transcript = db.select({ transcript: calls.transcript }).from(calls).where(eq(calls.id, call.id)).get()?.transcript ?? [];
  const first = db.select({ dueDate: orders.dueDate }).from(orders).where(inArray(orders.id, call.orderIds)).get();
  const contact = db.select().from(suppliers).where(eq(suppliers.id, call.supplierId)).get()!;
  await finishCall(call.id, () => ruleOutcome(transcript, callCtx(contact).variant, first?.dueDate ?? todayISO()));
}

// ---------- Simulated call ----------

function appendTurn(callId: number, speaker: CallTurn["speaker"], line: Line) {
  const db = getDb();
  const c = db.select({ transcript: calls.transcript }).from(calls).where(eq(calls.id, callId)).get();
  const transcript = [...(c?.transcript ?? []), { speaker, text: line.text, textEn: line.en, at: now() }];
  db.update(calls).set({ transcript }).where(eq(calls.id, callId)).run();
}

function setState(callId: number, state: Call["state"], extra: Partial<Call> = {}) {
  getDb().update(calls).set({ state, ...extra }).where(eq(calls.id, callId)).run();
}

function promisedDateFor(truth: ScenarioTruth, dueDate: string): string | null {
  if (truth.promised === null) return null;
  if (truth.promised === "due") return dueDate;
  if (typeof truth.promised === "number") return addDays(todayISO(), truth.promised);
  return resolveRelativeDate(truth.promised);
}

async function runSimulatedCall(call: Call, supplier: Supplier, callOrders: Order[]) {
  const agent = agentLines(supplier.language, callCtx(supplier));
  const scenario = SCENARIOS[supplier.name] ?? DEFAULT_SCENARIO;

  setState(call.id, "dialling", { startedAt: now(), transcript: [] });
  await sleep(2000);

  if (scenario.kind === "no_answer") {
    await sleep(4000); // rings out
    setState(call.id, "no_answer", { endedAt: now() });
    await finishCall(call.id, () => noAnswer());
    return;
  }

  setState(call.id, "talking");
  const say = async (speaker: CallTurn["speaker"], line: Line) => {
    appendTurn(call.id, speaker, line);
    await sleep(speakMs(line.text));
  };

  const broken = supplier.role === "supplier" ? lastBrokenPromise(callOrders.map((o) => o.id)) : null;
  await say("agent", greetingWithMemory(agent, greetArgs(callOrders), broken?.promisedDate ?? null));

  const promised = promisedDateFor(scenario.truth, callOrders[0].dueDate);
  for (const reply of scenario.replies) {
    await say("supplier", reply.line);
    if (reply.next === "clarify") await say("agent", agent.clarify);
    else if (reply.next === "partial") await say("agent", agent.partial);
    else if (reply.next === "readBack") {
      // Read the date (and partial quantity) back before closing, as promised in Round 1.
      const partialDate = scenario.truth.quantityReady ? addDays(todayISO(), scenario.truth.partialInDays ?? 2) : promised;
      const qty = scenario.truth.quantityReady ? String(scenario.truth.quantityReady) : undefined;
      await say("agent", agent.readBack(formatDate(partialDate), qty));
      await say("supplier", SUPPLIER_YES[supplier.language]);
      await say("agent", agent.close);
      break;
    } else {
      await say("agent", agent[reply.next]);
      break;
    }
  }

  setState(call.id, "done", { endedAt: now() });
  const t = scenario.truth;
  await finishCall(call.id, () => ({
    status: t.status,
    promisedDate: promised,
    quantityReady: t.quantityReady ?? null,
    reason: t.reason ?? null,
    confidence: t.confidence,
    quote: scenario.replies[0].line.text,
    needsHuman: Boolean(t.needsHuman),
  }));
}

function noAnswer(): CallExtraction {
  return { status: "no_answer", promisedDate: null, quantityReady: null, reason: "Did not answer", confidence: 1, quote: null, needsHuman: false };
}

// ---------- Outcome ----------

const RELIABILITY_DELTA: Record<CallExtraction["status"], number> = {
  dispatched: 0.04, confirmed: 0.02, delayed: -0.08, unclear: -0.04, no_answer: -0.05, pending: 0,
};

/** Extracts the outcome from the transcript and applies it to orders, tasks and the supplier. */
export async function finishCall(callId: number, fallback: () => CallExtraction): Promise<CallExtraction> {
  const db = getDb();
  const call = db.select().from(calls).where(eq(calls.id, callId)).get()!;
  const callOrders = db.select().from(orders).where(inArray(orders.id, call.orderIds)).all();
  const contact = db.select().from(suppliers).where(eq(suppliers.id, call.supplierId)).get()!;
  const role = roleConfig(contact.business, contact.role);
  const { result, source } = await extractOutcome({ orders: callOrders, transcript: call.transcript, guide: role.outcomeGuide, contactNoun: role.contact.en }, fallback);
  console.log(`[calls] call ${callId} → ${result.status} (${source}, confidence ${result.confidence})`);

  const ts = now();
  db.transaction((tx) => {
    tx.update(calls).set({ extracted: result }).where(eq(calls.id, callId)).run();

    for (const o of callOrders) {
      tx.update(orders)
        .set({
          status: statusForOrder(result, o.dueDate),
          promisedDate: result.promisedDate ?? o.promisedDate,
          delayReason: result.reason ?? null,
          lastQuote: result.quote ?? o.lastQuote,
          updatedAt: ts,
        })
        .where(eq(orders.id, o.id))
        .run();
    }

    settlePromises(tx, { callId, supplierId: contact.id, orders: callOrders, result, isSupplier: contact.role === "supplier", now: ts });

    const firstOrder = callOrders[0]?.id ?? null;
    if (result.needsHuman) {
      tx.insert(tasks).values({ type: "call_back", orderId: firstOrder, note: result.reason ? (/call back/i.test(result.reason) ? `${result.reason}.` : `${result.reason}. Call back now.`) : `${role.contact.en} asked to speak to a person. Call back.`, dueAt: ts }).run();
    } else if (result.status === "no_answer") {
      const retryAt = new Date(Date.now() + 30 * 60_000).toISOString();
      tx.insert(tasks).values({ type: "follow_up", orderId: firstOrder, note: `No answer (attempt ${call.attempt}/3). Retry in 30 minutes; WhatsApp ready.`, dueAt: retryAt }).run();
    } else if (result.status === "unclear") {
      tx.insert(tasks).values({ type: "follow_up", orderId: firstOrder, note: `Vague answer${result.quote ? `: “${result.quote}”` : ""}. Follow up tomorrow.`, dueAt: addDays(todayISO(), 1) }).run();
    }

    // Reliability is about suppliers keeping their word; a customer skipping a meal is not a failure.
    if (contact.role === "supplier") {
      const score = Math.min(1, Math.max(0, contact.reliabilityScore + RELIABILITY_DELTA[result.status]));
      tx.update(suppliers).set({ reliabilityScore: Math.round(score * 100) / 100 }).where(eq(suppliers.id, contact.id)).run();
    }
  });
  return result;
}

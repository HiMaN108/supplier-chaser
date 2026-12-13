"use client";

import { useState } from "react";

const TOKEN_KEY = "demo-reset-token";

function savedToken(): string {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? "";
  } catch {
    return "";
  }
}

/**
 * Small "Reset demo" control: puts every order, promise and call back to the seed.
 * On a shared deployment (resetProtected) it needs the reset token, asked once and
 * remembered in this browser, so visitors can't wipe the demo for everyone.
 */
export function ResetDemo({ protectedReset, onDone }: { protectedReset: boolean; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const start = () => {
    setMsg(null);
    setToken(savedToken());
    setOpen(true);
  };

  const reset = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/demo/reset", { method: "POST", headers: protectedReset ? { "x-reset-token": token.trim() } : {} });
      if (res.status === 401) {
        try {
          localStorage.removeItem(TOKEN_KEY);
        } catch {}
        setMsg({ ok: false, text: "That token didn't work. Nothing was reset." });
        return;
      }
      if (!res.ok) throw new Error();
      if (protectedReset) {
        try {
          localStorage.setItem(TOKEN_KEY, token.trim());
        } catch {}
      }
      setOpen(false);
      setMsg({ ok: true, text: "Demo reset: every order, promise and call is back to the start." });
      onDone();
    } catch {
      setMsg({ ok: false, text: "Couldn't reach the server. Nothing was reset." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto mt-10 max-w-7xl px-4 text-sm lg:px-8">
      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4 text-mute">
        {!open ? (
          <button onClick={start} className="rounded-full border border-line px-3 py-1.5 font-medium hover:border-ink hover:text-ink">
            ↺ Reset demo
          </button>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void reset();
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <span className="font-medium text-ink">Reset all demo data for everyone using this app?</span>
            {protectedReset && (
              <input
                type="password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Reset token"
                aria-label="Reset token"
                autoFocus
                className="w-44 rounded-lg border border-line bg-white px-2.5 py-1.5 text-ink outline-none focus:border-ink"
              />
            )}
            <button type="submit" disabled={busy || (protectedReset && !token.trim())} className="rounded-full bg-ink px-3 py-1.5 font-semibold text-cream disabled:opacity-40">
              {busy ? "Resetting…" : "Reset"}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="rounded-full px-3 py-1.5 font-medium hover:text-ink">
              Cancel
            </button>
          </form>
        )}
        {msg && <span className={msg.ok ? "text-emerald-700" : "text-red-700"}>{msg.text}</span>}
        {!open && !msg && <span className="text-xs">Puts every order, promise and call back to the start. Demo dates move forward each day on their own.</span>}
      </div>
    </div>
  );
}

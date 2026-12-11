"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "awaaz_api_key";

type Usage = {
    key_prefix: string;
    label: string;
    plan: string;
    status: string;
    quotas: { monthly_minutes_quota: number; monthly_chars_quota: number; rate_limit_per_min: number };
    usage_this_month: { minutes: number; chars: number; requests: number; cost_cents: number };
    remaining: { minutes: number | null; chars: number | null };
    month: string;
};

export function DashboardView() {
    const [apiKey, setApiKey] = useState("");
    const [data, setData] = useState<Usage | null>(null);
    const [phase, setPhase] = useState<"idle" | "loading" | "error">("idle");
    const [message, setMessage] = useState("");

    useEffect(() => {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) setApiKey(saved);
    }, []);

    async function load() {
        const key = apiKey.trim();
        if (!key) {
            setPhase("error");
            setMessage("Paste your API key first.");
            return;
        }
        window.localStorage.setItem(STORAGE_KEY, key);
        setPhase("loading");
        setMessage("");
        try {
            const res = await fetch("/api/usage", { headers: { Authorization: `Bearer ${key}` } });
            const body = (await res.json()) as Usage & { error?: string };
            if (res.status === 401) {
                setPhase("error");
                setMessage("Invalid or revoked API key.");
                setData(null);
                return;
            }
            if (body.error) {
                setPhase("error");
                setMessage(body.error);
                setData(null);
                return;
            }
            setData(body);
            setPhase("idle");
        } catch (e) {
            setPhase("error");
            setMessage(`Request failed: ${(e as Error).message}`);
        }
    }

    const u = data?.usage_this_month;
    const q = data?.quotas;
    const r = data?.remaining;

    return (
        <div className="mt-10 max-w-3xl rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-2)] p-6">
            <label className="block text-sm font-bold text-[var(--color-ink)]">
                Your API key
                <input
                    type="password"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="awaaz_sk_…"
                    className="mt-2 w-full rounded-lg border border-[var(--color-line)] bg-white px-3 py-2 font-mono text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-accent)]"
                />
            </label>
            <button
                type="button"
                onClick={load}
                disabled={phase === "loading"}
                className="btn btn-primary mt-4 self-start text-sm disabled:opacity-60"
            >
                {phase === "loading" ? "Loading…" : "Show my usage"}
            </button>

            {phase === "error" && (
                <p className="mt-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{message}</p>
            )}

            {data && (
                <div className="mt-6 space-y-4">
                    <div className="rounded-lg border border-[var(--color-line)] bg-white p-4">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <p className="text-sm font-bold text-[var(--color-ink)]">{data.label}</p>
                            <span className="rounded-full bg-[var(--color-paper)] px-2 py-0.5 text-xs text-[var(--color-muted)]">
                                {data.key_prefix}… · {data.plan} · {data.status}
                            </span>
                        </div>
                        <p className="mt-1 text-xs text-[var(--color-muted)]">Billing month: {data.month}</p>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                        <Stat
                            label="Audio transcribed"
                            value={`${(u?.minutes ?? 0).toFixed(2)} min`}
                            sub={
                                q && q.monthly_minutes_quota > 0
                                    ? `of ${q.monthly_minutes_quota} min · ${r?.minutes != null ? r.minutes.toFixed(1) : "∞"} left`
                                    : "unlimited plan"
                            }
                        />
                        <Stat
                            label="Text translated"
                            value={`${u?.chars ?? 0} chars`}
                            sub={
                                q && q.monthly_chars_quota > 0
                                    ? `of ${q.monthly_chars_quota} chars · ${r?.chars ?? "∞"} left`
                                    : "unlimited plan"
                            }
                        />
                        <Stat label="Requests this month" value={`${u?.requests ?? 0}`} sub={`rate cap ${q?.rate_limit_per_min ?? "?"}/min`} />
                        <Stat label="Metered cost" value={`$${((u?.cost_cents ?? 0) / 100).toFixed(2)}`} sub="pay-as-you-go accrual" />
                    </div>

                    <p className="text-xs text-[var(--color-muted)]">
                        Usage is updated after each job completes. Async jobs are billed when the GPU finishes.
                    </p>
                </div>
            )}
        </div>
    );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
    return (
        <div className="rounded-lg border border-[var(--color-line)] bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">{label}</p>
            <p className="mt-1 text-xl font-bold text-[var(--color-ink)]">{value}</p>
            <p className="mt-1 text-xs text-[var(--color-muted)]">{sub}</p>
        </div>
    );
}

"use client";

import { useCallback, useEffect, useState } from "react";

type Usage = {
    email: string | null;
    key_prefix: string;
    label: string;
    plan: string;
    status: string;
    quotas: { monthly_minutes_quota: number; monthly_chars_quota: number; rate_limit_per_min: number };
    usage_this_month: { minutes: number; chars: number; requests: number; cost_cents: number };
    remaining: { minutes: number | null; chars: number | null };
    month: string;
};

type Phase = "checking" | "auth" | "keyonce" | "dashboard";

const card = "rounded-xl border border-[var(--color-line)] bg-white p-5";

const PLAN_CARDS = [
    {
        id: "free",
        name: "Free",
        price: "$0",
        blurb: "600 min transcription + 50k chars translation per month",
    },
    {
        id: "starter",
        name: "Starter",
        price: "$19",
        blurb: "3,000 min transcription + 300k chars translation per month",
    },
    {
        id: "pro",
        name: "Pro",
        price: "$49",
        blurb: "10,000 min transcription + 1M chars translation per month",
    },
] as const;

export function DashboardView() {
    const [phase, setPhase] = useState<Phase>("checking");
    const [usage, setUsage] = useState<Usage | null>(null);
    const [freshKey, setFreshKey] = useState<string | null>(null);
    const [authMode, setAuthMode] = useState<"login" | "signup">("signup");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const [notice, setNotice] = useState("");
    const [upgrading, setUpgrading] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);

    const loadUsage = useCallback(async () => {
        setMessage("");
        const res = await fetch("/api/usage", { cache: "no-store" });
        if (res.ok) {
            setUsage((await res.json()) as Usage);
            setPhase("dashboard");
        } else {
            setPhase("auth");
        }
    }, []);

    useEffect(() => {
        // post-checkout landing (?upgraded=1 / ?billing=1 from Stripe redirects)
        const params = new URLSearchParams(window.location.search);
        if (params.get("upgraded")) setNotice("Payment complete — your new plan is active.");
        if (params.get("billing")) setNotice("Checkout canceled — no charge was made.");
        if (params.get("upgraded") || params.get("billing")) {
            window.history.replaceState(null, "", window.location.pathname);
        }
        loadUsage().catch(() => setPhase("auth"));
    }, [loadUsage]);

    async function upgrade(plan: string) {
        setUpgrading(plan);
        setMessage("");
        try {
            const res = await fetch("/api/stripe/checkout", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ plan }),
            });
            const body = (await res.json()) as { url?: string; error?: string };
            if (res.ok && body.url) {
                window.location.href = body.url;
                return;
            }
            setMessage(body.error ?? `checkout failed (${res.status})`);
        } catch (e) {
            setMessage(`checkout request failed: ${(e as Error).message}`);
        } finally {
            setUpgrading(null);
        }
    }

    async function copyKey(key: string) {
        try {
            await navigator.clipboard.writeText(key);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            /* clipboard blocked */
        }
    }

    async function submitAuth(e: React.FormEvent) {
        e.preventDefault();
        setBusy(true);
        setMessage("");
        try {
            const endpoint = authMode === "signup" ? "/api/auth/signup" : "/api/auth/login";
            const res = await fetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: email.trim(), password }),
            });
            const body = (await res.json()) as { error?: string; key?: string; email?: string };
            if (!res.ok) {
                setMessage(body.error ?? `failed (${res.status})`);
                return;
            }
            setPassword("");
            if (authMode === "signup" && body.key) {
                setFreshKey(body.key);
                setPhase("keyonce");
            } else {
                await loadUsage();
            }
        } catch (e) {
            setMessage(`request failed: ${(e as Error).message}`);
        } finally {
            setBusy(false);
        }
    }

    async function regenerate() {
        if (!window.confirm("Regenerate your API key? The old key stops working immediately.")) return;
        setBusy(true);
        setMessage("");
        try {
            const res = await fetch("/api/auth/regenerate", { method: "POST" });
            const body = (await res.json()) as { error?: string; key?: string };
            if (!res.ok) {
                setMessage(body.error ?? `failed (${res.status})`);
                return;
            }
            setFreshKey(body.key ?? null);
            setPhase("keyonce");
        } finally {
            setBusy(false);
        }
    }

    async function logout() {
        await fetch("/api/auth/logout", { method: "POST" });
        setUsage(null);
        setPhase("auth");
        setAuthMode("login");
    }

    // ---- phase: checking ----
    if (phase === "checking") {
        return <div className={`${card} mt-10 max-w-3xl text-sm text-[var(--color-muted)]`}>Loading your dashboard…</div>;
    }

    // ---- phase: key-once (after signup or regenerate) ----
    if (phase === "keyonce" && freshKey) {
        return (
            <div className={`${card} mt-10 max-w-3xl`}>
                <p className="text-sm font-bold text-[var(--color-ink)]">Your new API key</p>
                <p className="mt-1 text-xs text-red-600 font-semibold">
                    Copy it now — for security it is shown only this once.
                </p>
                <div className="mt-3 flex items-stretch gap-2">
                    <code className="flex-1 overflow-x-auto rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-2)] px-3 py-3 font-mono text-sm text-[var(--color-ink)]">
                        {freshKey}
                    </code>
                    <button
                        type="button"
                        onClick={() => copyKey(freshKey)}
                        className="btn btn-primary whitespace-nowrap text-sm"
                    >
                        {copied ? "Copied" : "Copy"}
                    </button>
                </div>
                <p className="mt-3 text-xs text-[var(--color-muted)]">
                    Use it as <code className="font-mono">Authorization: Bearer &lt;key&gt;</code> on /api/transcribe and
                    /api/translate.
                </p>
                <button
                    type="button"
                    onClick={async () => {
                        setFreshKey(null);
                        await loadUsage();
                    }}
                    className="btn btn-primary mt-5 text-sm"
                >
                    Go to my dashboard
                </button>
            </div>
        );
    }

    // ---- phase: auth (sign in / create account) ----
    if (phase === "auth") {
        return (
            <div className={`${card} mt-10 max-w-md`}>
                <div className="flex gap-2">
                    {(
                        [
                            ["signup", "Create account"],
                            ["login", "Sign in"],
                        ] as const
                    ).map(([value, label]) => (
                        <button
                            key={value}
                            type="button"
                            onClick={() => { setAuthMode(value); setMessage(""); }}
                            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                                authMode === value
                                    ? "bg-[var(--color-accent)] text-white"
                                    : "border border-[var(--color-line)] text-[var(--color-ink-2)] hover:border-[var(--color-accent)]"
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
                <form onSubmit={submitAuth} className="mt-5 space-y-4">
                    <label className="block text-sm font-bold text-[var(--color-ink)]">
                        Email
                        <input
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@company.com"
                            className="mt-1.5 w-full rounded-lg border border-[var(--color-line)] bg-white px-3 py-2 text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-accent)]"
                        />
                    </label>
                    <label className="block text-sm font-bold text-[var(--color-ink)]">
                        Password {authMode === "signup" && <span className="font-normal text-[var(--color-muted)]">(min 8 characters)</span>}
                        <input
                            type="password"
                            required
                            minLength={authMode === "signup" ? 8 : 1}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            className="mt-1.5 w-full rounded-lg border border-[var(--color-line)] bg-white px-3 py-2 text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-accent)]"
                        />
                    </label>
                    {message && (
                        <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{message}</p>
                    )}
                    <button type="submit" disabled={busy} className="btn btn-primary w-full text-sm disabled:opacity-60">
                        {busy ? "Working…" : authMode === "signup" ? "Create account & get API key" : "Sign in"}
                    </button>
                </form>
                <p className="mt-4 text-xs text-[var(--color-muted)]">
                    {authMode === "signup"
                        ? "Creating an account issues your personal awaaz_sk_ API key instantly — 600 transcription minutes + 50,000 translation characters per month included."
                        : "Signing in shows your API key and live usage."}
                </p>
            </div>
        );
    }

    // ---- phase: dashboard ----
    const u = usage!.usage_this_month;
    const q = usage!.quotas;
    const r = usage!.remaining;
    const minPct = q.monthly_minutes_quota > 0 ? Math.min(100, (u.minutes / q.monthly_minutes_quota) * 100) : 0;
    const charPct = q.monthly_chars_quota > 0 ? Math.min(100, (u.chars / q.monthly_chars_quota) * 100) : 0;

    return (
        <div className="mt-10 max-w-3xl space-y-5">
            {/* header row */}
            <div className={`${card} flex flex-wrap items-center justify-between gap-3`}>
                <div>
                    <p className="text-lg font-bold text-[var(--color-ink)]">{usage!.email ?? usage!.label}</p>
                    <p className="text-xs text-[var(--color-muted)]">
                        {usage!.plan} plan · billing month {usage!.month} · account in good standing
                    </p>
                </div>
                <button type="button" onClick={logout} className="btn text-sm border border-[var(--color-line)]">
                    Sign out
                </button>
            </div>

            {notice && (
                <p className="rounded-lg border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-800">{notice}</p>
            )}
            {message && (
                <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{message}</p>
            )}

            {/* API key card */}
            <div className={card}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p className="text-sm font-bold text-[var(--color-ink)]">API key</p>
                        <p className="mt-1 font-mono text-sm text-[var(--color-ink-2)]">{usage!.key_prefix}…</p>
                    </div>
                    <button
                        type="button"
                        onClick={regenerate}
                        disabled={busy}
                        className="btn text-sm border border-[var(--color-line)] disabled:opacity-60"
                    >
                        Regenerate key
                    </button>
                </div>
                <p className="mt-2 text-xs text-[var(--color-muted)]">
                    The full key was shown once when it was created. Lost it? Regenerate — the old key stops working
                    immediately.
                </p>
            </div>

            {/* usage stats */}
            <div className="grid gap-4 sm:grid-cols-2">
                <div className={card}>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">Audio transcribed</p>
                    <p className="mt-1 text-2xl font-bold text-[var(--color-ink)]">{u.minutes.toFixed(2)} min</p>
                    {q.monthly_minutes_quota > 0 ? (
                        <>
                            <div className="mt-2 h-2 w-full rounded-full bg-[var(--color-paper-2)]">
                                <div className="h-2 rounded-full bg-[var(--color-accent)]" style={{ width: `${minPct}%` }} />
                            </div>
                            <p className="mt-1.5 text-xs text-[var(--color-muted)]">
                                {minPct.toFixed(0)}% of {q.monthly_minutes_quota} min · {r.minutes != null ? r.minutes.toFixed(1) : "∞"} left
                            </p>
                        </>
                    ) : (
                        <p className="mt-1.5 text-xs text-[var(--color-muted)]">no cap on this plan</p>
                    )}
                </div>
                <div className={card}>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">Text translated</p>
                    <p className="mt-1 text-2xl font-bold text-[var(--color-ink)]">{u.chars.toLocaleString()} chars</p>
                    {q.monthly_chars_quota > 0 ? (
                        <>
                            <div className="mt-2 h-2 w-full rounded-full bg-[var(--color-paper-2)]">
                                <div className="h-2 rounded-full bg-[var(--color-accent)]" style={{ width: `${charPct}%` }} />
                            </div>
                            <p className="mt-1.5 text-xs text-[var(--color-muted)]">
                                {charPct.toFixed(0)}% of {q.monthly_chars_quota.toLocaleString()} · {r.chars?.toLocaleString() ?? "∞"} left
                            </p>
                        </>
                    ) : (
                        <p className="mt-1.5 text-xs text-[var(--color-muted)]">no cap on this plan</p>
                    )}
                </div>
                <div className={card}>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">Requests this month</p>
                    <p className="mt-1 text-2xl font-bold text-[var(--color-ink)]">{u.requests}</p>
                    <p className="mt-1.5 text-xs text-[var(--color-muted)]">rate cap {q.rate_limit_per_min}/min</p>
                </div>
                <div className={card}>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">Metered cost</p>
                    <p className="mt-1 text-2xl font-bold text-[var(--color-ink)]">${(u.cost_cents / 100).toFixed(2)}</p>
                    <p className="mt-1.5 text-xs text-[var(--color-muted)]">pay-as-you-go accrual</p>
                </div>
            </div>

            {/* plans / billing */}
            <div className={card}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p className="text-sm font-bold text-[var(--color-ink)]">Plan &amp; billing</p>
                        <p className="mt-1 text-xs text-[var(--color-muted)]">
                            Current plan: <span className="font-semibold text-[var(--color-ink-2)]">
                                {usage!.plan === "payg" ? "Free" : PLAN_CARDS.find((p) => p.id === usage!.plan)?.name ?? usage!.plan}
                            </span> · quotas apply per calendar month
                        </p>
                    </div>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    {PLAN_CARDS.map((p) => {
                        const current = usage!.plan === p.id || (p.id === "free" && (usage!.plan === "payg" || !PLAN_CARDS.some((x) => x.id === usage!.plan)));
                        return (
                            <div
                                key={p.id}
                                className={`rounded-lg border p-4 ${current ? "border-[var(--color-accent)]" : "border-[var(--color-line)]"}`}
                            >
                                <div className="flex items-baseline justify-between">
                                    <p className="text-sm font-bold text-[var(--color-ink)]">{p.name}</p>
                                    <p className="text-sm font-semibold text-[var(--color-ink-2)]">
                                        {p.price}<span className="text-xs font-normal text-[var(--color-muted)]">/mo</span>
                                    </p>
                                </div>
                                <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-muted)]">{p.blurb}</p>
                                {current ? (
                                    <p className="mt-3 text-xs font-semibold text-[var(--color-accent)]">Current plan</p>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => upgrade(p.id)}
                                        disabled={upgrading !== null}
                                        className="btn btn-primary mt-3 w-full text-xs disabled:opacity-60"
                                    >
                                        {upgrading === p.id ? "Opening Stripe…" : p.id === "free" ? "Downgrade" : "Upgrade"}
                                    </button>
                                )}
                            </div>
                        );
                    })}
                </div>
                <p className="mt-3 text-xs text-[var(--color-muted)]">
                    Upgrades open a secure Stripe Checkout and activate instantly via webhook. Downgrades apply at the end
                    of the billing period when the subscription is canceled.
                </p>
            </div>

            {/* quickstart */}
            <div className={card}>
                <p className="text-sm font-bold text-[var(--color-ink)]">Quick start</p>
                <pre className="mt-3 overflow-x-auto rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-2)] p-3 font-mono text-xs leading-relaxed text-[var(--color-ink)]">{`curl -X POST https://awaazen.com/api/transcribe \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"audio_url": "https://example.com/recording.mp3"}'`}</pre>
                <div className="mt-3 flex flex-wrap gap-4 text-xs">
                    <a className="underline text-[var(--color-accent)]" href="/try">Test in the browser</a>
                    <a className="underline text-[var(--color-accent)]" href="/transcription-api">Transcription docs</a>
                    <a className="underline text-[var(--color-accent)]" href="/translation-api">Translation docs</a>
                </div>
            </div>
        </div>
    );
}

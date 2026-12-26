"use client";

import { useCallback, useEffect, useState } from "react";

type Usage = {
    email: string | null;
    email_verified: boolean | null;
    key_prefix: string;
    label: string;
    plan: string;
    status: string;
    quotas: { monthly_minutes_quota: number; monthly_chars_quota: number; rate_limit_per_min: number };
    usage_this_month: { minutes: number; chars: number; requests: number; cost_cents: number };
    remaining: { minutes: number | null; chars: number | null };
    month: string;
};

type HistoryMonth = { month: string; minutes: number; chars: number; requests: number; cost_cents: number };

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
    const [history, setHistory] = useState<HistoryMonth[] | null>(null);
    const [showForgot, setShowForgot] = useState(false);
    const [forgotEmail, setForgotEmail] = useState("");
    const [verifyBusy, setVerifyBusy] = useState(false);

    const loadUsage = useCallback(async () => {
        setMessage("");
        const res = await fetch("/api/usage", { cache: "no-store" });
        if (res.ok) {
            setUsage((await res.json()) as Usage);
            setPhase("dashboard");
            fetch("/api/usage/history", { cache: "no-store" })
                .then((r) => (r.ok ? r.json() : null))
                .then((b) => setHistory((b as { months?: HistoryMonth[] } | null)?.months ?? []))
                .catch(() => setHistory([]));
        } else {
            setPhase("auth");
        }
    }, []);

    useEffect(() => {
        // post-checkout / post-verification landing params
        const params = new URLSearchParams(window.location.search);
        if (params.get("upgraded")) setNotice("Payment complete — your new plan is active.");
        if (params.get("billing")) setNotice("Checkout canceled — no charge was made.");
        if (params.get("verified")) setNotice("Email verified — thank you!");
        if (params.get("verify_failed")) setNotice("That verification link is invalid or was already used. Use the \"Verify email\" button to get a new one.");
        if (params.get("upgraded") || params.get("billing") || params.get("verified") || params.get("verify_failed")) {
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

    async function submitForgot(e: React.FormEvent) {
        e.preventDefault();
        setBusy(true);
        setMessage("");
        try {
            const res = await fetch("/api/auth/forgot", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: forgotEmail.trim() }),
            });
            // generic response — never reveals whether the account exists
            if (res.ok) {
                setShowForgot(false);
                setNotice("If that email has an account, reset instructions are on their way (or your admin can hand you a reset link).");
            } else {
                setMessage(`request failed (${res.status})`);
            }
        } catch (e2) {
            setMessage(`request failed: ${(e2 as Error).message}`);
        } finally {
            setBusy(false);
        }
    }

    async function verifyNow() {
        setVerifyBusy(true);
        setMessage("");
        try {
            const res = await fetch("/api/auth/resend", { method: "POST" });
            const body = (await res.json()) as { sent?: boolean; verify_url?: string; error?: string };
            if (res.ok && body.sent) {
                setNotice("Verification email sent — check your inbox (and spam folder).");
            } else if (res.ok && body.verify_url) {
                window.location.href = body.verify_url;
                return;
            } else {
                setMessage(body.error ?? "could not start verification");
            }
        } catch (e2) {
            setMessage(`request failed: ${(e2 as Error).message}`);
        } finally {
            setVerifyBusy(false);
        }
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
                {showForgot ? (
                    <form onSubmit={submitForgot} className="mt-4 space-y-3 border-t border-[var(--color-line)] pt-4">
                        <p className="text-sm font-bold text-[var(--color-ink)]">Forgot password</p>
                        <input
                            type="email"
                            required
                            value={forgotEmail}
                            onChange={(e) => setForgotEmail(e.target.value)}
                            placeholder="your account email"
                            className="w-full rounded-lg border border-[var(--color-line)] bg-white px-3 py-2 text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-accent)]"
                        />
                        <div className="flex gap-2">
                            <button type="submit" disabled={busy} className="btn btn-primary text-sm disabled:opacity-60">
                                {busy ? "Sending…" : "Send reset link"}
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowForgot(false)}
                                className="btn text-sm border border-[var(--color-line)]"
                            >
                                Cancel
                            </button>
                        </div>
                    </form>
                ) : (
                    <button
                        type="button"
                        onClick={() => { setShowForgot(true); setMessage(""); }}
                        className="mt-3 text-xs font-semibold text-[var(--color-accent)] underline"
                    >
                        Forgot password?
                    </button>
                )}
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

            {/* email verification banner */}
            {usage!.email_verified === false && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <p className="text-sm font-bold text-[var(--color-ink)]">Verify your email</p>
                            <p className="mt-1 text-xs text-[var(--color-ink-2)]">
                                Confirm {usage!.email} so we can reach you about your account, invoices and incidents.
                                Your API key works normally while you wait.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={verifyNow}
                            disabled={verifyBusy}
                            className="btn btn-primary text-sm disabled:opacity-60"
                        >
                            {verifyBusy ? "Sending…" : "Verify email"}
                        </button>
                    </div>
                </div>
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

            {/* usage history */}
            <div className={card}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p className="text-sm font-bold text-[var(--color-ink)]">Usage history</p>
                        <p className="mt-1 text-xs text-[var(--color-muted)]">Month-by-month totals for this API key (last 12 months)</p>
                    </div>
                </div>
                {history === null ? (
                    <p className="mt-3 text-sm text-[var(--color-muted)]">Loading history…</p>
                ) : history.length === 0 ? (
                    <p className="mt-3 text-sm text-[var(--color-muted)]">No usage recorded yet — your first API call will appear here.</p>
                ) : (
                    <div className="mt-3 overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead>
                                <tr className="border-b border-[var(--color-line)] text-xs uppercase tracking-wide text-[var(--color-muted)]">
                                    <th className="py-2 pr-4">Month</th>
                                    <th className="py-2 pr-4">Audio (min)</th>
                                    <th className="py-2 pr-4">Chars</th>
                                    <th className="py-2 pr-4">Requests</th>
                                    <th className="py-2">Metered cost</th>
                                </tr>
                            </thead>
                            <tbody>
                                {history.map((h) => (
                                    <tr key={h.month} className="border-b border-[var(--color-line)] last:border-0">
                                        <td className="py-2 pr-4 font-semibold text-[var(--color-ink)]">
                                            {h.month}
                                            {h.month === usage!.month && (
                                                <span className="ml-2 rounded-full bg-[var(--color-paper-2)] px-2 py-0.5 text-xs font-semibold text-[var(--color-ink-2)]">current</span>
                                            )}
                                        </td>
                                        <td className="py-2 pr-4 text-[var(--color-ink-2)]">{h.minutes.toFixed(2)}</td>
                                        <td className="py-2 pr-4 text-[var(--color-ink-2)]">{h.chars.toLocaleString()}</td>
                                        <td className="py-2 pr-4 text-[var(--color-ink-2)]">{h.requests}</td>
                                        <td className="py-2 text-[var(--color-ink-2)]">${(h.cost_cents / 100).toFixed(2)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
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

"use client";

import { useCallback, useEffect, useState } from "react";

type AdminKey = {
    id: string;
    key_prefix: string;
    label: string;
    plan: string;
    status: string;
    created_at: number;
    quotas: { monthly_minutes_quota: number; monthly_chars_quota: number; rate_limit_per_min: number };
    usage_this_month: { minutes: number; chars: number; requests: number; cost_cents: number };
};

const STORE = "awaaz_admin_key";
const card = "rounded-xl border border-[var(--color-line)] bg-white p-5";

export function AdminView() {
    const [adminKey, setAdminKey] = useState("");
    const [unlocked, setUnlocked] = useState(false);
    const [keys, setKeys] = useState<AdminKey[] | null>(null);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    // create-key form
    const [newLabel, setNewLabel] = useState("");
    const [newMinutes, setNewMinutes] = useState("600");
    const [newChars, setNewChars] = useState("50000");
    const [createdKey, setCreatedKey] = useState<string | null>(null);
    const [resetLink, setResetLink] = useState<{ email: string; url: string } | null>(null);

    useEffect(() => {
        const saved = window.sessionStorage.getItem(STORE);
        if (saved) {
            setAdminKey(saved);
            setUnlocked(true);
        }
    }, []);

    const load = useCallback(async (key: string) => {
        setBusy(true);
        setMessage("");
        try {
            const res = await fetch("/api/keys", { headers: { Authorization: `Bearer ${key}` }, cache: "no-store" });
            const body = (await res.json()) as { keys?: AdminKey[]; error?: string };
            if (!res.ok) {
                setMessage(body.error ?? `failed (${res.status})`);
                setKeys(null);
                return;
            }
            setKeys(body.keys ?? []);
            setUnlocked(true);
            window.sessionStorage.setItem(STORE, key);
        } finally {
            setBusy(false);
        }
    }, []);

    async function createKey(e: React.FormEvent) {
        e.preventDefault();
        setBusy(true);
        setMessage("");
        try {
            const res = await fetch("/api/keys", {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminKey}` },
                body: JSON.stringify({
                    label: newLabel.trim(),
                    monthly_minutes_quota: Number(newMinutes) || 0,
                    monthly_chars_quota: Number(newChars) || 0,
                }),
            });
            const body = (await res.json()) as { key?: string; error?: string };
            if (!res.ok) {
                setMessage(body.error ?? `failed (${res.status})`);
                return;
            }
            setCreatedKey(body.key ?? null);
            setNewLabel("");
            await load(adminKey);
        } finally {
            setBusy(false);
        }
    }

    async function revoke(id: string) {
        if (!window.confirm("Revoke this key? The customer loses access immediately.")) return;
        setBusy(true);
        try {
            await fetch("/api/keys/revoke", {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminKey}` },
                body: JSON.stringify({ id }),
            });
            await load(adminKey);
        } finally {
            setBusy(false);
        }
    }

    async function makeResetLink(label: string) {
        setBusy(true);
        setMessage("");
        try {
            const res = await fetch("/api/auth/reset-link", {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminKey}` },
                body: JSON.stringify({ email: label.trim().toLowerCase() }),
            });
            const body = (await res.json()) as { reset_url?: string; error?: string };
            if (!res.ok) {
                setMessage(body.error ?? `failed (${res.status})`);
                return;
            }
            setResetLink({ email: label, url: body.reset_url ?? "" });
        } finally {
            setBusy(false);
        }
    }

    if (!unlocked) {
        return (
            <div className={`${card} mt-10 max-w-md`}>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        load(adminKey.trim());
                    }}
                >
                    <label className="block text-sm font-bold text-[var(--color-ink)]">
                        Admin key
                        <input
                            type="password"
                            value={adminKey}
                            onChange={(e) => setAdminKey(e.target.value)}
                            placeholder="awaaz_admin_…"
                            className="mt-1.5 w-full rounded-lg border border-[var(--color-line)] bg-white px-3 py-2 font-mono text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-accent)]"
                        />
                    </label>
                    {message && <p className="mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{message}</p>}
                    <button type="submit" disabled={busy} className="btn btn-primary mt-4 text-sm disabled:opacity-60">
                        {busy ? "Checking…" : "Unlock admin panel"}
                    </button>
                </form>
                <p className="mt-3 text-xs text-[var(--color-muted)]">
                    The admin key is kept in this tab only (sessionStorage) — never sent anywhere except Awaaz.
                </p>
            </div>
        );
    }

    return (
        <div className="mt-10 max-w-5xl space-y-5">
            {message && <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{message}</p>}

            {createdKey && (
                <div className={card}>
                    <p className="text-sm font-bold text-[var(--color-ink)]">New key created — copy it now (shown once)</p>
                    <code className="mt-2 block overflow-x-auto rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-2)] px-3 py-2 font-mono text-sm">
                        {createdKey}
                    </code>
                    <button type="button" onClick={() => setCreatedKey(null)} className="btn text-sm mt-2 border border-[var(--color-line)]">
                        Dismiss
                    </button>
                </div>
            )}

            {resetLink && (
                <div className={card}>
                    <p className="text-sm font-bold text-[var(--color-ink)]">
                        Password reset link for <span className="font-mono">{resetLink.email}</span> — send it to them now
                    </p>
                    <p className="mt-1 text-xs text-[var(--color-muted)]">
                        Valid 1 hour, single use. Customer sets a new password; all their sessions are logged out. Their API
                        key and quotas are untouched.
                    </p>
                    <code className="mt-2 block overflow-x-auto rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-2)] px-3 py-2 font-mono text-xs">
                        {resetLink.url}
                    </code>
                    <div className="mt-2 flex gap-2">
                        <button
                            type="button"
                            onClick={() => navigator.clipboard?.writeText(resetLink.url).catch(() => {})}
                            className="btn text-sm border border-[var(--color-line)]"
                        >
                            Copy link
                        </button>
                        <button type="button" onClick={() => setResetLink(null)} className="btn text-sm border border-[var(--color-line)]">
                            Dismiss
                        </button>
                    </div>
                </div>
            )}

            {/* create key */}
            <form onSubmit={createKey} className={`${card} grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end`}>
                <label className="block text-sm font-bold text-[var(--color-ink)]">
                    Customer email / label
                    <input
                        type="text"
                        required
                        value={newLabel}
                        onChange={(e) => setNewLabel(e.target.value)}
                        placeholder="customer@email.com"
                        className="mt-1 w-full rounded-lg border border-[var(--color-line)] bg-white px-3 py-2 text-sm"
                    />
                </label>
                <label className="block text-sm font-bold text-[var(--color-ink)]">
                    Minutes / month
                    <input
                        type="number"
                        min="0"
                        value={newMinutes}
                        onChange={(e) => setNewMinutes(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[var(--color-line)] bg-white px-3 py-2 text-sm"
                    />
                </label>
                <label className="block text-sm font-bold text-[var(--color-ink)]">
                    Chars / month
                    <input
                        type="number"
                        min="0"
                        value={newChars}
                        onChange={(e) => setNewChars(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[var(--color-line)] bg-white px-3 py-2 text-sm"
                    />
                </label>
                <button type="submit" disabled={busy} className="btn btn-primary text-sm disabled:opacity-60">
                    {busy ? "…" : "Create key"}
                </button>
            </form>

            {/* customer table */}
            <div className={card + " overflow-x-auto"}>
                <table className="w-full text-left text-sm">
                    <thead>
                        <tr className="border-b border-[var(--color-line)] text-xs uppercase tracking-wide text-[var(--color-muted)]">
                            <th className="py-2 pr-4">Customer (email)</th>
                            <th className="py-2 pr-4">Key</th>
                            <th className="py-2 pr-4">Status</th>
                            <th className="py-2 pr-4">This month</th>
                            <th className="py-2 pr-4">Quotas</th>
                            <th className="py-2">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {(keys ?? []).map((k) => (
                            <tr key={k.id} className="border-b border-[var(--color-line)] last:border-0 align-top">
                                <td className="py-3 pr-4 font-semibold text-[var(--color-ink)]">{k.label}</td>
                                <td className="py-3 pr-4 font-mono text-xs text-[var(--color-ink-2)]">{k.key_prefix}…</td>
                                <td className="py-3 pr-4">
                                    <span
                                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                                            k.status === "active"
                                                ? "bg-green-100 text-green-800"
                                                : "bg-red-100 text-red-800"
                                        }`}
                                    >
                                        {k.status}
                                    </span>
                                </td>
                                <td className="py-3 pr-4 text-xs text-[var(--color-ink-2)]">
                                    {k.usage_this_month.minutes.toFixed(2)} min ·{" "}
                                    {k.usage_this_month.chars.toLocaleString()} chars · {k.usage_this_month.requests} req
                                </td>
                                <td className="py-3 pr-4 text-xs text-[var(--color-muted)]">
                                    {k.quotas.monthly_minutes_quota} min /{" "}
                                    {k.quotas.monthly_chars_quota.toLocaleString()} chars
                                </td>
                                <td className="py-3">
                                    {k.status === "active" && (
                                        <div className="flex flex-col gap-1">
                                            <button
                                                type="button"
                                                onClick={() => revoke(k.id)}
                                                disabled={busy}
                                                className="text-xs font-semibold text-red-600 underline disabled:opacity-50"
                                            >
                                                Revoke
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => makeResetLink(k.label)}
                                                disabled={busy}
                                                className="text-xs font-semibold text-[var(--color-accent)] underline disabled:opacity-50"
                                            >
                                                Reset pw
                                            </button>
                                        </div>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {keys && keys.length === 0 && (
                    <p className="mt-3 text-sm text-[var(--color-muted)]">No customers yet — create the first key above.</p>
                )}
            </div>

            <p className="text-xs text-[var(--color-muted)]">
                Customers self-serve at <a className="underline text-[var(--color-accent)]" href="/dashboard">/dashboard</a> (create
                account with email + password). This table is your back office.
            </p>
        </div>
    );
}

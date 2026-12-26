"use client";

import { useEffect, useState } from "react";

export default function ResetPasswordPage() {
    const [token, setToken] = useState("");
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const [done, setDone] = useState(false);

    useEffect(() => {
        const t = new URLSearchParams(window.location.search).get("token");
        if (t) setToken(t);
    }, []);

    async function submit(e: React.FormEvent) {
        e.preventDefault();
        setMessage("");
        if (password !== confirm) {
            setMessage("Passwords do not match.");
            return;
        }
        setBusy(true);
        try {
            const res = await fetch("/api/auth/reset", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ token: token.trim(), new_password: password }),
            });
            const body = (await res.json()) as { error?: string };
            if (!res.ok) {
                setMessage(body.error ?? `failed (${res.status})`);
                return;
            }
            setDone(true);
        } catch (e2) {
            setMessage(`request failed: ${(e2 as Error).message}`);
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="mx-auto mt-10 max-w-md rounded-xl border border-[var(--color-line)] bg-white p-5">
            <h1 className="text-lg font-bold text-[var(--color-ink)]">Set a new password</h1>
            {done ? (
                <div className="mt-4 space-y-3">
                    <p className="rounded-lg border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-800">
                        Password updated. All previous sessions were logged out — your API key and quotas are unchanged.
                    </p>
                    <a href="/dashboard" className="btn btn-primary inline-block text-sm">
                        Sign in
                    </a>
                </div>
            ) : (
                <form onSubmit={submit} className="mt-4 space-y-4">
                    <label className="block text-sm font-bold text-[var(--color-ink)]">
                        Reset token
                        <input
                            type="text"
                            required
                            value={token}
                            onChange={(e) => setToken(e.target.value)}
                            placeholder="paste the token from your reset link"
                            className="mt-1.5 w-full rounded-lg border border-[var(--color-line)] bg-white px-3 py-2 font-mono text-xs text-[var(--color-ink)] outline-none focus:border-[var(--color-accent)]"
                        />
                    </label>
                    <label className="block text-sm font-bold text-[var(--color-ink)]">
                        New password <span className="font-normal text-[var(--color-muted)]">(min 8 characters)</span>
                        <input
                            type="password"
                            required
                            minLength={8}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            className="mt-1.5 w-full rounded-lg border border-[var(--color-line)] bg-white px-3 py-2 text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-accent)]"
                        />
                    </label>
                    <label className="block text-sm font-bold text-[var(--color-ink)]">
                        Confirm new password
                        <input
                            type="password"
                            required
                            minLength={8}
                            value={confirm}
                            onChange={(e) => setConfirm(e.target.value)}
                            placeholder="••••••••"
                            className="mt-1.5 w-full rounded-lg border border-[var(--color-line)] bg-white px-3 py-2 text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-accent)]"
                        />
                    </label>
                    {message && (
                        <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{message}</p>
                    )}
                    <button type="submit" disabled={busy} className="btn btn-primary w-full text-sm disabled:opacity-60">
                        {busy ? "Saving…" : "Set new password"}
                    </button>
                    <p className="text-xs text-[var(--color-muted)]">
                        Reset links are valid for 1 hour and can be used once. Need a new one? Email support or use the
                        forgot-password form at <a className="underline text-[var(--color-accent)]" href="/dashboard">/dashboard</a>.
                    </p>
                </form>
            )}
        </div>
    );
}

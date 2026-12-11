"use client";

import { useEffect, useRef, useState } from "react";

const SAMPLE_URL = "https://github.com/ggerganov/whisper.cpp/raw/master/samples/jfk.wav";
const STORAGE_KEY = "awaaz_api_key";

type Result = {
    text?: string;
    language?: string;
    duration?: number | string;
    rtfx?: number | string;
    job_id?: string;
};

type Phase = "idle" | "working" | "polling" | "done" | "error";

export function TryPlayground() {
    const [apiKey, setApiKey] = useState("");
    const [audioUrl, setAudioUrl] = useState("");
    const [longAudio, setLongAudio] = useState(false);
    const [phase, setPhase] = useState<Phase>("idle");
    const [message, setMessage] = useState("");
    const [result, setResult] = useState<Result | null>(null);
    const [elapsed, setElapsed] = useState(0);
    const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

    useEffect(() => {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) setApiKey(saved);
        return () => {
            if (pollRef.current) clearInterval(pollRef.current);
            if (tickRef.current) clearInterval(tickRef.current);
        };
    }, []);

    function stopTimers() {
        if (pollRef.current) clearInterval(pollRef.current);
        if (tickRef.current) clearInterval(tickRef.current);
        pollRef.current = null;
        tickRef.current = null;
    }

    function fail(msg: string) {
        stopTimers();
        setPhase("error");
        setMessage(msg);
    }

    async function poll(jobId: string) {
        setPhase("polling");
        setMessage("GPU is transcribing your audio…");
        const started = Date.now();
        stopTimers();
        tickRef.current = setInterval(() => setElapsed(Math.round((Date.now() - started) / 1000)), 1000);
        pollRef.current = setInterval(async () => {
            try {
                const res = await fetch(`/api/transcribe?job_id=${encodeURIComponent(jobId)}`, {
                    headers: { Authorization: `Bearer ${apiKey}` },
                });
                const data = (await res.json()) as Result & { status?: string; error?: string };
                if (data.error) return fail(data.error);
                if (data.status === "COMPLETED" && data.text !== undefined) {
                    stopTimers();
                    setResult(data);
                    setPhase("done");
                    setMessage("");
                    return;
                }
                if (["FAILED", "CANCELLED", "TIMED_OUT"].includes(data.status ?? "")) {
                    return fail(`Job ended as ${data.status}. Try again in a minute.`);
                }
            } catch {
                /* transient network error — keep polling */
            }
        }, 10000);
    }

    async function submit() {
        const key = apiKey.trim();
        if (!key) return fail("Paste your Awaaz API key first.");
        if (!audioUrl.trim()) return fail("Paste a link to an audio file first.");
        if (!/^https?:\/\//i.test(audioUrl.trim())) return fail("The link must start with http:// or https://");

        window.localStorage.setItem(STORAGE_KEY, key);
        setResult(null);
        setMessage("");
        setElapsed(0);
        setPhase("working");
        setMessage("Sending audio to the GPU…");

        try {
            const res = await fetch("/api/transcribe", {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
                body: JSON.stringify({
                    audio_url: audioUrl.trim(),
                    mode: longAudio ? "async" : "sync",
                }),
            });
            const data = (await res.json()) as Result & { error?: string; status?: string };

            if (res.status === 401) return fail("Wrong API key. Check the key and try again.");
            if (data.error) return fail(data.error);

            if (data.job_id && data.text === undefined) {
                setResult({ job_id: data.job_id });
                poll(data.job_id);
            } else {
                setResult(data);
                setPhase("done");
                setMessage("");
            }
        } catch (e) {
            fail(`Request failed: ${(e as Error).message}`);
        }
    }

    const busy = phase === "working" || phase === "polling";

    return (
        <div className="mt-10 max-w-3xl rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-2)] p-6">
            {/* Step 1 — key */}
            <label className="block text-sm font-bold text-[var(--color-ink)]">
                1. Your API key
                <input
                    type="password"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="awaaz_sk_…"
                    disabled={busy}
                    className="mt-2 w-full rounded-lg border border-[var(--color-line)] bg-white px-3 py-2 font-mono text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-accent)]"
                />
            </label>
            <p className="mt-1 text-xs text-[var(--color-muted)]">
                Saved only in this browser — never sent anywhere except Awaaz.
            </p>

            {/* Step 2 — audio url */}
            <label className="mt-6 block text-sm font-bold text-[var(--color-ink)]">
                2. Link to an audio file (mp3, wav, m4a, video links work too)
                <input
                    type="url"
                    value={audioUrl}
                    onChange={(e) => setAudioUrl(e.target.value)}
                    placeholder="https://example.com/podcast-episode.mp3"
                    disabled={busy}
                    className="mt-2 w-full rounded-lg border border-[var(--color-line)] bg-white px-3 py-2 text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-accent)]"
                />
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                <button
                    type="button"
                    onClick={() => setAudioUrl(SAMPLE_URL)}
                    disabled={busy}
                    className="underline text-[var(--color-accent)]"
                >
                    Use sample audio
                </button>
                <label className="flex items-center gap-1.5 text-[var(--color-ink-2)]">
                    <input
                        type="checkbox"
                        checked={longAudio}
                        onChange={(e) => setLongAudio(e.target.checked)}
                        disabled={busy}
                    />
                    Long audio (podcast, over ~2 minutes)
                </label>
            </div>

            {/* Step 3 — go */}
            <button
                type="button"
                onClick={submit}
                disabled={busy}
                className="btn btn-primary mt-6 self-start text-sm disabled:opacity-60"
            >
                {busy ? "Working…" : "Transcribe"}
            </button>

            {/* status */}
            {busy && (
                <p className="mt-4 text-sm text-[var(--color-ink-2)]">
                    {message} {phase === "polling" && `${elapsed}s`}
                    {phase === "polling" && elapsed > 45 && (
                        <span className="block text-xs text-[var(--color-muted)]">
                            First job after a quiet period can take 2–4 minutes while the GPU wakes up. Later jobs
                            finish in seconds.
                        </span>
                    )}
                </p>
            )}

            {phase === "error" && (
                <p className="mt-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {message}
                </p>
            )}

            {phase === "done" && result?.text && (
                <div className="mt-6">
                    <p className="text-sm font-bold text-[var(--color-ink)]">Result</p>
                    <p className="mt-2 whitespace-pre-wrap rounded-lg border border-[var(--color-line)] bg-white p-4 text-sm leading-relaxed text-[var(--color-ink)]">
                        {result.text}
                    </p>
                    <p className="mt-2 text-xs text-[var(--color-muted)]">
                        language: {result.language ?? "?"} · duration: {result.duration ?? "?"}s · speed:{" "}
                        {result.rtfx ?? "?"}x realtime {result.job_id ? `· job: ${result.job_id}` : ""}
                    </p>
                </div>
            )}

            <p className="mt-6 border-t border-[var(--color-line)] pt-3 text-xs text-[var(--color-muted)]">
                Powered by open-source OpenAI Whisper large-v3 (faster-whisper) on our own GPUs. MIT license.
            </p>
        </div>
    );
}

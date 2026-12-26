"use client";

import { useEffect, useRef, useState } from "react";

const SAMPLE_URL = "https://github.com/ggerganov/whisper.cpp/raw/master/samples/jfk.wav";
const STORAGE_KEY = "awaaz_api_key";
const INLINE_MAX_BYTES = 25 * 1024 * 1024; // inline base64 cap (fast path)
const MAX_FILE_BYTES = 95 * 1024 * 1024; // bigger files stream to R2, then async

type Result = {
    text?: string;
    translated_text?: string;
    language?: string;
    source?: string;
    target?: string;
    duration?: number | string;
    rtfx?: number | string;
    job_id?: string;
};

type Phase = "idle" | "working" | "polling" | "done" | "error";

export function TryPlayground() {
    const [tab, setTab] = useState<"audio" | "text">("audio");
    const [apiKey, setApiKey] = useState("");
    const [audioUrl, setAudioUrl] = useState("");
    const [longAudio, setLongAudio] = useState(false);
    const [audioToEnglish, setAudioToEnglish] = useState(false);
    const [audioFile, setAudioFile] = useState<File | null>(null);
    const [dragOver, setDragOver] = useState(false);
    const [sourceText, setSourceText] = useState("");
    const [direction, setDirection] = useState<"en-ur" | "ur-en">("en-ur");
    const [phase, setPhase] = useState<Phase>("idle");
    const [message, setMessage] = useState("");
    const [result, setResult] = useState<Result | null>(null);
    const [elapsed, setElapsed] = useState(0);
    const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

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

    function readFileAsB64(file: File): Promise<string> {
        return new Promise((resolve, reject) => {
            const fr = new FileReader();
            fr.onload = () => {
                const dataUrl = fr.result as string;
                const idx = dataUrl.indexOf(",");
                resolve(idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl);
            };
            fr.onerror = () => reject(fr.error ?? new Error("read failed"));
            fr.readAsDataURL(file);
        });
    }

    function pickFile(file: File | null) {
        if (!file) {
            setAudioFile(null);
            return;
        }
        if (file.size > MAX_FILE_BYTES) {
            fail(`File is ${(file.size / 1024 / 1024).toFixed(0)}MB. The upload cap is 95MB.`);
            return;
        }
        setAudioFile(file);
        setAudioUrl(""); // file and URL are mutually exclusive
        setLongAudio(false);
        setPhase("idle");
        setMessage("");
        setResult(null);
    }

    async function poll(jobId: string) {
        setPhase("polling");
        setMessage("GPU is working on your job…");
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
                const finished = data.status === "COMPLETED" && (data.text !== undefined || data.translated_text !== undefined);
                if (finished) {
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
        window.localStorage.setItem(STORAGE_KEY, key);

        setResult(null);
        setMessage("");
        setElapsed(0);

        let url: string;
        let payload: Record<string, unknown>;

        if (tab === "audio") {
            if (audioFile) {
                try {
                    setPhase("working");
                    if (audioFile.size <= INLINE_MAX_BYTES) {
                        const b64 = await readFileAsB64(audioFile);
                        url = "/api/transcribe";
                        payload = {
                            audio_base64: b64,
                            filename: audioFile.name,
                            mode: "sync",
                            ...(audioToEnglish ? { task: "translate" } : {}),
                        };
                        setMessage(audioToEnglish ? "Translating your file's speech to English…" : "Sending your file to the GPU…");
                    } else {
                        // big file: stream to storage first, then transcribe by URL + async
                        setMessage(`Uploading ${(audioFile.size / 1024 / 1024).toFixed(0)}MB to storage…`);
                        const up = await fetch("/api/upload", {
                            method: "POST",
                            headers: {
                                Authorization: `Bearer ${key}`,
                                "X-Filename": audioFile.name,
                                "Content-Type": audioFile.type || "application/octet-stream",
                            },
                            body: audioFile,
                        });
                        const upBody = (await up.json()) as { audio_url?: string; error?: string };
                        if (!up.ok || !upBody.audio_url) {
                            return fail(upBody.error ?? `Upload failed (${up.status}).`);
                        }
                        url = "/api/transcribe";
                        payload = {
                            audio_url: upBody.audio_url,
                            mode: "async",
                            ...(audioToEnglish ? { task: "translate" } : {}),
                        };
                        setMessage("File stored. Sending to the GPU (async — polls automatically)…");
                    }
                } catch (e) {
                    return fail(`Could not read file: ${(e as Error).message}`);
                }
            } else {
                if (!audioUrl.trim()) return fail("Paste a link to an audio file or upload one.");
                if (!/^https?:\/\//i.test(audioUrl.trim())) return fail("The link must start with http:// or https://");
                url = "/api/transcribe";
                payload = {
                    audio_url: audioUrl.trim(),
                    mode: longAudio ? "async" : "sync",
                    ...(audioToEnglish ? { task: "translate" } : {}),
                };
                setPhase("working");
                setMessage(audioToEnglish ? "Translating speech to English on the GPU…" : "Sending audio to the GPU…");
            }
        } else {
            if (!sourceText.trim()) return fail("Type the text you want to translate first.");
            if (sourceText.trim().length > 10000) return fail("Text is over the 10000 character limit.");
            const [source, target] = direction === "en-ur" ? ["en", "ur"] : ["ur", "en"];
            url = "/api/translate";
            payload = { text: sourceText.trim(), source, target };
            setPhase("working");
            setMessage("Translating on the GPU…");
        }

        try {
            const res = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
                body: JSON.stringify(payload),
            });
            const data = (await res.json()) as Result & { error?: string; status?: string };

            if (res.status === 401) return fail("Wrong API key. Check the key and try again.");
            if (res.status === 402) return fail(data.error ?? "Usage quota exceeded for this month.");
            if (data.error) return fail(data.error);

            if (data.job_id && data.text === undefined && data.translated_text === undefined) {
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
    const resultText = result?.translated_text ?? result?.text;

    return (
        <div className="mt-10 max-w-3xl rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-2)] p-6">
            {/* mode tabs */}
            <div className="flex gap-2">
                {(
                    [
                        ["audio", "Transcribe audio"],
                        ["text", "Translate text"],
                    ] as const
                ).map(([value, label]) => (
                    <button
                        key={value}
                        type="button"
                        onClick={() => { setTab(value); setPhase("idle"); setResult(null); setMessage(""); }}
                        disabled={busy}
                        className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                            tab === value
                                ? "bg-[var(--color-accent)] text-white"
                                : "border border-[var(--color-line)] text-[var(--color-ink-2)] hover:border-[var(--color-accent)]"
                        }`}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {/* Step 1 — key */}
            <label className="mt-6 block text-sm font-bold text-[var(--color-ink)]">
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
                Saved only in this browser — never sent anywhere except Awaaz. Check your usage at{" "}
                <a className="underline text-[var(--color-accent)]" href="/dashboard">/dashboard</a>.
            </p>

            {/* Step 2 — input */}
            {tab === "audio" ? (
                <>
                    {/* drop zone */}
                    <div
                        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                        onDragLeave={() => setDragOver(false)}
                        onDrop={(e) => {
                            e.preventDefault();
                            setDragOver(false);
                            pickFile(e.dataTransfer.files?.[0] ?? null);
                        }}
                        onClick={() => fileInputRef.current?.click()}
                        className={`mt-6 cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition ${
                            dragOver ? "border-[var(--color-accent)] bg-[var(--color-paper)]" : "border-[var(--color-line)]"
                        }`}
                    >
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="audio/*,video/*"
                            className="hidden"
                            onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                        />
                        {audioFile ? (
                            <div>
                                <p className="text-sm font-semibold text-[var(--color-ink)]">{audioFile.name}</p>
                                <p className="text-xs text-[var(--color-muted)]">
                                    {(audioFile.size / 1024 / 1024).toFixed(2)}MB ·{" "}
                                    {audioFile.size > INLINE_MAX_BYTES ? "big file — streams to storage, async" : "inline upload"} ·{" "}
                                    click to change
                                </p>
                            </div>
                        ) : (
                            <div>
                                <p className="text-sm font-semibold text-[var(--color-ink)]">Drop an audio file here, or click to choose</p>
                                <p className="text-xs text-[var(--color-muted)]">mp3, wav, m4a, mp4… up to 95MB (hour-long files OK)</p>
                            </div>
                        )}
                    </div>

                    <div className="mt-2 flex items-center gap-2 text-xs text-[var(--color-muted)]">
                        <span>or paste a link:</span>
                        <input
                            type="url"
                            value={audioUrl}
                            onChange={(e) => { setAudioUrl(e.target.value); if (e.target.value) setAudioFile(null); }}
                            placeholder="https://example.com/podcast.mp3"
                            disabled={busy}
                            className="flex-1 rounded-lg border border-[var(--color-line)] bg-white px-3 py-2 text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-accent)]"
                        />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-4 text-xs">
                        <button
                            type="button"
                            onClick={() => { setAudioUrl(SAMPLE_URL); setAudioFile(null); }}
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
                                disabled={busy || !!audioFile}
                            />
                            Long audio (podcast, over ~2 minutes — uses URL + async)
                        </label>
                        <label className="flex items-center gap-1.5 text-[var(--color-ink-2)]">
                            <input
                                type="checkbox"
                                checked={audioToEnglish}
                                onChange={(e) => setAudioToEnglish(e.target.checked)}
                                disabled={busy}
                            />
                            Translate the speech to English
                        </label>
                    </div>
                </>
            ) : (
                <>
                    <label className="mt-6 block text-sm font-bold text-[var(--color-ink)]">
                        2. Text to translate
                        <textarea
                            value={sourceText}
                            onChange={(e) => setSourceText(e.target.value)}
                            rows={4}
                            maxLength={10000}
                            disabled={busy}
                            placeholder={
                                direction === "en-ur"
                                    ? "Type English text, e.g. Where is the nearest hospital?"
                                    : "اردو متن یہاں لکھیں"
                            }
                            className="mt-2 w-full rounded-lg border border-[var(--color-line)] bg-white px-3 py-2 text-sm leading-relaxed text-[var(--color-ink)] outline-none focus:border-[var(--color-accent)]"
                        />
                    </label>
                    <div className="mt-2 flex items-center gap-3 text-xs text-[var(--color-ink-2)]">
                        <span className="font-bold text-[var(--color-ink)]">Direction:</span>
                        <select
                            value={direction}
                            onChange={(e) => setDirection(e.target.value as "en-ur" | "ur-en")}
                            disabled={busy}
                            className="rounded-lg border border-[var(--color-line)] bg-white px-2 py-1.5 text-sm text-[var(--color-ink)]"
                        >
                            <option value="en-ur">English → Urdu</option>
                            <option value="ur-en">Urdu → English</option>
                        </select>
                        <span>{sourceText.trim().length}/10000</span>
                    </div>
                </>
            )}

            {/* Step 3 — go */}
            <button
                type="button"
                onClick={submit}
                disabled={busy}
                className="btn btn-primary mt-6 self-start text-sm disabled:opacity-60"
            >
                {busy ? "Working…" : tab === "audio" ? "Transcribe" : "Translate"}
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

            {phase === "done" && resultText && (
                <div className="mt-6">
                    <p className="text-sm font-bold text-[var(--color-ink)]">Result</p>
                    <p
                        dir={result?.translated_text && direction === "en-ur" ? "rtl" : "ltr"}
                        className="mt-2 whitespace-pre-wrap rounded-lg border border-[var(--color-line)] bg-white p-4 text-sm leading-relaxed text-[var(--color-ink)]"
                    >
                        {resultText}
                    </p>
                    <p className="mt-2 text-xs text-[var(--color-muted)]">
                        {result?.translated_text
                            ? `${result.source} → ${result.target}`
                            : `language: ${result?.language ?? "?"} · duration: ${result?.duration ?? "?"}s · speed: ${result?.rtfx ?? "?"}x realtime`}{" "}
                        {result?.job_id ? `· job: ${result.job_id}` : ""}
                    </p>
                </div>
            )}

            <p className="mt-6 border-t border-[var(--color-line)] pt-3 text-xs text-[var(--color-muted)]">
                Powered by open-source OpenAI Whisper large-v3 (MIT) and OPUS-MT (Apache-2.0) on our own GPUs.
            </p>
        </div>
    );
}

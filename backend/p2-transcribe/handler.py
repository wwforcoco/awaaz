"""
Awaaz P2 — South Asian batch transcription (faster-whisper large-v3)
plus text translation (MADLAD-400-3B primary, OPUS-MT en<->ur fallback,
both via ctranslate2).

RunPod serverless handler. Contract:

  Transcribe / audio-translate:
    Job input:  {"input": {
                    "audio_url": "https://...",        # required: a reachable URL OR
                    "audio_base64": "...",            #   base64-encoded file bytes (cap 25MB)
                    "filename": "clip.mp3",           # optional hint for audio_base64
                    "language":  "ur",                 # optional ISO-639-1 hint
                    "model":     "large-v3",           # optional: tiny|base|small|medium|large-v3
                    "word_timestamps": false,          # optional
                    "task": "transcribe" | "translate" # optional; translate = audio -> English text
                }}
    Job output: {"text": "...", "language": "ur", "duration": 123.4, "rtfx": 15.2,
                 "segments": [{"start", "end", "text"}], "attribution": {...}, "device": {...}}

  Translate text:
    Job input:  {"input": {
                    "text": "...",                     # required for translation (<= 20k chars)
                    "source": "en", "target": "ur"     # any pair within MADLAD_LANGS
                }}
    Job output: {"translated_text": "...", "source", "target", "pair", "sentences",
                 "mt_engine": "madlad400-3b" | "opus-mt", "device": {...}, "attribution": {...}}

Model attribution travels inside every API response (license compliance lives
here, not in marketing pages).
"""

import base64
import json
import os
import re
import time
import urllib.request

# PyAV 15 removed av.open's metadata_errors kwarg; faster-whisper 1.1.1 still
# passes it. Shim it away so the handler runs on both PyAV 14 and 15+.
import av as _av

_orig_av_open = _av.open


def _av_open_compat(*args, **kwargs):
    kwargs.pop("metadata_errors", None)
    return _orig_av_open(*args, **kwargs)


_av.open = _av_open_compat

MODEL_SIZE = os.environ.get("AWAAZ_MODEL", "large-v3")
DEFAULT_DEVICE = os.environ.get("AWAAZ_DEVICE", "auto")  # auto | cpu
TEMP_PATH = "/tmp/awaaz-audio"
MT_DIR = os.environ.get("AWAAZ_MT_DIR", "/app/models")
MT_PAIRS = ("en-ur", "ur-en")  # OPUS-MT fallback pairs
MADLAD_DIR = os.path.join(MT_DIR, "madlad400-3b-mt")

# MADLAD-400 language codes accepted by this deployment (curated, 45 langs —
# the underlying model itself supports 400+). Both source AND target must be
# in this set for the madlad path; en<->ur additionally has an OPUS fallback.
MADLAD_LANGS = frozenset("""
    en ur hi pa bn ta te ml kn mr gu si ne fa ps ar he tr
    ru uk de fr es pt it nl pl sv da fi no el hu ro cs sk
    bg sr hr bs sl mk id ms th vi zh ja ko sw
""".split())

_model = None
_mt = {}  # pair -> {"translator", "sp_src", "sp_tgt", "device", "compute_type"}
_madlad = None  # {"translator", "sp"}
_device_info = {"device": None, "cuda_devices_detected": None}

_SENT_SPLIT = re.compile(r"(?<=[.!?؟۔])\s+")


def device_info():
    """Shared observability block: GPU presence and compute environment."""
    global _device_info
    if _device_info.get("device") is None:
        import ctranslate2

        n_gpu = ctranslate2.get_cuda_device_count()
        device = "cuda" if (DEFAULT_DEVICE != "cpu" and n_gpu > 0) else "cpu"
        _device_info = {
            "device": device,
            "compute_type": "float16" if device == "cuda" else "int8",
            "cuda_devices_detected": n_gpu,
            "ctranslate2_version": ctranslate2.__version__,
            "env_device": DEFAULT_DEVICE,
        }
    return _device_info


def get_model():
    """Load Whisper once per container; RunPod reuses warm containers between jobs.

    GPU first: if a CUDA device is visible we load on GPU and record it; if
    CUDA init fails (e.g. cuDNN 9 missing) we degrade to CPU instead of dying,
    and keep the failure reason in _device_info so every job output shows it.
    """
    global _model, _device_info
    if _model is not None:
        return _model

    from faster_whisper import WhisperModel

    info = device_info()
    if info["device"] == "cuda":
        try:
            _model = WhisperModel(MODEL_SIZE, device="cuda", compute_type="float16")
        except Exception as exc:
            info["gpu_error"] = f"{type(exc).__name__}: {exc}"
            info.update(device="cpu", compute_type="int8")
    if _model is None:
        _model = WhisperModel(MODEL_SIZE, device="cpu", compute_type="int8")
    return _model


def get_mt(pair: str):
    """Load one OPUS-MT ctranslate2 model (+ SentencePiece tokenizers) lazily.

    Translation jobs never load Whisper, and transcription jobs never load
    the MT models — cold workers only pay for the model the job needs.
    """
    if pair in _mt:
        return _mt[pair]
    if pair not in MT_PAIRS:
        raise ValueError(f"unsupported language pair '{pair}', supported: {', '.join(MT_PAIRS)}")

    import ctranslate2
    import sentencepiece as spm

    d = os.path.join(MT_DIR, pair)
    if not os.path.exists(os.path.join(d, "model.bin")):
        raise FileNotFoundError(f"translation model missing in image: {d}")

    info = device_info()
    device = info["device"]
    tr = ctranslate2.Translator(
        d, device=device, compute_type="float16" if device == "cuda" else "float32"
    )
    _mt[pair] = {
        "translator": tr,
        "sp_src": spm.SentencePieceProcessor(model_file=os.path.join(d, "source.spm")),
        "sp_tgt": spm.SentencePieceProcessor(model_file=os.path.join(d, "target.spm")),
    }
    return _mt[pair]


def normalize_lang(code: str) -> str:
    c = (code or "").strip().lower()
    return {
        "english": "en", "eng": "en",
        "urdu": "ur", "urd": "ur",
        "hindi": "hi", "punjabi": "pa", "bengali": "bn", "bangla": "bn",
        "tamil": "ta", "telugu": "te", "malayalam": "ml", "kannada": "kn",
        "marathi": "mr", "gujarati": "gu", "sinhala": "si", "nepali": "ne",
        "farsi": "fa", "persian": "fa", "pashto": "ps", "arabic": "ar",
        "spanish": "es", "french": "fr", "german": "de", "chinese": "zh",
        "japanese": "ja", "korean": "ko", "russian": "ru", "portuguese": "pt",
        "italian": "it", "turkish": "tr", "thai": "th", "vietnamese": "vi",
        "indonesian": "id", "malay": "ms", "dutch": "nl",
    }.get(c, c)


def get_madlad():
    """Load the MADLAD-400-3B ctranslate2 model lazily (text-translation jobs).

    Weights are baked int8 (~3.3 GB). On GPU we run int8_float16 (int8 storage,
    fp16 compute); on CPU plain int8. Missing weights raise FileNotFoundError
    so the caller can fall back to OPUS-MT instead of failing the job.
    """
    global _madlad
    if _madlad is not None:
        return _madlad
    if not os.path.exists(os.path.join(MADLAD_DIR, "model.bin")):
        raise FileNotFoundError("madlad translation model missing in image")

    import ctranslate2
    import sentencepiece as spm

    info = device_info()
    tr = ctranslate2.Translator(
        MADLAD_DIR,
        device=info["device"],
        compute_type="int8_float16" if info["device"] == "cuda" else "int8",
    )
    _madlad = {
        "translator": tr,
        "sp": spm.SentencePieceProcessor(model_file=os.path.join(MADLAD_DIR, "spiece.model")),
    }
    return _madlad


def split_sentences(text: str):
    """OPUS-MT pairs degrade on long multi-sentence input; translate per
    sentence and batch them (one translate_batch call, GPU batches are cheap)."""
    parts = [p.strip() for p in _SENT_SPLIT.split(text.replace("\r", "")) if p and p.strip()]
    return parts or [text.strip()]


def translate_madlad(text: str, source: str, target: str):
    """MADLAD-400 path: shared SPM vocab, language tag prepended to the source
    ("<2ur> Hello"). Same per-sentence batching as the OPUS path."""
    bundle = get_madlad()
    sp, tr = bundle["sp"], bundle["translator"]

    sentences = split_sentences(text)
    batch = [sp.encode(f"<2{target}> {s}", out_type=str) + ["</s>"] for s in sentences]
    t0 = time.perf_counter()
    results = tr.translate_batch(batch, max_decoding_length=1024, beam_size=4)
    elapsed = time.perf_counter() - t0

    translated = []
    for res in results:
        hyp = res.hypotheses[0] if res.hypotheses else []
        hyp = [t for t in hyp if t not in ("</s>", "<pad>", "<unk>")]
        translated.append(sp.decode(hyp))

    # Degenerate-output guard: sentinel loops mean a vocab/weights mismatch
    # (broken conversion) — raise so the caller falls back to OPUS for en<->ur
    # instead of returning garbage.
    if translated and sum(1 for s in translated if "<extra_id_" in s) > len(translated) / 2:
        raise RuntimeError("madlad produced degenerate sentinel output (vocab mismatch)")

    return {
        "translated_text": " ".join(translated).strip(),
        "source": source,
        "target": target,
        "pair": f"{source}-{target}",
        "sentences": len(sentences),
        "mt_seconds": round(elapsed, 3),
        "device": device_info(),
    }


def translate_opus(text: str, source: str, target: str):
    pair = f"{source}-{target}"
    bundle = get_mt(pair)
    sp_src, sp_tgt, tr = bundle["sp_src"], bundle["sp_tgt"], bundle["translator"]

    sentences = split_sentences(text)
    batch = [sp_src.encode(s, out_type=str) + ["</s>"] for s in sentences]
    t0 = time.perf_counter()
    results = tr.translate_batch(batch, max_decoding_length=1024, beam_size=4)
    elapsed = time.perf_counter() - t0

    translated = []
    for res in results:
        hyp = res.hypotheses[0] if res.hypotheses else []
        hyp = [t for t in hyp if t not in ("</s>", "<pad>", "<unk>")]
        translated.append(sp_tgt.decode(hyp))

    return {
        "translated_text": " ".join(translated).strip(),
        "source": source,
        "target": target,
        "pair": pair,
        "sentences": len(sentences),
        "mt_seconds": round(elapsed, 3),
        "device": device_info(),
        "attribution": {
            "model": f"Helsinki-NLP/opus-mt-{pair} (OPUS-MT)",
            "license": "Apache-2.0",
        },
    }


def translate_text(text: str, source: str, target: str):
    """Dispatch: MADLAD-400 primary (one model, 400+ languages), OPUS-MT
    fallback for en<->ur when the madlad weights are missing or fail."""
    pair = f"{source}-{target}"
    if source in MADLAD_LANGS and target in MADLAD_LANGS:
        try:
            out = translate_madlad(text, source, target)
            out["mt_engine"] = "madlad400-3b"
            out["attribution"] = {
                "model": "google/madlad400-3b-mt (MADLAD-400)",
                "license": "Apache-2.0",
            }
            return out
        except FileNotFoundError:
            pass  # old image without madlad weights -> OPUS fallback below
        except Exception as exc:
            if pair not in MT_PAIRS:
                return {"error": f"madlad translation failed: {type(exc).__name__}: {exc}"}
            # en<->ur can still be served by OPUS — degrade gracefully
            out = translate_opus(text, source, target)
            out["mt_engine"] = "opus-mt"
            out["fallback"] = f"madlad failed ({type(exc).__name__}: {exc}); served by OPUS-MT"
            return out
    return translate_opus(text, source, target)


MAX_INLINE_BYTES = 25 * 1024 * 1024  # 25 MiB cap for base64-uploaded audio


def download_audio(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "awaaz-worker/0.1"})
    with urllib.request.urlopen(req, timeout=120) as resp, open(TEMP_PATH, "wb") as f:
        max_bytes = 2 * 1024 * 1024 * 1024  # 2 GiB cap
        remaining = max_bytes
        while True:
            chunk = resp.read(1024 * 1024)
            if not chunk:
                break
            remaining -= len(chunk)
            if remaining < 0:
                raise ValueError("audio file exceeds 2 GiB limit")
            f.write(chunk)
    return TEMP_PATH


def decode_audio_b64(b64: str) -> str:
    """Decode a base64-encoded audio blob to the temp path (inline upload path).

    The worker caps base64 at ~35 MB; after decode that is ~25 MB raw — fits
    short clips comfortably. Long audio must still use audio_url + async.
    """
    try:
        raw = base64.b64decode(b64, validate=True)
    except Exception as exc:
        raise ValueError(f"audio_base64 is not valid base64: {exc}")
    if len(raw) > MAX_INLINE_BYTES:
        raise ValueError(f"decoded audio exceeds {MAX_INLINE_BYTES} byte inline cap; use audio_url")
    with open(TEMP_PATH, "wb") as f:
        f.write(raw)
    return TEMP_PATH


def run(job):
    data = (job or {}).get("input") or {}
    text = data.get("text")
    audio_url = data.get("audio_url")
    audio_b64 = data.get("audio_base64")

    # --- text translation path ---
    if isinstance(text, str) and text.strip():
        if audio_url or audio_b64:
            return {"error": "send either 'text' or 'audio_url'/'audio_base64', not both"}
        source, target = normalize_lang(data.get("source")), normalize_lang(data.get("target"))
        if not source or not target:
            return {"error": "translation needs 'source' and 'target' language codes (e.g. en, ur)"}
        if len(text) > 20000:
            return {"error": "text exceeds 20000 characters; split the job"}
        try:
            return translate_text(text.strip(), source, target)
        except FileNotFoundError as exc:
            return {"error": f"unsupported language pair '{source}-{target}' and translation model missing: {exc}"}
        except Exception as exc:  # never crash the worker
            return {"error": f"{type(exc).__name__}: {exc}"}

    # --- transcription / audio-translate path ---
    if audio_url or audio_b64:
        try:
            path = download_audio(audio_url) if audio_url else decode_audio_b64(audio_b64)

            model = get_model()
            t0 = time.perf_counter()
            word_ts = bool(data.get("word_timestamps", False))
            task = data.get("task", "transcribe")
            if task not in ("transcribe", "translate"):
                return {"error": "task must be 'transcribe' or 'translate'"}
            segments_iter, info = model.transcribe(
                path,
                language=data.get("language"),
                vad_filter=True,
                word_timestamps=word_ts,
                task=task,
            )
            segments = []
            for s in segments_iter:
                seg = {"start": round(s.start, 2), "end": round(s.end, 2), "text": s.text.strip()}
                if word_ts:
                    seg["words"] = [
                        {"start": round(w.start, 3), "end": round(w.end, 3), "word": w.word.strip()}
                        for w in (s.words or [])
                    ]
                segments.append(seg)
            elapsed = time.perf_counter() - t0
            rtfx = round(info.duration / elapsed, 1) if elapsed > 0 else None

            return {
                "text": " ".join(s["text"] for s in segments).strip(),
                "language": info.language,
                "language_probability": round(info.language_probability, 3),
                "duration": round(info.duration, 2),
                "rtfx": rtfx,
                "task": task,
                "device": device_info(),
                "segments": segments,
                "attribution": {
                    "model": f"OpenAI Whisper {MODEL_SIZE} via faster-whisper",
                    "license": "MIT",
                },
            }
        except Exception as exc:  # surface errors to the caller, never crash the worker
            return {"error": f"{type(exc).__name__}: {exc}"}

    return {"error": "input must contain 'audio_url' or 'audio_base64' (transcription) or 'text'+'source'+'target' (translation)"}


if __name__ == "__main__":
    # Local harness (no RunPod SDK):  python3 handler.py '{"audio_url": "..."}'
    import sys

    payload = json.loads(sys.argv[1]) if len(sys.argv) > 1 else {}
    print(json.dumps(run({"input": payload}), ensure_ascii=False, indent=2))

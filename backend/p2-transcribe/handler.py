"""
Awaaz P2 — South Asian premium batch transcription (faster-whisper large-v3).

RunPod serverless handler. Contract:

  Job input:  {"input": {
                  "audio_url": "https://...",        # required, any reachable URL
                  "language":  "ur",                 # optional ISO-639-1 hint
                  "model":     "large-v3",           # optional: tiny|base|small|medium|large-v3
                  "word_timestamps": false           # optional
              }}
  Job output: {"text": "...", "language": "ur", "duration": 123.4, "rtfx": 15.2,
               "segments": [{"start", "end", "text"}], "attribution": {...}}

Model attribution travels inside every API response (CC-BY-4.0 compliance lives
here, not in marketing pages).
"""

import json
import os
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

_model = None
_device_info = {"device": None, "cuda_devices_detected": None}


def get_model():
    """Load once per container; RunPod reuses warm containers between jobs.

    GPU first: if a CUDA device is visible we load on GPU and record it; if
    CUDA init fails (e.g. cuDNN 9 missing) we degrade to CPU instead of dying,
    and keep the failure reason in _device_info so every job output shows it.
    """
    global _model, _device_info
    if _model is not None:
        return _model

    import ctranslate2
    from faster_whisper import WhisperModel

    n_gpu = ctranslate2.get_cuda_device_count()
    _device_info = {
        "device": "cpu",
        "compute_type": "int8",
        "cuda_devices_detected": n_gpu,
        "ctranslate2_version": ctranslate2.__version__,
        "env_device": DEFAULT_DEVICE,
    }

    if DEFAULT_DEVICE != "cpu" and n_gpu > 0:
        try:
            _model = WhisperModel(MODEL_SIZE, device="cuda", compute_type="float16")
            _device_info.update(device="cuda", compute_type="float16")
        except Exception as exc:
            _device_info["gpu_error"] = f"{type(exc).__name__}: {exc}"

    if _model is None:
        _model = WhisperModel(MODEL_SIZE, device="cpu", compute_type="int8")
    return _model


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


def run(job):
    data = (job or {}).get("input") or {}
    audio_url = data.get("audio_url")
    if not audio_url:
        return {"error": "input.audio_url is required"}

    try:
        path = download_audio(audio_url)

        model = get_model()
        t0 = time.perf_counter()
        word_ts = bool(data.get("word_timestamps", False))
        segments_iter, info = model.transcribe(
            path,
            language=data.get("language"),
            vad_filter=True,
            word_timestamps=word_ts,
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
            "device": _device_info,
            "segments": segments,
            "attribution": {
                "model": f"OpenAI Whisper {MODEL_SIZE} via faster-whisper",
                "license": "MIT",
            },
        }
    except Exception as exc:  # surface errors to the caller, never crash the worker
        return {"error": f"{type(exc).__name__}: {exc}"}


if __name__ == "__main__":
    # Local harness (no RunPod SDK):  python3 handler.py '{"audio_url": "..."}'
    import sys

    payload = json.loads(sys.argv[1]) if len(sys.argv) > 1 else {}
    print(json.dumps(run({"input": payload}), ensure_ascii=False, indent=2))

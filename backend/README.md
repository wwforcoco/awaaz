# Awaaz Backend

GPU workers for the four product lines, deployed on RunPod Serverless.
The Cloudflare worker (`../`) stays the only public entry point: it authenticates
API keys, meters usage, and forwards jobs. These containers are the kitchen.

## Products

| Dir | Product | Model | License | GPU |
| --- | --- | --- | --- | --- |
| `p2-transcribe/` | Premium batch transcription (Urdu, Hindi, Punjabi, ...) | Whisper large-v3 via faster-whisper | MIT | RTX 4090 24GB |
| _planned_ | P1 English batch | NVIDIA Parakeet TDT 0.6B-v2 | CC-BY-4.0 | RTX 4090 24GB |
| _planned_ | P3 speech-to-English translation | MADLAD-400 7B | Apache 2.0 | RTX 4090 24GB |
| _planned_ | P4 real-time streaming | streaming ASR over WebSocket | — | flex/active worker |

## How an image gets built (no local Docker needed)

GitHub Actions (`.github/workflows/build-backend.yml`) builds and pushes to
GHCR on every push that touches `backend/**`:

    ghcr.io/wwforcoco/awaaz-p2-transcribe:latest

First run only: open the repo's Packages page and set the package visibility
to **public** so RunPod can pull it without registry credentials.

## Deploy the P2 endpoint (RunPod console, one-time)

1. Serverless → **New Endpoint**
2. Container image: `ghcr.io/wwforcoco/awaaz-p2-transcribe:latest`
3. GPU: RTX 4090 (24 GB) — Secure Cloud; workers 0 → 3 (scale to zero)
4. Container disk: 20 GB (model weights cache) · timeout 300s
5. Create → copy the **Endpoint ID** (keep it in the site's env, never commit it)

## Test a job (after the endpoint exists)

    curl -X POST "https://api.runpod.io/v2/<ENDPOINT_ID>/runsync" \
      -H "Authorization: Bearer $RUNPOD_API_KEY" -H "Content-Type: application/json" \
      -d '{"input": {"audio_url": "https://example.com/sample.wav", "language": "ur"}}'

Response carries `text`, `segments`, `rtfx`, and the model attribution block.

## Handler contract

Input `{ "input": { "audio_url", "language?", "model?", "word_timestamps?" } }`
Output `{ "text", "language", "duration", "rtfx", "segments", "attribution" }`
or `{ "error": "..." }`. The first job on a cold worker includes the model
download (~3 GB, one-time per disk cache); warm workers skip it.

## Local test (no GPU)

    cd backend/p2-transcribe
    AWAAZ_MODEL=tiny.en AWAAZ_DEVICE=cpu python3 handler.py '{"audio_url": "https://..."}'

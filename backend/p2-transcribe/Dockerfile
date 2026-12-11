# Awaaz P2 — Whisper large-v3 transcription + OPUS-MT en<->ur translation worker
# CUDA 12 + cuDNN9 base image (faster-whisper/CTranslate2 requirement)

# ---- Stage 1: convert OPUS-MT models to ctranslate2 (torch CPU, discarded) ----
# Python 3.12 so transformers 5.27 + torch 2.15 CPU wheels resolve (matches the
# locally validated converter environment; output is version-independent).
FROM python:3.12-slim AS mt-builder

RUN pip install --no-cache-dir filelock typing-extensions sympy mpmath networkx jinja2 markupsafe fsspec \
    && pip install --no-cache-dir --no-deps torch==2.15.0 --index-url https://download.pytorch.org/whl/cpu \
    && pip install --no-cache-dir \
      ctranslate2==4.9.2 transformers==5.27.0 sentencepiece==0.2.0 huggingface_hub==0.34.4

COPY mt-build-models.py .
RUN python3 mt-build-models.py /out

# ---- Stage 2: runtime (CUDA + cuDNN9, no torch) ----
FROM nvidia/cuda:12.4.1-cudnn-runtime-ubuntu22.04

RUN apt-get update && apt-get install -y --no-install-recommends \
      python3 python3-pip ffmpeg curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# cuDNN 9 ships via pip; make its libs discoverable for ctranslate2's dlopen,
# alongside the host-injected NVIDIA driver libs and the image's CUDA libs.
ENV LD_LIBRARY_PATH=/usr/local/lib/python3.10/dist-packages/nvidia/cudnn/lib:/usr/local/nvidia/lib64:/usr/local/cuda/lib64

WORKDIR /app
COPY requirements.txt .
RUN python3 -m pip install --no-cache-dir -r requirements.txt
COPY handler.py .

# Baked translation models (ctranslate2 + source/target SPM tokenizers)
COPY --from=mt-builder /out /app/models
ENV AWAAZ_MT_DIR=/app/models

# Bake Whisper large-v3 weights into the image. Cold workers then skip the
# ~3 GB Hugging Face download at job time (which used to exceed short per-job
# execution timeouts) and start transcribing within seconds of boot.
ENV HF_HOME=/app/hf-cache
RUN python3 -c "from huggingface_hub import snapshot_download; snapshot_download('Systran/faster-whisper-large-v3')"
ENV HF_HUB_OFFLINE=1

# Boot smoke test: fail the build if the import chain or the translation
# models are broken. Runs on CPU (fp32) inside the builder-free final image.
RUN python3 -c "import runpod, av, handler; out = handler.translate_text('Hello, how are you?', 'en', 'ur'); assert out['translated_text'], 'mt smoke failed'; print('mt smoke:', out['translated_text'][:60])"

# RunPod serverless entrypoint provided by the runpod package
CMD ["python3", "-u", "-c", "import runpod; import handler; runpod.serverless.start({'handler': handler.run})"]

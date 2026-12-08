# Awaaz P2 — Whisper large-v3 transcription worker
# CUDA 12 + cuDNN9 base image (faster-whisper/CTranslate2 requirement)
FROM nvidia/cuda:12.4.1-cudnn-runtime-ubuntu22.04

RUN apt-get update && apt-get install -y --no-install-recommends \
      python3 python3-pip ffmpeg curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN python3 -m pip install --no-cache-dir -r requirements.txt
COPY handler.py .

# Boot smoke test: fail the build if the import chain the CMD relies on is broken
RUN python3 -c "import runpod, av, handler"

# RunPod serverless entrypoint provided by the runpod package
CMD ["python3", "-u", "-c", "import runpod; import handler; runpod.serverless.start({'handler': handler.run})"]

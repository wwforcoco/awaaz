# Awaaz P2 — Whisper large-v3 transcription worker
# CUDA 12 + cuDNN9 base image (faster-whisper/CTranslate2 requirement)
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

# Bake Whisper large-v3 weights into the image. Cold workers then skip the
# ~3 GB Hugging Face download at job time (which used to exceed short per-job
# execution timeouts) and start transcribing within seconds of boot.
ENV HF_HOME=/app/hf-cache
RUN python3 -c "from huggingface_hub import snapshot_download; snapshot_download('Systran/faster-whisper-large-v3')"
ENV HF_HUB_OFFLINE=1

# Boot smoke test: fail the build if the import chain the CMD relies on is broken
RUN python3 -c "import runpod, av, handler"

# RunPod serverless entrypoint provided by the runpod package
CMD ["python3", "-u", "-c", "import runpod; import handler; runpod.serverless.start({'handler': handler.run})"]

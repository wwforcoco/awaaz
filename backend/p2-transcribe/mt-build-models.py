"""Docker build-stage script: prepare translation models for the runtime image.

1. OPUS-MT en<->ur pairs -> ctranslate2 float16 (small, fast fallback engines).
2. google/madlad400-3b-mt -> ctranslate2 int8 (primary engine, 400+ languages).

madlad is a T5-3B checkpoint: the fp32 original is ~12 GB and loading it whole
can exceed a 16 GB CI runner, so we re-load it in fp16 with low_cpu_mem_usage,
save an fp16 copy (~6 GB), then convert THAT to ct2 int8 (~3.3 GB on disk).

Runs in the builder stage only (torch CPU); the runtime image carries
ctranslate2 + sentencepiece but no torch.
"""
import json
import os
import shutil
import subprocess
import sys

OUT = sys.argv[1] if len(sys.argv) > 1 else "/out"
PAIRS = ["en-ur", "ur-en"]
MADLAD = "google/madlad400-3b-mt"
MADLAD_OUT = os.path.join(OUT, "madlad400-3b-mt")
FP16_STAGING = "/tmp/madlad-fp16"

os.makedirs(OUT, exist_ok=True)

# ---- 1. OPUS-MT pairs (fallback engines) ------------------------------------
for pair in PAIRS:
    outdir = os.path.join(OUT, pair)
    if not os.path.exists(os.path.join(outdir, "model.bin")):
        print(f"== converting Helsinki-NLP/opus-mt-{pair}")
        subprocess.run(
            ["ct2-transformers-converter", "--model", f"Helsinki-NLP/opus-mt-{pair}",
             "--output_dir", outdir, "--quantization", "float16"],
            check=True,
        )
    # The converter emits model.bin/config.json/shared_vocabulary.json but not
    # the tokenizer files; grab them from the repo (both pairs ship both SPMs).
    from huggingface_hub import hf_hub_download

    for fname in ["source.spm", "target.spm"]:
        if not os.path.exists(os.path.join(outdir, fname)):
            p = hf_hub_download(f"Helsinki-NLP/opus-mt-{pair}", fname)
            shutil.copy(p, os.path.join(outdir, fname))
    print(pair, "->", sorted(os.listdir(outdir)))

# ---- 2. MADLAD-400-3B (primary engine) --------------------------------------
if not os.path.exists(os.path.join(MADLAD_OUT, "model.bin")):
    print(f"== converting {MADLAD} to ctranslate2 int8 (via fp16 staging)")
    import torch
    from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

    if not os.path.exists(os.path.join(FP16_STAGING, "config.json")):
        model = AutoModelForSeq2SeqLM.from_pretrained(
            MADLAD, torch_dtype=torch.float16, low_cpu_mem_usage=True,
        )
        model.save_pretrained(FP16_STAGING)
        del model

    # The tokenizer MUST be staged next to the weights. Without tokenizer files
    # the ct2 converter synthesizes a garbage vocabulary and the decoder emits
    # <extra_id_NNN> sentinel loops (CI smoke failure 2026-12-26). use_fast=False
    # -> slow T5Tokenizer -> the converter derives its vocabulary from
    # spiece.model, which is also the file the runtime encodes/decodes with.
    if not os.path.exists(os.path.join(FP16_STAGING, "spiece.model")):
        AutoTokenizer.from_pretrained(MADLAD, use_fast=False).save_pretrained(FP16_STAGING)
    print("fp16 staging:", sorted(os.listdir(FP16_STAGING)))

    subprocess.run(
        ["ct2-transformers-converter", "--model", FP16_STAGING,
         "--output_dir", MADLAD_OUT, "--quantization", "int8"],
        check=True,
    )
    shutil.rmtree(FP16_STAGING, ignore_errors=True)

# madlad uses one shared SentencePiece vocab for encoder + decoder; the
# language tag ("<2ur>", "<2en>", ...) is baked into the vocab as user-defined
# symbols, so a plain spiece.model is all the runtime needs.
if not os.path.exists(os.path.join(MADLAD_OUT, "spiece.model")):
    from huggingface_hub import hf_hub_download

    p = hf_hub_download(MADLAD, "spiece.model")
    shutil.copy(p, os.path.join(MADLAD_OUT, "spiece.model"))

# Vocabulary sanity gate — a wrong vocab produced sentinel garbage that only
# surfaced 10 minutes later in the runtime-stage smoke; assert here instead.
with open(os.path.join(MADLAD_OUT, "shared_vocabulary.json")) as f:
    _voc = json.load(f)
_vocab_tokens = list(_voc)  # works for list (values) and dict (keys)
assert "<2ur>" in _vocab_tokens and "<2en>" in _vocab_tokens, \
    f"madlad vocab is wrong — language tags missing (size={len(_vocab_tokens)}, " \
    f"sample={_vocab_tokens[:8]})"
assert not _vocab_tokens[0].startswith("<extra_id_"), "madlad vocab looks like sentinel garbage"
print(f"madlad vocab ok: {len(_vocab_tokens)} entries, language tags present")
print("madlad400-3b-mt ->", sorted(os.listdir(MADLAD_OUT)))

print("model staging complete")

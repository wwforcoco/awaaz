"""Docker build-stage script: convert OPUS-MT en<->ur models to ctranslate2
and stage them (model + SentencePiece tokenizers) under the output dir.

Runs in the builder stage only (torch CPU); the runtime image carries
ctranslate2 + sentencepiece but no torch.
"""
import os
import shutil
import subprocess
import sys

OUT = sys.argv[1] if len(sys.argv) > 1 else "/out"
PAIRS = ["en-ur", "ur-en"]

os.makedirs(OUT, exist_ok=True)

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

print("model staging complete")

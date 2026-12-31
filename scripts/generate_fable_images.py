#!/usr/bin/env python3
"""Generate child-friendly woodland storybook illustrations locally on Intel Arc GPU
using OpenVINO GenAI (Text2ImagePipeline).

Outputs compressed WebP files (`fable_001.webp` ... `fable_399.webp`) into `generated_images/`.
Existing files are skipped automatically unless --overwrite is passed, so batch runs resume cleanly.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

DEFAULT_MODEL_ID = "OpenVINO/LCM_Dreamshaper_v7-fp16-ov"
DEFAULT_MODEL_DIR = Path("models/lcm-dreamshaper-v7-ov")

STYLE_PREAMBLE = (
    "classic children's storybook watercolor and ink illustration, "
    "warm cream paper, moss green forest, and golden amber sunlight palette, "
    "gentle friendly expressive animals, cozy Beatrix Potter inspired picture book art, "
    "soft natural lighting, rich woodland background, clean composition, no text"
)

NEGATIVE_PROMPT = (
    "text, words, letters, caption, title, watermark, signature, logo, frame, border, "
    "scary, dark, gore, blood, violence, horror, creepy, deformed, mutated, extra limbs, "
    "bad anatomy, blurry, low quality, photorealistic, modern clothing, 3d render"
)

CURATED_SCENES: dict[int, str] = {
    1: "two small green frogs sitting beside a stone wishing well in a sunlit dry meadow, one frog looking thoughtfully down into the deep cool water while the other pauses cautiously at the stone rim",
    120: "a friendly russet fox standing under a wooden garden arbor, looking up longingly at lush bunches of purple grapes hanging high out of reach in golden afternoon sunlight",
    136: "a cheerful green tortoise walking steadily along a winding dirt forest path ahead of a confident brown hare napping peacefully beneath a leafy oak tree, woodland hills in the background",
}


def build_prompt(fable: dict) -> str:
    num = int(fable.get("number", 0))
    title = str(fable.get("title", "")).strip()
    if num in CURATED_SCENES:
        scene = CURATED_SCENES[num]
    else:
        story = re.sub(r"\s+", " ", str(fable.get("story", ""))).strip()
        # Strip dialogue quotes slightly and take opening visual sentences
        snippet = re.sub(r'[“”"]', "", story)[:220].rsplit(" ", 1)[0].strip()
        scene = f"{title}: {snippet}"
    return f"{STYLE_PREAMBLE}, depicting {scene}"


def parse_id_list(ids_arg: str | None) -> set[int] | None:
    if not ids_arg:
        return None
    out: set[int] = set()
    for part in ids_arg.split(","):
        part = part.strip()
        if part.isdigit():
            out.add(int(part))
    return out or None


def ensure_model_dir(model_dir: Path, model_id: str) -> Path:
    if model_dir.exists() and any(model_dir.iterdir()):
        return model_dir
    try:
        from huggingface_hub import snapshot_download  # type: ignore
    except ImportError as exc:
        raise RuntimeError(
            "huggingface-hub is required to download the model. Install with:\n"
            "  pip install huggingface-hub"
        ) from exc

    print(f"Downloading OpenVINO model '{model_id}' -> {model_dir} …", flush=True)
    model_dir.mkdir(parents=True, exist_ok=True)
    snapshot_download(repo_id=model_id, local_dir=str(model_dir))
    return model_dir


def tensor_to_pil(image_tensor):
    import numpy as np  # type: ignore
    from PIL import Image  # type: ignore

    data = image_tensor.data
    arr = np.asarray(data)
    if arr.ndim == 4:
        arr = arr[0]
    if arr.dtype != np.uint8:
        arr = np.clip(arr, 0, 255).astype(np.uint8)
    return Image.fromarray(arr)


def generate_one(pipe, prompt: str, negative_prompt: str, width: int, height: int, steps: int, guidance: float, seed: int):
    # OpenVINO GenAI supports different optional kwargs across releases; fall back cleanly if needed.
    base_kwargs = {
        "width": width,
        "height": height,
        "num_inference_steps": steps,
        "num_images_per_prompt": 1,
    }
    try:
        import openvino_genai as ov_genai  # type: ignore
        gen_kwargs = {
            **base_kwargs,
            "negative_prompt": negative_prompt,
            "guidance_scale": guidance,
        }
        if hasattr(ov_genai, "TorchGenerator"):
            gen_kwargs["generator"] = ov_genai.TorchGenerator(seed)
        elif hasattr(ov_genai, "CppStdGenerator"):
            gen_kwargs["generator"] = ov_genai.CppStdGenerator(seed)
        return pipe.generate(prompt, **gen_kwargs)
    except TypeError:
        try:
            return pipe.generate(
                prompt,
                **base_kwargs,
                negative_prompt=negative_prompt,
                guidance_scale=guidance,
            )
        except TypeError:
            return pipe.generate(prompt, **base_kwargs)


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate Fable Grove storybook illustrations with OpenVINO GenAI.")
    parser.add_argument("--fables-dir", type=Path, default=Path("data/fables"), help="Folder containing index.json and fable shards")
    parser.add_argument("--out-dir", type=Path, default=Path("generated_images"), help="Output directory for WebP files")
    parser.add_argument("--model-dir", type=Path, default=DEFAULT_MODEL_DIR, help="Local directory containing OpenVINO IR model")
    parser.add_argument("--model-id", default=DEFAULT_MODEL_ID, help=f"Hugging Face model repo ID (default: {DEFAULT_MODEL_ID})")
    parser.add_argument("--device", default="GPU", help="OpenVINO device: GPU (Intel Arc), CPU, or AUTO (default: GPU)")
    parser.add_argument("--ids", default=None, help="Comma-separated fable numbers to generate, e.g. 1,120,136")
    parser.add_argument("--start", type=int, default=1, help="First fable number (default: 1)")
    parser.add_argument("--end", type=int, default=399, help="Last fable number inclusive (default: 399)")
    parser.add_argument("--limit", type=int, default=None, help="Optional max images to generate this run")
    parser.add_argument("--width", type=int, default=768, help="Image width (default: 768)")
    parser.add_argument("--height", type=int, default=512, help="Image height (default: 512)")
    parser.add_argument("--steps", type=int, default=8, help="Inference steps (LCM models look crisp at 6-8 steps)")
    parser.add_argument("--guidance", type=float, default=1.5, help="CFG guidance scale (LCM models use 1.0-2.0)")
    parser.add_argument("--quality", type=int, default=84, help="WebP quality 1-100 (default: 84)")
    parser.add_argument("--overwrite", action="store_true", help="Regenerate images even if file already exists")
    args = parser.parse_args()

    index_path = args.fables_dir / "index.json"
    if not index_path.exists():
        print(f"ERROR: Could not find {index_path}", file=sys.stderr)
        return 1

    entries = json.loads(index_path.read_text(encoding="utf-8"))
    selected_ids = parse_id_list(args.ids)

    targets: list[dict] = []
    args.out_dir.mkdir(parents=True, exist_ok=True)
    for entry in entries:
        num = int(entry["number"])
        if selected_ids is not None:
            if num not in selected_ids:
                continue
        elif not (args.start <= num <= args.end):
            continue
        out_path = args.out_dir / f"{entry['id']}.webp"
        if out_path.exists() and not args.overwrite:
            continue
        targets.append(entry)

    if args.limit is not None:
        targets = targets[: args.limit]

    if not targets:
        print("Nothing to generate — all matching WebP illustrations already exist.")
        return 0

    try:
        import openvino as ov  # type: ignore
        import openvino_genai as ov_genai  # type: ignore
    except ImportError:
        print(
            "ERROR: openvino / openvino-genai not installed.\n"
            "Create a Python 3.12 venv and install:\n"
            "  py -3.12 -m venv .venv-ov\n"
            "  .venv-ov\\Scripts\\pip.exe install openvino openvino-genai pillow huggingface-hub",
            file=sys.stderr,
        )
        return 1

    core = ov.Core()
    print(f"Available OpenVINO devices: {core.available_devices}", flush=True)

    model_dir = ensure_model_dir(args.model_dir, args.model_id)

    print(f"Loading Text2ImagePipeline from {model_dir} on device={args.device} …", flush=True)
    t_load = time.perf_counter()
    pipe = ov_genai.Text2ImagePipeline(str(model_dir), args.device)
    print(f"Pipeline ready in {time.perf_counter() - t_load:.1f}s", flush=True)

    timings: list[float] = []
    for idx, entry in enumerate(targets, start=1):
        shard_path = args.fables_dir / f"{entry['id']}.json"
        fable = json.loads(shard_path.read_text(encoding="utf-8")) if shard_path.exists() else entry
        prompt = build_prompt(fable)
        out_path = args.out_dir / f"{entry['id']}.webp"
        seed = 1000 + int(entry["number"]) * 37

        t0 = time.perf_counter()
        tensor = generate_one(
            pipe,
            prompt=prompt,
            negative_prompt=NEGATIVE_PROMPT,
            width=args.width,
            height=args.height,
            steps=args.steps,
            guidance=args.guidance,
            seed=seed,
        )
        img = tensor_to_pil(tensor)
        img.save(out_path, format="WEBP", quality=args.quality, method=6)
        elapsed = time.perf_counter() - t0
        timings.append(elapsed)
        kb = out_path.stat().st_size / 1024
        print(f"[{idx}/{len(targets)}] {out_path.name} ({kb:.1f} KB) in {elapsed:.1f}s — {entry['title']}", flush=True)

    if len(timings) >= 2:
        warmup = timings[0]
        steady = sum(timings[1:]) / len(timings[1:])
        eta_min = (steady * 399) / 60
        print(f"\nTiming summary: warmup={warmup:.1f}s, steady-state={steady:.1f}s/image, est. 399 fables ≈ {eta_min:.1f} min")
    else:
        print(f"\nGenerated {len(timings)} image(s) in {timings[0]:.1f}s")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())

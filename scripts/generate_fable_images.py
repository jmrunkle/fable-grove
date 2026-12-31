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

DEFAULT_MODEL_ID = "OpenVINO/Juggernaut-XL-v9-int8-ov"
DEFAULT_MODEL_DIR = Path("models/juggernaut-xl-v9-int8-ov")

STYLE_SUFFIX = (
    "Warm classic watercolor and ink children's storybook illustration, "
    "soft natural sunlight, textless artwork."
)

NEGATIVE_PROMPT = (
    "text, words, letters, caption, title, watermark, signature, logo, frame, border, "
    "human clothes, dress, hat, scary, dark, gore, blood, violence, horror, creepy, "
    "dead, corpse, skeleton, deformed, mutated, extra limbs, hybrid animal, bad anatomy, "
    "blurry, low quality, photorealistic, 3d render"
)

HARSH_WORD_PATTERN = re.compile(
    r"\b("
    r"kill(?:ed|ing|s)?|devour(?:ed|ing|s)?|eaten|eat(?:ing|s)?(?=\s+(?:him|her|them|it|the\s+(?:lamb|kid|mouse|mice|frog|bird|cock|hen|hare|sheep|goat|calf)))|"
    r"blood(?:y)?|dead|death|corpse|slaughter(?:ed|ing)?|strangl(?:e|ed|ing)|"
    r"torn\s+to\s+pieces|tear(?:ing)?\s+(?:him|her|them)\s+to\s+pieces|"
    r"hang(?:ed|ing)?|murder(?:ed|er|ing)?|drown(?:ed|ing)?|beat(?:en|ing)?|"
    r"wound(?:ed|s)?|carcass|butcher(?:ed|ing|s)?|shot|stab(?:bed|bing)?|"
    r"crucify|tortur(?:e|ed)|die(?:d|s)?|dying|skull|grave|bury|buried|"
    r"poison(?:ed|ous)?|venom|gun(?:shot)?|knife|knives|axe|bloodshed"
    r")\b",
    re.IGNORECASE,
)

CURATED_SCENES: dict[int, str] = {
    1: "Two green frogs sitting on the mossy stone rim of an old round wishing well in a dry sunny meadow, one frog peering down into the deep dark water inside the well.",
    2: "A gentle tan camel standing in a warm desert oasis looking up toward golden clouds in the sky, soft woodland-and-desert storybook scene.",
    3: "A majestic golden lion standing proudly beside a shy goat, a white sheep, and a brown calf in a sunlit forest clearing.",
    4: "A graceful stag with tall branching antlers bending down to admire his reflection in a clear blue forest pond, wildflowers along the mossy bank.",
    5: "A colorful farmyard rooster scratching in golden straw and discovering a sparkling blue gemstone on the sunlit barnyard ground.",
    6: "A gentle white lamb drinking peacefully at a clear shallow brook while a sly gray wolf stands further upstream watching from the mossy bank.",
    9: "A friendly brown dog crossing a low wooden footbridge over a calm clear stream, holding a bone in his mouth and gazing down at his reflection in the water.",
    12: "A tiny green frog puffing out its cheeks proudly on a grassy meadow beside a huge gentle brown ox grazing nearby.",
    14: "A cheerful group of woodland animals working together in harmony to gather apples and acorns into a woven basket under an oak tree.",
    115: "A young shepherd boy sitting on a sunny green hillside watching a flock of fluffy white sheep, with a distant gray wolf peeking from the forest edge.",
    117: "Two little brown mice sitting together on a mossy log in a peaceful sunny meadow sharing seeds and berries, cozy rural hillside.",
    120: "A single red fox standing on its hind legs under a wooden garden trellis, reaching upward toward bunches of ripe purple grapes hanging high out of reach on leafy green vines.",
    136: "A small green tortoise and a brown hare together on a sunlit dirt forest path, the tortoise walking steadily in the foreground on the right while the brown rabbit rests lazily under an oak tree on the left.",
    250: "A big brown bear and a clever red fox having a friendly conversation along a sunlit woodland trail lined with ferns and mossy stones.",
}


def build_prompt(fable: dict) -> str:
    num = int(fable.get("number", 0))
    title = str(fable.get("title", "")).strip()
    if num in CURATED_SCENES:
        scene = CURATED_SCENES[num]
    else:
        story = re.sub(r"\s+", " ", str(fable.get("story", ""))).strip()
        # Strip dialogue quotation marks and soften harsh classic-translation vocabulary
        clean_story = re.sub(r'[“”"]', "", story)
        if HARSH_WORD_PATTERN.search(clean_story):
            # Use a gentle, non-violent storybook composition based on the title
            scene = f"{title}, peaceful classic woodland fable scene showing the characters meeting in a sunlit meadow or forest clearing."
        else:
            snippet = clean_story[:145].rsplit(" ", 1)[0].rstrip(",;:")
            if not snippet.endswith((".", "!", "?")):
                snippet += "."
            scene = f"{title}. {snippet}"
    return f"{scene} {STYLE_SUFFIX}"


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


def generate_one(pipe, prompt: str, negative_prompt: str | None, width: int, height: int, steps: int, guidance: float, seed: int):
    # OpenVINO GenAI supports different optional kwargs across releases;
    # LCM models do not accept negative_prompt.
    kwargs = {
        "width": width,
        "height": height,
        "num_inference_steps": steps,
        "num_images_per_prompt": 1,
        "guidance_scale": guidance,
        "rng_seed": seed,
    }
    if negative_prompt:
        kwargs["negative_prompt"] = negative_prompt
    try:
        return pipe.generate(prompt, **kwargs)
    except RuntimeError as exc:
        if "negative_prompt" in str(exc).lower() or "negative prompt" in str(exc).lower():
            kwargs.pop("negative_prompt", None)
            return pipe.generate(prompt, **kwargs)
        raise
    except TypeError:
        kwargs.pop("negative_prompt", None)
        kwargs.pop("rng_seed", None)
        kwargs.pop("guidance_scale", None)
        return pipe.generate(prompt, **kwargs)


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
    parser.add_argument("--width", type=int, default=896, help="Image width, multiple of 64 (default: 896)")
    parser.add_argument("--height", type=int, default=576, help="Image height, multiple of 64 (default: 576)")
    parser.add_argument("--steps", type=int, default=20, help="Inference steps (default: 20 for SDXL; use 6-8 for LCM)")
    parser.add_argument("--guidance", type=float, default=6.5, help="CFG guidance scale (default: 6.5 for SDXL; use 1.0-2.0 for LCM)")
    parser.add_argument("--quality", type=int, default=84, help="WebP quality 1-100 (default: 84)")
    parser.add_argument("--seed-offset", type=int, default=0, help="Seed offset for re-rolling images deterministically (default: 0)")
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
        seed = 1000 + int(entry["number"]) * 37 + int(args.seed_offset) * 1009

        is_lcm = "lcm" in str(model_dir).lower() or "lcm" in str(args.model_id).lower()
        t0 = time.perf_counter()
        tensor = generate_one(
            pipe,
            prompt=prompt,
            negative_prompt=None if is_lcm else NEGATIVE_PROMPT,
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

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

NEGATIVE_PROMPT_WITH_HUMANS = (
    "text, words, letters, caption, title, watermark, signature, logo, frame, border, "
    "scary, dark, gore, blood, violence, horror, creepy, dead, corpse, skeleton, "
    "deformed, mutated, extra limbs, hybrid animal, bad anatomy, "
    "blurry, low quality, photorealistic, 3d render"
)

HUMAN_WORD_PATTERN = re.compile(
    r"\b("
    r"man|men|boy|farmer|gardener|carpenter|shepherd|shepherds|miser|hunter|"
    r"thief|thieves|aesop|fisherman|fishermen|angler|fowler|sportsman|master|"
    r"villagers|traveler|explorers|hero|hermit|wife|woman|lady|children|son|"
    r"bird-catcher|storyteller|cloaked"
    r")\b",
    re.IGNORECASE,
)


def select_negative_prompt(prompt: str) -> str:
    return NEGATIVE_PROMPT_WITH_HUMANS if HUMAN_WORD_PATTERN.search(prompt) else NEGATIVE_PROMPT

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
    3: "A golden lion with a smooth fluffy mane (no horns) lying beside a white woolly sheep and a small brown calf in a sunlit forest clearing.",
    4: "A graceful stag with tall branching antlers bending down to admire his reflection in a clear blue forest pond, wildflowers along the mossy bank.",
    5: "A colorful farmyard rooster scratching in golden straw and discovering a sparkling blue gemstone on the sunlit barnyard ground.",
    6: "A dark gray wolf standing on the left mossy bank looking toward a small white fluffy lamb drinking from a clear shallow stream on the right.",
    9: "A friendly brown dog crossing a low wooden footbridge over a calm clear stream, holding a bone in his mouth and gazing down at his reflection in the water.",
    12: "A tiny green frog puffing out its cheeks proudly on a grassy meadow beside a huge gentle brown ox grazing nearby.",
    14: "A weary hungry man in a modest cream linen tunic and sage-green waist sash sitting slumped on a wooden bench beside an oak table holding an untouched loaf of bread, steaming bowl of stew, and cup of water in a sunny courtyard, arms folded tightly across his chest, mouth firmly shut, legs tucked back weakly, gazing ruefully toward his empty belly.",
    15: "A flock of plump white pigeons perched on a wooden dovecote roof looking up at a brown hawk soaring overhead in a warm blue sky.",
    23: "A large golden lion resting under a shady tree on the left, looking down gently at a tiny gray mouse standing beside his paw on the right.",
    28: "A golden spotted leopard resting near a leafy tree on the left facing a solid bright orange red fox on the right in a sunny glade.",
    31: "Two brown rabbits pausing at the grassy edge of a pond while three bright green frogs leap into the clear water in the foreground.",
    34: "A gray wolf sitting quietly on the left while a tall white crane bird with a long beak stands beside him on the right in a sunlit meadow.",
    51: "A green tortoise looking curiously up at a large brown eagle perched on a mossy boulder right beside it on a sunny hillside.",
    53: "A bright red fox with a very short stubby bobtail looking down shyly beside a grassy bank, golden morning sunlight.",
    65: "A majestic golden lion with a solid tan mane facing an orange striped tiger in a sunlit forest clearing, calm woodland watercolor.",
    71: "A friendly blue dolphin swimming in sparkling turquoise ocean waves beside a large silver tuna fish, sunny coastal seascape.",
    75: "A sleek orange striped tiger standing on the left watching a small red fox standing on four legs on the right in a sunlit meadow.",
    76: "A bearded wise man in a modest ancient Greek tunic smiling gently as he sits on a garden bench tossing smooth pebbles with two children.",
    81: "A clever orange red fox standing on the left facing a curious brown monkey sitting on a stone on the right in a sunlit forest.",
    91: "A scruffy brown dog lying inside a wooden barn manger filled with golden hay, while a gentle brown ox stands outside looking in patiently.",
    94: "An ancient wooden horse-drawn farm wagon stuck in a muddy country lane beside a farmer in a tunic looking up at golden clouds, no cars.",
    101: "Two modestly dressed villagers in long medieval tunics walking along a sunny hillside road carrying simple cloth satchels, bright golden sky.",
    115: "A young shepherd boy sitting on a sunny green hillside watching a flock of fluffy white sheep, with a distant gray wolf peeking from the forest edge.",
    117: "Two little brown mice sitting together on a mossy log in a peaceful sunny meadow sharing seeds and berries, cozy rural hillside.",
    120: "A single red fox standing on its hind legs under a wooden garden trellis, reaching upward toward bunches of ripe purple grapes hanging high out of reach on leafy green vines.",
    135: "A patient gray donkey carrying woven saddle baskets crossing a shallow sunlit stone-lined river with a farmer in a tunic leading it.",
    136: "A small green tortoise and a brown hare together on a sunlit dirt forest path, the tortoise walking steadily in the foreground on the right while the brown rabbit rests lazily under an oak tree on the left.",
    153: "A sleek brown hunting hound dog chasing playfully after a small gray rabbit across a sunny grassy meadow.",
    157: "A colorful rooster perched high on a wooden tree branch looking down calmly at an orange red fox sitting beneath the tree.",
    166: "A sleek dark gray wolf standing on the left talking to a bright orange red fox sitting on the right in a sunny woodland clearing.",
    170: "A huge tall gray elephant towering peacefully on the left beside a much smaller golden lion standing on the right in a sunny savanna.",
    177: "A tiny brown sparrow bird perched on a grass stalk speaking gently to a fluffy brown hare sitting beside it in a meadow.",
    180: "A patient gray donkey carrying a shiny golden statue draped in a red cloth on its back along a cobblestone village path, modest ancient setting.",
    190: "A plump speckled brown hen standing safely inside a wooden farmyard coop talking cautiously to a red fox standing outside the fence.",
    197: "A patient gray donkey standing on the left facing a bright orange red fox sitting on the right in a sunlit country lane.",
    198: "A bright red fox looking upward from a grassy meadow toward a proud colorful rooster crowing from a mossy stone wall.",
    210: "A brown chimpanzee monkey, a gray donkey, and a tiny black mole on dirt hill, three separate different animals standing apart in a meadow.",
    212: "A huge roaring golden lion with big fluffy mane on the right side facing a tiny bright orange red fox on the left side, extreme size difference.",
    214: "A tall glossy brown horse standing on the left looking down at a plump pink pig with a curly tail lying in straw on the right along a sunny lane.",
    215: "A kind wise traveler in a long blue cloak walking along a sunny stone path carrying two woven cloth sacks, one hanging in front and one behind.",
    216: "A sturdy dark brown wild boar with white tusks standing on the left facing a patient gray long-eared donkey standing on the right on a forest trail.",
    217: "A patient gray donkey walking on the left beside a golden lion standing on the right along a sunlit grassy hillside.",
    219: "A friendly gray bottlenose dolphin swimming in sparkling blue ocean waves carrying a brown monkey sitting safely on its back near a sunny Greek coast.",
    221: "A fluffy orange tabby cat sitting on the left next to a sleek red fox sitting on the right on a sunny garden path.",
    222: "A tall white horse standing in a green pasture on the right while a gray wolf and an orange fox watch from bushes on the left.",
    224: "A small bright green frog sitting on a lily pad in a pond looking up at a red fox perched on the mossy bank.",
    225: "A modestly clothed bearded farmer in a wool tunic standing beside a smooth round stone at a sunlit country garden pool.",
    227: "A giant bright green grasshopper standing on a branch right next to a large brown owl in a sunny oak tree, two distinct creatures.",
    230: "A bearded traveler wearing a heavy warm wool cloak and boots gently blowing on his hands beside a small cozy campfire in snowy woods.",
    237: "A gray donkey with long ears wearing a loose golden lion fur cape over its back trotting proudly across a sunny meadow.",
    250: "A huge dark brown grizzly bear sitting on the left talking peacefully to a small bright orange red fox on the right on a mossy forest trail.",
    254: "A human elderly bearded man in blue robes walking with a human little boy holding a rope leading a gray donkey behind them on a village road.",
    259: "A friendly spotted hunting dog bounding cheerfully across a golden meadow behind a quick little brown rabbit.",
    261: "A large golden maned lion standing on the left facing a lean dark gray timber wolf with pointed ears on the right in a sunny forest clearing.",
    266: "A tiny reddish-brown ant on a leafy garden path on the left looking up at a smooth golden butterfly chrysalis cocoon hanging from a twig on the right.",
    267: "A close-up macro of a yellow striped honeybee facing a black shiny housefly with big red eyes on a wooden beehive ledge.",
    269: "A fluffy brown rabbit sitting beside a white sheep, a tall brown horse, and a spotted brown cow in a sunny green meadow.",
    273: "A human bearded man standing on the left leading a four-legged gray donkey wearing saddle baskets on the right, normal human face, distinct animal donkey.",
    280: "One plump gray-white farm goose standing in green grass in the foreground looking out at three graceful long-necked white swans swimming in a pond behind.",
    281: "A large gentle brown mastiff dog sitting beside a calm pond watching a white farm goose waddling peacefully along the grassy bank.",
    284: "A huge gentle brown horned ox resting in a sunny meadow with a clearly visible black winged housefly perched right on the tip of its horn.",
    294: "An old-fashioned farmer in a linen shirt holding a wooden flail and bundles of golden wheat sheaves beside a rustic stone barn, no machines.",
    299: "A fuzzy black garden spider sitting in a round lacy white web on the left next to a plump white silkworm caterpillar on a green leaf on the right.",
    300: "A sleek black bird perched on a rock overlooking a clear cutaway pond filled with five bright orange goldfish swimming below the surface.",
    303: "A bearded rustic bird-catcher holding a folded rope net standing near bushes on the left looking up at a colorful flock of woodland birds flying on the right.",
    304: "A giant brown mastiff dog standing calmly on the left while four tiny shaggy scruffy puppy dogs yip around him on the right in a village lane.",
    305: "A rustic country farmer wearing a hat and vest standing by a wooden fence on the left looking up at a glossy black raven perched on a branch on the right.",
    306: "A large golden lion on the left calmly looking at a patient gray donkey standing on the right on a sunlit mountain path.",
    310: "A spotted golden wild cat lynx sitting on grass on the left staring at a small plump black mole poking out of a dark brown dirt mound on the right.",
    311: "A human carpenter wearing a white shirt and brown apron sawing a log in a workshop, while a small brown pet monkey watches from a wooden stool.",
    313: "A sleek orange cat crouched behind a garden wall looking across at a flock of six plump gray-and-white pigeons pecking seeds on cobblestones.",
    315: "A majestic golden lion standing on a hill overlooking a group of animals below: a big brown bear, a red fox, a gray wolf, and a brown deer.",
    316: "A red fox on the left, a white fluffy bunny rabbit in the middle, and a long skinny brown ferret weasel on the right, three separate animals.",
    319: "A smiling farm wife in a long modest apron and bonnet walking along a sunny garden path carrying a basket, while a glossy black raven perches on a wooden fence post, no bicycles.",
    320: "A dark gray wolf standing near pine trees on the left looking down at a small white woolly lamb standing beside a shallow stream on the right.",
    324: "A wise large gray elephant standing on the left in a sunny clearing speaking to a diverse group of animals on the right: a lion, deer, red fox, and rabbit.",
    325: "Two bearded fishermen holding fishing nets on a sunlit pond bank on the right while three bright silvery fish swim visibly underwater in the foreground on the left.",
    326: "A split underwater pond view showing a green mother frog sitting on a lily pad above and three cute black baby tadpoles with tails swimming underwater below.",
    332: "Three birds on sunlit oak branches: a small dark gray jackdaw on the left, a large majestic brown eagle in the center, and a black-and-white long-tailed magpie on the right.",
    333: "A tall long-necked black-and-white ostrich standing on the left facing a large white pelican with a wide yellow pouched bill standing on the right by a sunlit marsh.",
    336: "A smiling human bearded farmer wearing a straw hat and blue overalls holding a watering can, standing beside a four-legged gray donkey carrying vegetable baskets.",
    341: "A big brown garden spider hanging in a giant spider web on the left window frame, beside a plump pale white caterpillar spinning silk on a leaf on the right.",
    342: "A hardworking young man in a neat linen shirt crafting wood at a sunlit bench on the left while a sleepy friend in a shirt naps on a mossy bank on the right.",
    344: "Inside a cozy wooden cabin three human bearded men sit eating at a table, while outside the open doorway a gray wolf peeks in.",
    348: "A sleek red fox sitting on the left facing a fluffy gray house cat sitting calmly on the right beneath a shady oak tree.",
    349: "A fluffy orange tabby cat sitting on a stone wall looking up at a big dark brown winged bat hanging upside down from a tree branch above.",
    351: "A big round-eyed barn owl perched on the left branch beside a tiny colorful singing brown bird perched on the right branch in a moonlit garden.",
    352: "A pair of round antique brass reading spectacles resting neatly on an open parchment storybook on a sunlit wooden table.",
    353: "An elderly bearded human miser seated at a wooden desk counting gold coins on the left while a black-and-white long-tailed magpie holds a shiny coin in its beak on the right.",
    356: "A human hunter in green coat holding a bow standing beside a large orange striped tiger and a small red fox in a sunny forest.",
    359: "A huge plump dark bronze turkey with a giant fanned tail feathers standing right beside two small colorful red-combed roosters in a sunny barnyard.",
    360: "Two human men in dark cloaks running startled outside an open wooden barn door while a huge grizzly bear stands inside the barn doorway.",
    364: "A plump blue-gray cuckoo bird perched on a blooming branch looking at a large fuzzy yellow-and-black bumblebee flying right in front of it.",
    365: "Two different dogs sitting face to face on a sunny lane: a tiny curly-eared white-and-brown spaniel on the left and a huge short-haired tan mastiff on the right.",
    366: "Two modestly clothed explorers in historical long coats shaking hands warmly beside a calm blue river lined with autumn trees.",
    367: "A strong bearded Greek hero wearing a modest brown draped tunic holding a wooden walking staff on a sunny hillside trail.",
    368: "A classical carved stone bust resting on a tall mossy garden pedestal with a tiny spiral-shelled garden snail creeping peacefully up its base.",
    373: "A kindly bearded ancient Greek storyteller in a cream tunic leaning over a wooden fence on the left smiling at four plump hens and a rooster in a yard on the right.",
    375: "A giant shiny silver salmon fish jumping high out of a blue river splash right in front of a human fisherman holding a fishing pole on the bank.",
    376: "A macro close-up of a round yellow striped honeybee sitting on a straw beehive facing a thin skinny brown mosquito gnat flying in front of it.",
    378: "Clear sunlit underwater stream showing three distinct fish swimming left to right: a large speckled trout, a smaller young trout, and a slender silver gudgeon beneath a floating fly.",
    380: "A mallard duck with a shiny green head floating in blue water facing a plump brown shorebird with a very long straight beak standing on the grassy bank.",
    381: "A big brown bear standing at the edge of a sunny farmyard watching three plump white and brown hens pecking corn near a wooden coop.",
    382: "A bumpy brown toad sitting beside a mossy stone on the left looking up at a delicate golden winged mayfly hovering over wildflowers on the right.",
    393: "A large wise brown barn owl sitting beside a tiny brown sparrow in a nest and a slender gray cuckoo bird perched on the same oak tree branch.",
    395: "An elderly bearded hermit in a long brown hooded robe sitting quietly beneath an oak tree beside a gentle brown bear in a sunlit forest.",
    396: "A countryside sportsman in a tweed jacket and cap walking along a sunlit heather path on the left accompanied by a floppy-eared brown-and-white spaniel dog on the right.",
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
        neg = None if is_lcm else select_negative_prompt(prompt)
        t0 = time.perf_counter()
        tensor = generate_one(
            pipe,
            prompt=prompt,
            negative_prompt=neg,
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

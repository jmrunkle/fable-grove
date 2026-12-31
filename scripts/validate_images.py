#!/usr/bin/env python3
"""Validate generated Fable Grove WebP illustrations and build labeled contact sheets
for quick visual QA.

Checks:
  - Expected file exists
  - Exact dimensions (default 896x576)
  - Minimum file size (default 15 KB)
  - Healthy pixel color standard deviation (default >= 18) to catch blank/flat images
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageStat

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")


def load_font(size: int = 16):
    for candidate in (
        "C:/Windows/Fonts/segoeui.ttf",
        "C:/Windows/Fonts/arial.ttf",
        "DejaVuSans.ttf",
    ):
        try:
            return ImageFont.truetype(candidate, size=size)
        except OSError:
            continue
    return ImageFont.load_default()


def build_contact_sheet(
    items: list[tuple[dict, Path]],
    out_path: Path,
    cols: int = 5,
    rows: int = 4,
    tile_w: int = 320,
    tile_h: int = 206,
    label_h: int = 28,
) -> None:
    pad = 8
    sheet_w = cols * tile_w + (cols + 1) * pad
    sheet_h = rows * (tile_h + label_h) + (rows + 1) * pad
    sheet = Image.new("RGB", (sheet_w, sheet_h), (245, 240, 230))
    draw = ImageDraw.Draw(sheet)
    font = load_font(14)

    for idx, (entry, img_path) in enumerate(items):
        r = idx // cols
        c = idx % cols
        x = pad + c * (tile_w + pad)
        y = pad + r * (tile_h + label_h + pad)

        with Image.open(img_path) as im:
            thumb = im.convert("RGB").resize((tile_w, tile_h), Image.Resampling.LANCZOS)
        sheet.paste(thumb, (x, y))

        # Clean label strip below tile
        draw.rectangle([x, y + tile_h, x + tile_w, y + tile_h + label_h], fill=(255, 253, 248))
        draw.rectangle([x, y, x + tile_w, y + tile_h + label_h], outline=(210, 200, 182), width=1)
        label = f"#{entry['number']:03d} {entry['title']}"
        if len(label) > 36:
            label = label[:35] + "…"
        draw.text((x + 6, y + tile_h + 6), label, fill=(36, 48, 38), font=font)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path, format="JPEG", quality=86)


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate generated fable illustrations and emit contact sheets.")
    parser.add_argument("--fables-dir", type=Path, default=Path("data/fables"))
    parser.add_argument("--images-dir", type=Path, default=Path("generated_images"))
    parser.add_argument("--sheets-dir", type=Path, default=Path("contact_sheets"))
    parser.add_argument("--start", type=int, default=1)
    parser.add_argument("--end", type=int, default=399)
    parser.add_argument("--expected-width", type=int, default=896)
    parser.add_argument("--expected-height", type=int, default=576)
    parser.add_argument("--min-kb", type=float, default=15.0)
    parser.add_argument("--min-stddev", type=float, default=18.0)
    parser.add_argument("--no-sheets", action="store_true")
    args = parser.parse_args()

    entries = json.loads((args.fables_dir / "index.json").read_text(encoding="utf-8"))
    selected = [e for e in entries if args.start <= int(e["number"]) <= args.end]

    missing: list[str] = []
    issues: list[str] = []
    valid_items: list[tuple[dict, Path]] = []
    total_bytes = 0

    for entry in selected:
        p = args.images_dir / f"{entry['id']}.webp"
        if not p.exists():
            missing.append(entry["id"])
            continue
        size = p.stat().st_size
        total_bytes += size
        kb = size / 1024
        try:
            with Image.open(p) as im:
                w, h = im.size
                stat = ImageStat.Stat(im.convert("RGB"))
                avg_std = sum(stat.stddev) / 3.0
        except Exception as exc:
            issues.append(f"{entry['id']}: unreadable ({exc})")
            continue

        row_issues: list[str] = []
        if (w, h) != (args.expected_width, args.expected_height):
            row_issues.append(f"dims={w}x{h}")
        if kb < args.min_kb:
            row_issues.append(f"size={kb:.1f}KB")
        if avg_std < args.min_stddev:
            row_issues.append(f"stddev={avg_std:.1f}")
        if row_issues:
            issues.append(f"{entry['id']} ({entry['title']}): {', '.join(row_issues)}")
        valid_items.append((entry, p))

    print(f"Range #{args.start:03d}-#{args.end:03d}: {len(valid_items)}/{len(selected)} present ({total_bytes / (1024 * 1024):.2f} MB)")
    if missing:
        print(f"Missing ({len(missing)}): {', '.join(missing[:20])}" + (" ..." if len(missing) > 20 else ""))
    if issues:
        print(f"Automated issues ({len(issues)}):")
        for msg in issues:
            print(f"  - {msg}")
    else:
        print("Automated checks: PASS (0 issues)")

    if not args.no_sheets and valid_items:
        # Build sheets aligned to 20-fable blocks (001-020, 021-040, ...)
        per_sheet = 20
        by_num = {int(e["number"]): (e, p) for e, p in valid_items}
        block_start = ((args.start - 1) // per_sheet) * per_sheet + 1
        sheets_written: list[Path] = []
        while block_start <= args.end:
            block_end = min(block_start + per_sheet - 1, args.end)
            chunk = [by_num[n] for n in range(block_start, block_end + 1) if n in by_num]
            if chunk:
                sheet_path = args.sheets_dir / f"sheet_{block_start:03d}_{block_end:03d}.jpg"
                build_contact_sheet(chunk, sheet_path)
                sheets_written.append(sheet_path)
            block_start += per_sheet
        print(f"Wrote {len(sheets_written)} contact sheet(s) -> {args.sheets_dir}")

    return 1 if (missing or issues) else 0


if __name__ == "__main__":
    raise SystemExit(main())

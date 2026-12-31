#!/usr/bin/env python3
"""Upload Fable Grove MP3 narrations or storybook illustrations to Cloudflare R2.

Audio mode (default):
  001 - The Two Frogs.mp3  ->  fables/fable_001.mp3

Images mode (--mode images):
  fable_001.webp (or 001 - *.webp / *.png / *.jpg)  ->  images/fable_001.webp

Supports --dry-run using only Python stdlib.
Real uploads require boto3 (`pip install boto3`) and environment variables:
  R2_ACCOUNT_ID
  R2_ACCESS_KEY_ID
  R2_SECRET_ACCESS_KEY
  R2_BUCKET_NAME
"""

from __future__ import annotations

import argparse
import concurrent.futures
import os
import re
import sys
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")


IMAGE_MIME_TYPES = {
    ".webp": "image/webp",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
}


def discover_files(source_dir: Path, prefix: str, mode: str) -> tuple[list[tuple[Path, str, int, str]], list[str]]:
    clean_prefix = prefix.strip("/")
    key_prefix = f"{clean_prefix}/" if clean_prefix else ""

    allowed_exts = {".mp3"} if mode == "audio" else set(IMAGE_MIME_TYPES.keys())
    mappings: list[tuple[Path, str, int, str]] = []
    seen_keys: dict[str, Path] = {}
    conflicts: list[str] = []

    files = sorted(
        (p for p in source_dir.iterdir() if p.is_file() and p.suffix.lower() in allowed_exts),
        key=lambda p: p.name.lower(),
    )

    for path in files:
        m = re.match(r"^(?:fable_)?(\d+)", path.stem, re.IGNORECASE)
        if not m:
            conflicts.append(f"Skipped (no leading fable number): {path.name}")
            continue
        number = int(m.group(1))
        ext = ".mp3" if mode == "audio" else path.suffix.lower()
        if ext == ".jpeg":
            ext = ".jpg"
        content_type = "audio/mpeg" if mode == "audio" else IMAGE_MIME_TYPES[path.suffix.lower()]
        object_key = f"{key_prefix}fable_{number:03d}{ext}"
        if object_key in seen_keys:
            conflicts.append(f"Conflict for {object_key}: {seen_keys[object_key].name} vs {path.name}")
            continue
        seen_keys[object_key] = path
        mappings.append((path, object_key, path.stat().st_size, content_type))

    mappings.sort(key=lambda item: item[1])
    return mappings, conflicts


def upload_one(client, bucket: str, path: Path, key: str, size: int, content_type: str) -> str:
    try:
        head = client.head_object(Bucket=bucket, Key=key)
        if head.get("ContentLength") == size:
            return f"SKIP  {key} (already uploaded, {size:,} bytes)"
    except Exception:
        pass

    client.upload_file(
        str(path),
        bucket,
        key,
        ExtraArgs={
            "ContentType": content_type,
            "CacheControl": "public, max-age=31536000, immutable",
        },
    )
    unit = f"{size / (1024 * 1024):.2f} MB" if size >= 200 * 1024 else f"{size / 1024:.1f} KB"
    return f"DONE  {key} ({unit}) <- {path.name}"


def main() -> int:
    parser = argparse.ArgumentParser(description="Upload Fable Grove audio or illustrations to Cloudflare R2.")
    parser.add_argument("--mode", choices=["audio", "images"], default="audio", help="Asset type to upload (default: audio)")
    parser.add_argument(
        "--source",
        type=Path,
        default=None,
        help="Folder containing local files (defaults to Downloads audio folder or generated_images)",
    )
    parser.add_argument("--prefix", default=None, help="R2 object key prefix (default: fables/ for audio, images/ for images)")
    parser.add_argument("--workers", type=int, default=6, help="Concurrent upload workers (default: 6)")
    parser.add_argument("--dry-run", action="store_true", help="Print key mappings without uploading")
    args = parser.parse_args()

    source = args.source or (
        Path(r"C:\Users\jmrun\Downloads\Expositions_Audio_Compressed")
        if args.mode == "audio"
        else Path("generated_images")
    )
    prefix = args.prefix if args.prefix is not None else ("fables/" if args.mode == "audio" else "images/")

    if not source.exists():
        print(f"ERROR: Source directory not found: {source}", file=sys.stderr)
        return 1

    mappings, conflicts = discover_files(source, prefix, args.mode)
    total_bytes = sum(size for _, _, size, _ in mappings)

    label = "MP3" if args.mode == "audio" else "image"
    print(f"Found {len(mappings)} {label} files ({total_bytes / (1024 * 1024):.2f} MB total)")
    if conflicts:
        print(f"Warnings/Conflicts ({len(conflicts)}):", file=sys.stderr)
        for c in conflicts:
            print(f"  - {c}", file=sys.stderr)

    if args.dry_run:
        preview_count = 10
        for path, key, size, ctype in mappings[:preview_count]:
            unit = f"{size / (1024 * 1024):.2f} MB" if size >= 200 * 1024 else f"{size / 1024:.1f} KB"
            print(f"  {path.name} -> {key} ({unit}, {ctype})")
        if len(mappings) > preview_count * 2:
            print(f"  ... ({len(mappings) - preview_count * 2} more files) ...")
        if len(mappings) > preview_count:
            for path, key, size, ctype in mappings[-preview_count:]:
                unit = f"{size / (1024 * 1024):.2f} MB" if size >= 200 * 1024 else f"{size / 1024:.1f} KB"
                print(f"  {path.name} -> {key} ({unit}, {ctype})")
        print(f"\nDry run complete: {len(mappings)} mapped, {len(conflicts)} conflicts.")
        return 1 if any(c.startswith("Conflict") for c in conflicts) else 0

    if any(c.startswith("Conflict") for c in conflicts):
        print("ERROR: Resolve filename conflicts before uploading.", file=sys.stderr)
        return 1

    try:
        import boto3  # type: ignore
    except ImportError:
        print("ERROR: boto3 is required for uploading. Install it with:\n  pip install boto3", file=sys.stderr)
        return 1

    required_env = ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET_NAME"]
    missing = [k for k in required_env if not os.environ.get(k)]
    if missing:
        print(f"ERROR: Missing environment variables: {', '.join(missing)}", file=sys.stderr)
        return 1

    endpoint_url = f"https://{os.environ['R2_ACCOUNT_ID']}.r2.cloudflarestorage.com"
    bucket = os.environ["R2_BUCKET_NAME"]

    client = boto3.client(
        "s3",
        endpoint_url=endpoint_url,
        aws_access_key_id=os.environ["R2_ACCESS_KEY_ID"],
        aws_secret_access_key=os.environ["R2_SECRET_ACCESS_KEY"],
        region_name="auto",
    )

    print(f"Uploading {args.mode} to R2 bucket '{bucket}' (prefix '{prefix}') with {args.workers} workers…")
    done = 0
    errors = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        future_map = {
            pool.submit(upload_one, client, bucket, path, key, size, ctype): key
            for path, key, size, ctype in mappings
        }
        for future in concurrent.futures.as_completed(future_map):
            key = future_map[future]
            try:
                msg = future.result()
                done += 1
                print(f"[{done}/{len(mappings)}] {msg}")
            except Exception as exc:
                errors += 1
                print(f"FAIL  {key}: {exc}", file=sys.stderr)

    print(f"\nFinished: {done} succeeded/skipped, {errors} failed.")
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())

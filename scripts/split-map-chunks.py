#!/usr/bin/env python3
"""Split generated maps.js and plans.js into per-region / per-route JSON chunks
for browser on-demand loading without modifying the canonical JS bundles.
"""

from __future__ import annotations

import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
GENERATED_DIR = ROOT / "src" / "data" / "generated"
MAPS_JS = GENERATED_DIR / "maps.js"
PLANS_JS = GENERATED_DIR / "plans.js"
MAPS_OUT = GENERATED_DIR / "maps"
PLANS_OUT = GENERATED_DIR / "plans"


def load_esm_json(path: pathlib.Path) -> dict:
    raw = path.read_text(encoding="utf-8")
    marker = "export default "
    idx = raw.find(marker)
    if idx == -1:
        raise ValueError(f"Could not find {marker!r} in {path}")
    payload = raw[idx + len(marker) :].strip()
    if payload.endswith(";"):
        payload = payload[:-1].strip()
    return json.loads(payload)


def write_chunks(data: dict, out_dir: pathlib.Path) -> list[tuple[str, int]]:
    out_dir.mkdir(parents=True, exist_ok=True)
    written_names: set[str] = set()
    sizes: list[tuple[str, int]] = []
    for key, value in data.items():
        if "/" in key or "\\" in key or ".." in key:
            raise ValueError(f"Unsafe chunk key: {key!r}")
        filename = f"{key}.json"
        written_names.add(filename)
        target = out_dir / filename
        encoded = json.dumps(value, ensure_ascii=False, separators=(",", ":"))
        target.write_text(encoded, encoding="utf-8")
        sizes.append((filename, target.stat().st_size))
    for existing in out_dir.glob("*.json"):
        if existing.name not in written_names:
            existing.unlink()
    return sizes


def main() -> int:
    maps = load_esm_json(MAPS_JS)
    plans = load_esm_json(PLANS_JS)

    map_sizes = write_chunks(maps, MAPS_OUT)
    plan_sizes = write_chunks(plans, PLANS_OUT)

    map_total = sum(size for _, size in map_sizes)
    plan_total = sum(size for _, size in plan_sizes)
    largest_map = max(map_sizes, key=lambda x: x[1])
    smallest_map = min(map_sizes, key=lambda x: x[1])
    largest_plan = max(plan_sizes, key=lambda x: x[1])

    print(
        f"Generated {len(map_sizes)} map chunks in {MAPS_OUT.relative_to(ROOT)} "
        f"(total {map_total / 1024 / 1024:.2f} MB; "
        f"min {smallest_map[0]} {smallest_map[1] / 1024:.1f} KB, "
        f"max {largest_map[0]} {largest_map[1] / 1024:.1f} KB)"
    )
    print(
        f"Generated {len(plan_sizes)} plan chunks in {PLANS_OUT.relative_to(ROOT)} "
        f"(total {plan_total / 1024 / 1024:.2f} MB; "
        f"max {largest_plan[0]} {largest_plan[1] / 1024:.1f} KB)"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())

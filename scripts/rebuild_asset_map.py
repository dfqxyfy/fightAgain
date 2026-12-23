#!/usr/bin/env python3
"""Rebuild js/data/assetMap.js from assets/remote/*/named and assets/local."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REMOTE = ROOT / "assets" / "remote"
LOCAL = ROOT / "assets" / "local"
OUT = ROOT / "js" / "data" / "assetMap.js"

# Preserve hand-tuned aliases that map to fighting UI etc.
EXTRA_ALIASES = {
    "fight_btn_green": "home/named/res_fighting_anniu_4.png",
    "fight_btn_yellow": "home/named/res_fighting_anniu_1.png",
    "fight_btn_blue": "home/named/res_fighting_anniu_2.png",
    "fight_btn_purple": "home/named/res_fighting_anniu_3.png",
    "fight_banner": "home/named/res_fighting_banner_yellow.png",
    "fight_guaji": "home/named/res_fighting_guaji_1.png",
    "fight_guang": "home/named/res_fighting_guang_0.png",
    "fight_bg_1": "home/named/res_fighting_bg_1.png",
    "fight_bg_2": "home/named/res_fighting_bg_2.png",
    "fight_bg_3": "home/named/res_fighting_bg_3.png",
    "fight_bg_6": "home/named/res_fighting_bg_6.png",
    "fight_jindu_1": "home/named/res_fighting_jindu_1.png",
    "fight_jindu_2": "home/named/res_fighting_jindu_2.png",
    "fight_xiang_1": "home/named/res_fighting_jindu_xiang_1.png",
    "fight_xiang_2": "home/named/res_fighting_jindu_xiang_2.png",
    "fight_jiantou": "home/named/res_fighting_jiantou.png",
    "guaji_box": "home/named/ani_guaJiBaoXiang_guaji_baoxiang.png",
    "zhanli_ani": "home/named/ani_zhanLi_zhanli.png",
    "Toolbar_1": "home/named/res_ui_hall_Toolbar_1.png",
    # 主界面底部小熊（本地新资源，透明底）
    "aura_resonance": "local/named/aura_resonance.png",
    "hall_bear": "local/named/hall_bear.png",
    "hall_bear_armor_0": "local/named/hall_bear_armor_0.png",
    "xiaoxiong": "local/named/hall_bear.png",
    "cartoon_dragon_head": "local/named/cartoon_dragon_head.png",
    "cartoon_longtou": "local/named/cartoon_dragon_head.png",
}


def add_key(amap: dict, key: str, rel: str):
    if not key:
        return
    # Prefer first write; later extras can override via EXTRA
    if key not in amap:
        amap[key] = rel


def main():
    amap: dict[str, str] = {}

    for bundle_dir in sorted(REMOTE.glob("*/named")):
        bundle = bundle_dir.parent.name
        for f in sorted(bundle_dir.iterdir()):
            if not f.is_file():
                continue
            rel = f"{bundle}/named/{f.name}"
            stem = f.stem
            # full path-like key from sanitized name
            path_key = stem.replace("_", "/", 1) if "_" in stem else stem
            # Better: convert res_fighting_kulou_1 -> try multiple keys
            add_key(amap, stem, rel)
            # leaf after last meaningful segment
            parts = stem.split("_")
            if parts:
                add_key(amap, parts[-1], rel)
                # last two: kulou_1
                if len(parts) >= 2:
                    add_key(amap, "_".join(parts[-2:]), rel)
            # reconstruct path: res_fighting_kulou_1 -> res/fighting/kulou_1 (heuristic)
            # Prefer known prefixes
            for prefix in (
                "res_",
                "ani_",
                "audio_",
                "module_",
                "prefabs_",
            ):
                if stem.startswith(prefix):
                    pathish = stem[len(prefix.rstrip("_")) :].replace("_", "/")
                    # fix: prefix includes underscore
                    break
            else:
                pathish = stem.replace("_", "/")
            # More accurate: res_fighting_x -> res/fighting/x by replacing first two underscores carefully
            # Use: everything after first segment keep underscores for leaf
            m = re.match(r"^(res|ani|audio|module|prefabs)_(.+)$", stem)
            if m:
                rest = m.group(2)
                # convert known folder separators: keep last token(s) as filename
                # e.g. fighting_kulou_1 -> fighting/kulou_1
                segs = rest.split("_")
                if len(segs) >= 2:
                    # join all but last as folders? Too aggressive.
                    # Use: find last component that looks like name_id
                    path_key2 = m.group(1) + "/" + rest.replace("_", "/")
                    add_key(amap, path_key2, rel)
                    # also without over-splitting leaf id: if last is digits, join prev_digit
                    if segs[-1].isdigit() and len(segs) >= 2:
                        leaf = segs[-2] + "_" + segs[-1]
                        folder = "/".join(segs[:-2])
                        if folder:
                            add_key(amap, f"{m.group(1)}/{folder}/{leaf}", rel)
                        add_key(amap, leaf, rel)

    # local native pngs (optional keys)
    for native_root in [LOCAL / "resources" / "native", LOCAL / "animation" / "native", LOCAL / "named"]:
        if not native_root.exists():
            continue
        for f in native_root.rglob("*"):
            if f.suffix.lower() not in (".png", ".jpg", ".jpeg", ".mp3", ".json"):
                continue
            rel = str(f.relative_to(ROOT / "assets")).replace("\\", "/")
            add_key(amap, f.stem, rel)

    # apply extras (override)
    for k, v in EXTRA_ALIASES.items():
        p = ROOT / "assets" / "remote" / v
        if p.exists() or (ROOT / "assets" / v).exists():
            amap[k] = v

    # Write JS module
    lines = ["// auto-generated by scripts/rebuild_asset_map.py — do not edit by hand", "module.exports = {"]
    for k in sorted(amap.keys(), key=lambda x: (x.lower(), x)):
        lines.append(f"  {json.dumps(k, ensure_ascii=False)}: {json.dumps(amap[k], ensure_ascii=False)},")
    lines.append("};")
    lines.append("")
    OUT.write_text("\n".join(lines), encoding="utf-8")
    print(f"wrote {OUT} keys={len(amap)}")


if __name__ == "__main__":
    main()

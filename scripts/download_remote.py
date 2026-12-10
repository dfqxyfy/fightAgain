#!/usr/bin/env python3
"""Download all native assets for main-game remote bundles into assets/remote/*/named/."""
from __future__ import annotations

import json
import ssl
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "remote"
CDN = "https://res.hanyougame.com/YpGame3.8.5_Min_Game/auto_upload_ksndg_wx"
BUNDLES = {
    "home": "19d7d",
    "common": "b3422",
    "game": "d6e30",
    "gameEffect": "3e86f",
    "audio": "fb1e6",
}

BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/="
Ae = [0] * 128
for i, c in enumerate(BASE64):
    Ae[ord(c)] = i
Lp = list("0123456789abcdef")
Np = ["", "", "", ""]
zp_t = Np + Np + ["-"] + Np + ["-"] + Np + ["-"] + Np + ["-"] + Np + Np + Np
Up = [i for i, t in enumerate(zp_t) if t != "-"]

CTX = ssl.create_default_context()
EXTS_IMAGE = [".png", ".jpg", ".jpeg", ".webp", ".pvr", ".astc"]
EXTS_AUDIO = [".mp3", ".ogg", ".wav", ".m4a"]


def decode_uuid(t: str) -> str:
    e = t.split("@")[0]
    if len(e) != 22:
        return t
    zp = zp_t[:]
    zp[0] = t[0]
    zp[1] = t[1]
    n = 2
    for i in range(2, 22, 2):
        r = Ae[ord(t[i])]
        s = Ae[ord(t[i + 1])]
        zp[Up[n]] = Lp[r >> 2]
        n += 1
        zp[Up[n]] = Lp[((r & 3) << 2) | (s >> 4)]
        n += 1
        zp[Up[n]] = Lp[s & 0xF]
        n += 1
    return "".join(zp)


def sanitize(path: str) -> str:
    return path.replace("/", "_").replace(" ", "_").replace("\\", "_")


def fetch_config(bundle: str, ver: str) -> dict:
    dest = OUT / bundle
    dest.mkdir(parents=True, exist_ok=True)
    cfg_path = dest / f"config.{ver}.json"
    if not cfg_path.exists() or cfg_path.stat().st_size < 100:
        url = f"{CDN}/remote/{bundle}/config.{ver}.json"
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, context=CTX, timeout=60) as r:
            cfg_path.write_bytes(r.read())
    return json.loads(cfg_path.read_text())


def native_hash_map(cfg: dict) -> dict[int, str]:
    nv = cfg.get("versions", {}).get("native", [])
    return {int(nv[i]): str(nv[i + 1]) for i in range(0, len(nv), 2)}


def try_download(url: str, dest: Path) -> bool:
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, context=CTX, timeout=40) as r:
            data = r.read()
        if len(data) < 16:
            return False
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)
        return True
    except Exception:
        return False


def download_one(bundle: str, idx: int, path: str, uuid: str, h: str, types: list) -> tuple[str, str]:
    """Returns (status, detail). status: ok|skip|fail"""
    named_dir = OUT / bundle / "named"
    base_name = sanitize(path)
    # already have any extension?
    existing = list(named_dir.glob(base_name + ".*")) if named_dir.exists() else []
    if existing:
        return "skip", existing[0].name

    exts = EXTS_AUDIO if bundle == "audio" else EXTS_IMAGE
    # Prefer hashed Cocos native URL
    for ext in exts:
        url = f"{CDN}/remote/{bundle}/native/{uuid[:2]}/{uuid}.{h}{ext}"
        dest = named_dir / f"{base_name}{ext}"
        if try_download(url, dest):
            return "ok", dest.name
    # fallback without hash
    for ext in exts:
        url = f"{CDN}/remote/{bundle}/native/{uuid[:2]}/{uuid}{ext}"
        dest = named_dir / f"{base_name}{ext}"
        if try_download(url, dest):
            return "ok", dest.name
    return "fail", path


def process_bundle(bundle: str, ver: str, workers: int = 16) -> dict:
    cfg = fetch_config(bundle, ver)
    uuids = cfg["uuids"]
    paths = cfg["paths"]
    types = cfg.get("types", [])
    hmap = native_hash_map(cfg)

    # Save helpers
    (OUT / bundle / "uuids.json").write_text(json.dumps(uuids, ensure_ascii=False))
    (OUT / bundle / "hash_by_idx.json").write_text(json.dumps({str(k): v for k, v in hmap.items()}, ensure_ascii=False))
    wanted = []
    jobs = []
    for k, v in paths.items():
        idx = int(k)
        if not isinstance(v, list) or not v:
            continue
        path = v[0]
        type_i = v[1] if len(v) > 1 else -1
        type_name = types[type_i] if 0 <= type_i < len(types) else ""
        # Only native-backed image/audio-ish assets
        if idx not in hmap:
            continue
        if bundle != "audio" and type_name not in (
            "cc.ImageAsset",
            "cc.Texture2D",
            "cc.SpriteFrame",
            "sp.SkeletonData",
        ):
            # still try ImageAsset siblings; SkeletonData sometimes has png
            if type_name not in ("cc.ImageAsset", "cc.Texture2D", "sp.SkeletonData"):
                continue
        wanted.append([idx, path])
        cu = uuids[idx] if idx < len(uuids) else None
        if not cu:
            continue
        uuid = decode_uuid(cu)
        jobs.append((idx, path, uuid, hmap[idx]))

    (OUT / bundle / "wanted.json").write_text(json.dumps(wanted, ensure_ascii=False))

    stats = {"ok": 0, "skip": 0, "fail": 0}
    fails = []
    with ThreadPoolExecutor(max_workers=workers) as ex:
        futs = {
            ex.submit(download_one, bundle, idx, path, uuid, h, types): (idx, path)
            for idx, path, uuid, h in jobs
        }
        done = 0
        total = len(futs)
        for fut in as_completed(futs):
            done += 1
            st, detail = fut.result()
            stats[st] = stats.get(st, 0) + 1
            if st == "fail":
                fails.append(detail)
            if done % 200 == 0 or done == total:
                print(f"[{bundle}] {done}/{total} ok={stats['ok']} skip={stats['skip']} fail={stats['fail']}", flush=True)
    report = {"bundle": bundle, "jobs": len(jobs), **stats, "fails": fails[:200], "fail_count": len(fails)}
    (OUT / bundle / "download_report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2))
    return report


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    all_reports = []
    for bundle, ver in BUNDLES.items():
        print(f"=== {bundle} ({ver}) ===", flush=True)
        all_reports.append(process_bundle(bundle, ver))
    summary = {"elapsed_sec": round(time.time() - t0, 1), "reports": all_reports}
    (OUT / "download_summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2))
    print("DONE", json.dumps({r["bundle"]: {k: r[k] for k in ("ok", "skip", "fail", "jobs")} for r in all_reports}))


if __name__ == "__main__":
    main()

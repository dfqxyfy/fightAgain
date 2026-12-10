#!/usr/bin/env python3
"""Compose dragon head/body idle poses from Spine 3.8 setup data."""
import json
import math
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
PACK = ROOT / "assets/remote/game/import_packs/035f51838.95780.json"
OUT = ROOT / "assets/local/composed"
NAMED = ROOT / "assets/remote/game/named"


def find_skel(o):
    if isinstance(o, dict) and "bones" in o and "slots" in o:
        return o
    if isinstance(o, list):
        for v in o:
            r = find_skel(v)
            if r:
                return r
    if isinstance(o, dict):
        for v in o.values():
            r = find_skel(v)
            if r:
                return r
    return None


def find_atlas(o):
    if isinstance(o, str) and ".png" in o and "size:" in o:
        return o
    if isinstance(o, list):
        for v in o:
            r = find_atlas(v)
            if r:
                return r
    if isinstance(o, dict):
        for v in o.values():
            r = find_atlas(v)
            if r:
                return r
    return None


def parse_atlas(text):
    lines = [ln.rstrip() for ln in text.replace("\r\n", "\n").split("\n")]
    regions = {}
    i = 0
    while i < len(lines) and not lines[i].strip():
        i += 1
    # page header
    if i < len(lines):
        i += 1
    while i < len(lines) and lines[i].startswith(("size:", "format:", "filter:", "repeat:", "pma:")):
        i += 1
    while i < len(lines):
        name = lines[i].strip()
        if not name:
            i += 1
            continue
        i += 1
        props = {}
        while i < len(lines) and lines[i].startswith(" "):
            raw = lines[i].strip()
            if ":" in raw:
                k, v = raw.split(":", 1)
                props[k.strip()] = v.strip()
            i += 1
        if "xy" not in props:
            continue
        x, y = [int(p.strip()) for p in props["xy"].split(",")]
        w, h = [int(p.strip()) for p in props["size"].split(",")]
        rotate = props.get("rotate", "false") == "true"
        orig = props.get("orig", f"{w}, {h}")
        ow, oh = [int(p.strip()) for p in orig.split(",")]
        off = props.get("offset", "0, 0")
        ox, oy = [int(float(p.strip())) for p in off.split(",")]
        regions[name] = {
            "x": x,
            "y": y,
            "w": w,
            "h": h,
            "rotate": rotate,
            "ow": ow,
            "oh": oh,
            "ox": ox,
            "oy": oy,
        }
    return regions


def region_image(page, reg):
    x, y, w, h = reg["x"], reg["y"], reg["w"], reg["h"]
    if reg["rotate"]:
        crop = page.crop((x, y, x + h, y + w)).transpose(Image.ROTATE_270)
    else:
        crop = page.crop((x, y, x + w, y + h))
    if crop.size != (w, h):
        crop = crop.resize((w, h), Image.BICUBIC)
    canvas = Image.new("RGBA", (reg["ow"], reg["oh"]), (0, 0, 0, 0))
    # Spine offset is from bottom-left of the original rectangle.
    canvas.paste(crop, (reg["ox"], reg["oh"] - reg["oy"] - h), crop)
    return canvas


def bone_worlds(bones):
    by_name = {}
    worlds = []
    index = {}
    for i, b in enumerate(bones):
        index[b["name"]] = i
        rot = math.radians(b.get("rotation", 0) or 0)
        sx = b.get("scaleX", 1)
        sy = b.get("scaleY", 1)
        if sx is None:
            sx = 1
        if sy is None:
            sy = 1
        la = math.cos(rot) * sx
        lb = math.sin(rot) * sx
        lc = -math.sin(rot) * sy
        ld = math.cos(rot) * sy
        # shear is uncommon in these rigs; apply if present
        shx = math.radians(b.get("shearX", 0) or 0)
        shy = math.radians(b.get("shearY", 0) or 0)
        if shx or shy:
            la2 = math.cos(rot + shx) * sx
            lb2 = math.sin(rot + shx) * sx
            lc2 = -math.sin(rot - shy) * sy
            ld2 = math.cos(rot - shy) * sy
            la, lb, lc, ld = la2, lb2, lc2, ld2
        lx = b.get("x", 0) or 0
        ly = b.get("y", 0) or 0
        parent = b.get("parent")
        if parent and parent in by_name:
            p = by_name[parent]
            wa = p[0] * la + p[2] * lb
            wb = p[1] * la + p[3] * lb
            wc = p[0] * lc + p[2] * ld
            wd = p[1] * lc + p[3] * ld
            wx = p[0] * lx + p[2] * ly + p[4]
            wy = p[1] * lx + p[3] * ly + p[5]
        else:
            wa, wb, wc, wd, wx, wy = la, lb, lc, ld, lx, ly
        world = (wa, wb, wc, wd, wx, wy)
        by_name[b["name"]] = world
        worlds.append(world)
    return worlds, index


def apply(world, x, y):
    a, b, c, d, tx, ty = world
    return a * x + c * y + tx, b * x + d * y + ty


def paste_triangle(dst, src, dst_pts, src_pts):
    """Affine-map a source triangle onto the destination image."""
    (x1, y1), (x2, y2), (x3, y3) = dst_pts
    minx = max(0, int(math.floor(min(x1, x2, x3))))
    miny = max(0, int(math.floor(min(y1, y2, y3))))
    maxx = min(dst.size[0] - 1, int(math.ceil(max(x1, x2, x3))))
    maxy = min(dst.size[1] - 1, int(math.ceil(max(y1, y2, y3))))
    if maxx < minx or maxy < miny:
        return
    denom = (y2 - y3) * (x1 - x3) + (x3 - x2) * (y1 - y3)
    if abs(denom) < 1e-6:
        return
    sp = src.load()
    dp = dst.load()
    sw, sh = src.size
    (u1, v1), (u2, v2), (u3, v3) = src_pts
    for y in range(miny, maxy + 1):
        for x in range(minx, maxx + 1):
            w1 = ((y2 - y3) * (x - x3) + (x3 - x2) * (y - y3)) / denom
            w2 = ((y3 - y1) * (x - x3) + (x1 - x3) * (y - y3)) / denom
            w3 = 1 - w1 - w2
            if w1 < -0.01 or w2 < -0.01 or w3 < -0.01:
                continue
            sx = w1 * u1 + w2 * u2 + w3 * u3
            sy = w1 * v1 + w2 * v2 + w3 * v3
            ix = int(round(sx))
            iy = int(round(sy))
            if ix < 0 or iy < 0 or ix >= sw or iy >= sh:
                continue
            pix = sp[ix, iy]
            if pix[3] < 8:
                continue
            dp[x, y] = pix


def draw_region(dst, tex, corners, origin):
    # corners: bl, br, ul, ur in world space (spine y-up). Convert to image y-down later.
    bl, br, ul, ur = corners
    ox, oy, scale, pad = origin

    def to_img(p):
        return ((p[0] - ox) * scale + pad, (oy - p[1]) * scale + pad)

    tw, th = tex.size
    paste_triangle(
        dst,
        tex,
        [to_img(ul), to_img(ur), to_img(bl)],
        [(0, 0), (tw - 1, 0), (0, th - 1)],
    )
    paste_triangle(
        dst,
        tex,
        [to_img(ur), to_img(br), to_img(bl)],
        [(tw - 1, 0), (tw - 1, th - 1), (0, th - 1)],
    )


def region_corners(world, att, tex):
    w = att.get("width", tex.size[0]) or tex.size[0]
    h = att.get("height", tex.size[1]) or tex.size[1]
    sx = att.get("scaleX", 1) or 1
    sy = att.get("scaleY", 1) or 1
    rot = math.radians(att.get("rotation", 0) or 0)
    ax = att.get("x", 0) or 0
    ay = att.get("y", 0) or 0
    hw = w * sx / 2
    hh = h * sy / 2
    local = [(-hw, -hh), (hw, -hh), (-hw, hh), (hw, hh)]
    cosr, sinr = math.cos(rot), math.sin(rot)
    pts = []
    for lx, ly in local:
        rx = lx * cosr - ly * sinr + ax
        ry = lx * sinr + ly * cosr + ay
        pts.append(apply(world, rx, ry))
    return pts  # bl, br, tl, tr in attachment local before rotation... after rotation order preserved


def mesh_points(att, slot_bone, worlds, bones_index):
    verts = att.get("vertices") or []
    uvs = att.get("uvs") or []
    weighted = len(verts) != len(uvs)
    pts = []
    if not weighted:
        world = worlds[slot_bone]
        for i in range(0, len(verts), 2):
            pts.append(apply(world, verts[i], verts[i + 1]))
        return pts
    i = 0
    while i < len(verts):
        count = int(verts[i])
        i += 1
        wx = wy = 0.0
        for _ in range(count):
            bi = int(verts[i])
            bx = verts[i + 1]
            by = verts[i + 2]
            weight = verts[i + 3]
            i += 4
            px, py = apply(worlds[bi], bx, by)
            wx += px * weight
            wy += py * weight
        pts.append((wx, wy))
    return pts


def collect_bounds(points):
    xs = [p[0] for p in points]
    ys = [p[1] for p in points]
    return min(xs), min(ys), max(xs), max(ys)


def render_skeleton(sk, atlas_text, page, scale=2.0, pad=8):
    regions = parse_atlas(atlas_text)
    worlds, index = bone_worlds(sk["bones"])
    skins = sk.get("skins") or []
    if isinstance(skins, dict):
        attachments = skins.get("default") or next(iter(skins.values()))
        if isinstance(attachments, dict) and "attachments" in attachments:
            attachments = attachments["attachments"]
    else:
        attachments = skins[0].get("attachments") or {}

    draws = []
    all_pts = []
    for slot in sk["slots"]:
        att_name = slot.get("attachment")
        if not att_name:
            continue
        slot_atts = attachments.get(slot["name"]) or {}
        att = slot_atts.get(att_name)
        if not att:
            continue
        path = att.get("path") or att_name
        reg = regions.get(path) or regions.get(att_name)
        if not reg:
            # attachment names sometimes omit parent folder differences
            continue
        tex = region_image(page, reg)
        bone_i = index.get(slot["bone"], 0)
        kind = att.get("type", "region")
        if kind == "mesh":
            pts = mesh_points(att, bone_i, worlds, index)
            draws.append(("mesh", tex, pts, att))
            all_pts.extend(pts)
        elif kind == "region" or kind is None:
            corners = region_corners(worlds[bone_i], att, tex)
            draws.append(("region", tex, corners, att))
            all_pts.extend(corners)
    if not all_pts:
        return None
    minx, miny, maxx, maxy = collect_bounds(all_pts)
    width = max(2, int(math.ceil((maxx - minx) * scale)) + pad * 2)
    height = max(2, int(math.ceil((maxy - miny) * scale)) + pad * 2)
    canvas = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    origin = (minx, maxy, scale, pad)
    ox, oy, sc, pd = origin

    def to_img(p):
        return ((p[0] - ox) * sc + pd, (oy - p[1]) * sc + pd)

    for kind, tex, pts, att in draws:
        if kind == "region":
            draw_region(canvas, tex, pts, origin)
        else:
            uvs = att.get("uvs") or []
            tris = att.get("triangles") or []
            tw, th = tex.size
            for t in range(0, len(tris), 3):
                ids = tris[t : t + 3]
                if max(ids) >= len(pts):
                    continue
                dst_pts = [to_img(pts[i]) for i in ids]
                src_pts = []
                for i in ids:
                    u = uvs[i * 2]
                    v = uvs[i * 2 + 1]
                    src_pts.append((u * (tw - 1), v * (th - 1)))
                paste_triangle(canvas, tex, dst_pts, src_pts)
    return canvas


def texture_for(atlas_name):
    stem = atlas_name.replace(".png", "")
    if stem.startswith("bd_"):
        p = NAMED / f"ani_head_{stem}.png"
        if p.exists():
            return p
    if stem.startswith("st_"):
        p = NAMED / f"ani_body_{stem}.png"
        if p.exists():
            return p
    return None


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    data = json.loads(PACK.read_text())
    pack = data[5]
    made = 0
    failed = []
    for item in pack:
        atlas = find_atlas(item)
        sk = find_skel(item)
        if not atlas or not sk:
            continue
        first = ""
        for line in atlas.replace("\r\n", "\n").split("\n"):
            if line.strip().endswith(".png"):
                first = line.strip()
                break
        tex_path = texture_for(first)
        if not tex_path:
            continue
        stem = first.replace(".png", "")
        try:
            page = Image.open(tex_path).convert("RGBA")
            img = render_skeleton(sk, atlas, page)
            if img is None:
                failed.append(stem)
                continue
            kind = "head" if stem.startswith("bd_") else "body"
            num = stem.split("_", 1)[1]
            img.save(OUT / f"{kind}_{num}.png")
            made += 1
        except Exception as exc:
            failed.append(f"{stem}:{exc}")
    print("made", made, "failed", len(failed))
    for f in failed[:20]:
        print("fail", f)


if __name__ == "__main__":
    main()

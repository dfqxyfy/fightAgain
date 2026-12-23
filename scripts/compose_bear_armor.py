#!/usr/bin/env python3
"""Compose progressive armor portraits for the character-page bear."""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "assets" / "local" / "named" / "hall_bear.png"
OUT = ROOT / "assets" / "local" / "named"
SIZE = 1024
EXPORT = 512

LEATHER = {
    "hi": (196, 132, 72, 255),
    "mid": (138, 84, 42, 255),
    "lo": (86, 50, 24, 255),
    "line": (48, 26, 12, 255),
    "rivet": (72, 42, 20, 255),
}
STEEL = {
    "hi": (226, 234, 242, 255),
    "mid": (156, 168, 182, 255),
    "lo": (92, 104, 118, 255),
    "line": (42, 48, 58, 255),
    "rivet": (72, 82, 96, 255),
}
GOLD = {
    "hi": (255, 230, 140, 255),
    "mid": (232, 184, 64, 255),
    "lo": (176, 122, 28, 255),
    "line": (92, 58, 12, 255),
    "rivet": (148, 96, 20, 255),
}
CAPE = {
    "hi": (214, 72, 78, 255),
    "mid": (168, 42, 52, 255),
    "lo": (112, 24, 36, 255),
    "line": (64, 14, 22, 255),
}
CAPE_LEGEND = {
    "hi": (236, 64, 84, 255),
    "mid": (188, 36, 58, 255),
    "lo": (120, 18, 36, 255),
    "line": (72, 10, 24, 255),
}


def clean_bear(src: Image.Image) -> Image.Image:
    im = src.convert("RGBA")
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 20 or (abs(r - g) < 14 and abs(g - b) < 14 and r > 175):
                px[x, y] = (0, 0, 0, 0)
    return im


def palette_for(stage: int) -> dict:
    if stage >= 13:
        return GOLD
    if stage >= 7:
        return STEEL
    return LEATHER


def vgrad(box, c0, c1) -> Image.Image:
    x0, y0, x1, y1 = box
    w, h = max(1, x1 - x0), max(1, y1 - y0)
    strip = Image.new("RGBA", (1, h))
    sp = strip.load()
    for y in range(h):
        t = y / max(1, h - 1)
        sp[0, y] = tuple(int(c0[i] + (c1[i] - c0[i]) * t) for i in range(4))
    canvas = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    canvas.paste(strip.resize((w, h), Image.Resampling.BILINEAR), (x0, y0))
    return canvas


def new_mask() -> Image.Image:
    return Image.new("L", (SIZE, SIZE), 0)


def outline_mask(mask: Image.Image, width: int = 7) -> Image.Image:
    k = width * 2 + 1
    if k % 2 == 0:
        k += 1
    grown = mask.filter(ImageFilter.MaxFilter(k))
    return ImageChops.subtract(grown, mask)


def dilate(mask: Image.Image, n: int = 5) -> Image.Image:
    k = n * 2 + 1
    return mask.filter(ImageFilter.MaxFilter(k))


def paint_piece(layer: Image.Image, mask: Image.Image, pal: dict, clip: Image.Image | None = None):
    if clip is not None:
        mask = ImageChops.multiply(mask, clip)
    if mask.getbbox() is None:
        return
    sh = mask.filter(ImageFilter.GaussianBlur(6)).point(lambda a: int(a * 0.38))
    shadow = Image.new("RGBA", (SIZE, SIZE), (20, 12, 8, 0))
    shadow.putalpha(sh)
    shadow = ImageChops.offset(shadow, 3, 5)
    layer.alpha_composite(shadow)

    bbox = mask.getbbox()
    grad = vgrad(bbox, pal["hi"], pal["lo"])
    fill = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    fill.paste(grad, (0, 0), mask)
    layer.alpha_composite(fill)

    # mid-tone body so the piece does not look washed
    mid = Image.new("RGBA", (SIZE, SIZE), pal["mid"])
    mid.putalpha(mask.point(lambda a: int(a * 0.28)))
    layer.alpha_composite(mid)

    hi_mask = Image.new("L", (SIZE, SIZE), 0)
    hd = ImageDraw.Draw(hi_mask)
    x0, y0, x1, y1 = bbox
    hd.ellipse((x0 + 8, y0 + 4, x0 + (x1 - x0) * 0.55, y0 + (y1 - y0) * 0.42), fill=160)
    hi_mask = ImageChops.multiply(hi_mask, mask)
    hi = Image.new("RGBA", (SIZE, SIZE), (255, 255, 255, 0))
    hi.putalpha(hi_mask.point(lambda a: int(a * 0.35)))
    layer.alpha_composite(hi)

    line = Image.new("RGBA", (SIZE, SIZE), pal["line"])
    line.putalpha(outline_mask(mask, 5))
    layer.alpha_composite(line)


def draw_belt(mask: Image.Image):
    d = ImageDraw.Draw(mask)
    d.rounded_rectangle((372, 684, 648, 724), radius=14, fill=255)
    d.ellipse((480, 688, 540, 720), fill=255)


def draw_pauldron(mask: Image.Image, left: bool):
    d = ImageDraw.Draw(mask)
    if left:
        d.ellipse((332, 518, 422, 586), fill=255)
        d.pieslice((324, 508, 418, 578), 190, 20, fill=255)
    else:
        d.ellipse((602, 518, 692, 586), fill=255)
        d.pieslice((606, 508, 700, 578), 160, 350, fill=255)


def draw_chest(mask: Image.Image):
    d = ImageDraw.Draw(mask)
    d.polygon(
        [
            (404, 552),
            (452, 538),
            (510, 556),
            (568, 538),
            (616, 552),
            (638, 628),
            (622, 688),
            (510, 706),
            (398, 688),
            (382, 628),
        ],
        fill=255,
    )
    d.polygon([(424, 534), (458, 528), (470, 572), (434, 578)], fill=255)
    d.polygon([(562, 528), (596, 534), (586, 578), (550, 572)], fill=255)
    d.ellipse((456, 604, 564, 678), fill=255)


def draw_belly_window(mask: Image.Image):
    d = ImageDraw.Draw(mask)
    d.ellipse((448, 612, 572, 686), fill=255)


def draw_cap(mask: Image.Image):
    d = ImageDraw.Draw(mask)
    d.pieslice((378, 172, 646, 292), 200, 340, fill=255)
    d.rounded_rectangle((386, 248, 638, 276), radius=8, fill=255)


def draw_helm(mask: Image.Image):
    d = ImageDraw.Draw(mask)
    d.pieslice((368, 158, 656, 300), 200, 340, fill=255)
    d.rounded_rectangle((376, 246, 648, 278), radius=8, fill=255)
    d.rounded_rectangle((368, 270, 404, 348), radius=10, fill=255)
    d.rounded_rectangle((620, 270, 656, 348), radius=10, fill=255)


def draw_bracer(mask: Image.Image, left: bool):
    d = ImageDraw.Draw(mask)
    if left:
        d.rounded_rectangle((304, 656, 360, 706), radius=14, fill=255)
    else:
        d.rounded_rectangle((664, 656, 720, 706), radius=14, fill=255)


def draw_greave(mask: Image.Image, left: bool):
    d = ImageDraw.Draw(mask)
    if left:
        d.rounded_rectangle((384, 756, 458, 846), radius=16, fill=255)
    else:
        d.rounded_rectangle((566, 756, 640, 846), radius=16, fill=255)


def draw_cape_mask() -> Image.Image:
    m = new_mask()
    d = ImageDraw.Draw(m)
    d.polygon(
        [
            (372, 538),
            (248, 848),
            (390, 812),
            (510, 868),
            (630, 812),
            (776, 848),
            (652, 538),
        ],
        fill=255,
    )
    return m


def draw_crown(mask: Image.Image):
    d = ImageDraw.Draw(mask)
    d.polygon(
        [(418, 176), (446, 118), (478, 164), (512, 104), (546, 164), (578, 118), (606, 176)],
        fill=255,
    )
    d.rectangle((424, 168, 600, 188), fill=255)


def draw_spikes(layer: Image.Image, pal: dict):
    d = ImageDraw.Draw(layer)
    d.polygon([(348, 512), (368, 470), (390, 518)], fill=pal["mid"], outline=pal["line"])
    d.polygon([(634, 518), (656, 470), (676, 512)], fill=pal["mid"], outline=pal["line"])


def rivets(layer: Image.Image, pal: dict, pts):
    d = ImageDraw.Draw(layer)
    for x, y in pts:
        d.ellipse((x - 7, y - 7, x + 7, y + 7), fill=pal["rivet"], outline=pal["line"])
        d.ellipse((x - 3, y - 4, x + 1, y), fill=pal["hi"])


def gold_trim(layer: Image.Image):
    d = ImageDraw.Draw(layer)
    d.arc((392, 560, 632, 700), 20, 160, fill=GOLD["hi"], width=8)
    d.arc((368, 678, 652, 722), 200, 340, fill=GOLD["hi"], width=5)


def restore_face_and_ears(canvas: Image.Image, bear: Image.Image, stage: int):
    if stage < 5:
        return
    keep = new_mask()
    d = ImageDraw.Draw(keep)
    d.ellipse((268, 196, 368, 318), fill=255)
    d.ellipse((656, 196, 756, 318), fill=255)
    d.ellipse((338, 300, 686, 472), fill=255)
    if stage >= 8:
        d.rectangle((368, 270, 404, 348), fill=0)
        d.rectangle((620, 270, 656, 348), fill=0)
    restored = bear.copy()
    restored.putalpha(ImageChops.multiply(bear.split()[-1], keep))
    canvas.alpha_composite(restored)


def compose_stage(bear: Image.Image, body: Image.Image, stage: int) -> Image.Image:
    canvas = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    if stage <= 0:
        canvas.alpha_composite(bear)
        return canvas

    pal = palette_for(stage)
    wear = dilate(body, 8)

    if stage >= 15:
        glow = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
        gd = ImageDraw.Draw(glow)
        gd.ellipse((248, 128, 776, 892), fill=(255, 214, 90, 90))
        canvas.alpha_composite(glow.filter(ImageFilter.GaussianBlur(22)))

    if stage >= 10:
        cape_pal = CAPE_LEGEND if stage >= 15 else CAPE
        paint_piece(canvas, draw_cape_mask(), cape_pal)

    canvas.alpha_composite(bear)
    armor = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))

    if stage >= 1:
        m = new_mask()
        draw_belt(m)
        paint_piece(armor, m, pal, wear)
        buckle = GOLD if stage >= 11 else {"hi": (240, 206, 96, 255), "mid": (214, 168, 56, 255), "lo": (168, 120, 28, 255), "line": pal["line"], "rivet": pal["rivet"]}
        bm = new_mask()
        ImageDraw.Draw(bm).ellipse((486, 688, 538, 716), fill=255)
        paint_piece(armor, bm, buckle)

    if stage >= 2:
        m = new_mask()
        draw_pauldron(m, True)
        paint_piece(armor, m, pal)
    if stage >= 3:
        m = new_mask()
        draw_pauldron(m, False)
        paint_piece(armor, m, pal)

    if stage >= 4:
        m = new_mask()
        draw_chest(m)
        paint_piece(armor, m, pal, wear)
        # lighter belly plate so the vest still reads as fur-friendly
        belly = new_mask()
        ImageDraw.Draw(belly).ellipse((456, 604, 564, 678), fill=255)
        plate = Image.new("RGBA", (SIZE, SIZE), pal["hi"])
        plate.putalpha(ImageChops.multiply(belly, wear).point(lambda a: int(a * 0.55)))
        armor.alpha_composite(plate)
        if stage >= 7:
            rivets(armor, pal, [(424, 576), (510, 564), (596, 576)])

    if stage >= 5:
        m = new_mask()
        if stage >= 8:
            draw_helm(m)
        else:
            draw_cap(m)
        paint_piece(armor, m, pal)

    if stage >= 6:
        for left in (True, False):
            m = new_mask()
            draw_bracer(m, left)
            paint_piece(armor, m, pal, wear)

    if stage >= 9:
        for left in (True, False):
            m = new_mask()
            draw_greave(m, left)
            paint_piece(armor, m, pal, wear)

    if stage >= 11:
        gold_trim(armor)
    if stage >= 12:
        draw_spikes(armor, GOLD if stage >= 13 else pal)
    if stage >= 13:
        m = new_mask()
        draw_crown(m)
        paint_piece(armor, m, GOLD)
        jewel = new_mask()
        ImageDraw.Draw(jewel).ellipse((500, 132, 524, 156), fill=255)
        paint_piece(armor, jewel, {"hi": (255, 120, 120, 255), "mid": (210, 48, 64, 255), "lo": (140, 20, 36, 255), "line": pal["line"], "rivet": pal["rivet"]})

    canvas.alpha_composite(armor)
    restore_face_and_ears(canvas, bear, stage)
    return canvas


def main():
    bear = clean_bear(Image.open(SRC))
    body = bear.split()[-1].point(lambda a: 255 if a > 40 else 0)
    sheet = Image.new("RGBA", (EXPORT * 4, EXPORT * 4), (28, 36, 28, 255))
    for stage in range(16):
        im = compose_stage(bear, body, stage)
        small = im.resize((EXPORT, EXPORT), Image.Resampling.LANCZOS)
        small.save(OUT / f"hall_bear_armor_{stage}.png", optimize=True)
        sheet.paste(small, ((stage % 4) * EXPORT, (stage // 4) * EXPORT), small)
        print("wrote", stage, small.size)
    preview = ROOT / "scripts" / "_bear_armor_sheet.png"
    sheet.save(preview)
    print("sheet", preview)


if __name__ == "__main__":
    main()

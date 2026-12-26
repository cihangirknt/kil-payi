"""Generate Android launcher icons (standard, round, adaptive foreground)
and landscape splash drawables for Kıl Payı from Nano Banana artwork.
"""

from __future__ import annotations

import sys
from pathlib import Path
from PIL import Image, ImageDraw

PROJECT_ROOT = Path(__file__).resolve().parent.parent
RES_DIR = PROJECT_ROOT / "android" / "app" / "src" / "main" / "res"
TITLE_BG = PROJECT_ROOT / "public" / "assets" / "ui" / "title_bg.png"

MIPMAP_SIZES = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192,
}

ADAPTIVE_FG_SIZES = {
    "mipmap-mdpi": 108,
    "mipmap-hdpi": 162,
    "mipmap-xhdpi": 216,
    "mipmap-xxhdpi": 324,
    "mipmap-xxxhdpi": 432,
}

SPLASH_LAND_SIZES = {
    "drawable-land-mdpi": (480, 320),
    "drawable-land-hdpi": (800, 480),
    "drawable-land-xhdpi": (1280, 720),
    "drawable-land-xxhdpi": (1600, 960),
    "drawable-land-xxxhdpi": (1920, 1280),
}


def center_crop_resize(img: Image.Image, target_w: int, target_h: int) -> Image.Image:
    src_w, src_h = img.size
    target_ratio = target_w / target_h
    src_ratio = src_w / src_h
    if src_ratio > target_ratio:
        new_w = int(round(src_h * target_ratio))
        left = (src_w - new_w) // 2
        img = img.crop((left, 0, left + new_w, src_h))
    elif src_ratio < target_ratio:
        new_h = int(round(src_w / target_ratio))
        top = (src_h - new_h) // 2
        img = img.crop((0, top, src_w, top + new_h))
    return img.resize((target_w, target_h), Image.Resampling.LANCZOS)


def make_round(img: Image.Image) -> Image.Image:
    w, h = img.size
    mask = Image.new("L", (w * 4, h * 4), 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse((0, 0, w * 4 - 1, h * 4 - 1), fill=255)
    mask = mask.resize((w, h), Image.Resampling.LANCZOS)
    out = img.convert("RGBA")
    out.putalpha(mask)
    return out


def make_adaptive_foreground(img: Image.Image, canvas_size: int) -> Image.Image:
    # Full-bleed edge-to-edge adaptive foreground so Android circle/squircle masks
    # show zero dark borders around the artwork.
    return center_crop_resize(img.convert("RGBA"), canvas_size, canvas_size)


def main() -> None:
    if len(sys.argv) < 2:
        raise SystemExit("Usage: python generate_android_assets.py <icon_path>")

    icon_path = Path(sys.argv[1])
    if not icon_path.exists():
        raise SystemExit(f"Icon not found: {icon_path}")

    icon_src = Image.open(icon_path).convert("RGBA")

    for folder, size in MIPMAP_SIZES.items():
        d = RES_DIR / folder
        d.mkdir(parents=True, exist_ok=True)
        sq = center_crop_resize(icon_src, size, size).convert("RGB")
        sq.save(d / "ic_launcher.png", "PNG", optimize=True)
        rd = make_round(center_crop_resize(icon_src, size, size))
        rd.save(d / "ic_launcher_round.png", "PNG", optimize=True)
        print(f"Saved {folder}/ic_launcher(.png, _round.png) @ {size}px")

    for folder, size in ADAPTIVE_FG_SIZES.items():
        d = RES_DIR / folder
        d.mkdir(parents=True, exist_ok=True)
        fg = make_adaptive_foreground(icon_src, size)
        fg.save(d / "ic_launcher_foreground.png", "PNG", optimize=True)
        print(f"Saved {folder}/ic_launcher_foreground.png @ {size}px")

    # Set matching forest-emerald background color for adaptive icons
    bg_xml = RES_DIR / "values" / "ic_launcher_background.xml"
    bg_xml.parent.mkdir(parents=True, exist_ok=True)
    bg_xml.write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<resources>\n'
        '    <color name="ic_launcher_background">#14382A</color>\n'
        '</resources>\n',
        encoding="utf-8",
    )
    print(f"Updated {bg_xml}")

    # Save matching web favicon
    web_icon_dest = PROJECT_ROOT / "public" / "assets" / "ui" / "app_icon.png"
    web_icon_dest.parent.mkdir(parents=True, exist_ok=True)
    center_crop_resize(icon_src, 256, 256).convert("RGB").save(web_icon_dest, "PNG", optimize=True)
    print(f"Saved web favicon -> {web_icon_dest}")

    if TITLE_BG.exists():
        splash_src = Image.open(TITLE_BG).convert("RGB")
        for folder, (tw, th) in SPLASH_LAND_SIZES.items():
            d = RES_DIR / folder
            d.mkdir(parents=True, exist_ok=True)
            sp = center_crop_resize(splash_src, tw, th)
            sp.save(d / "splash.png", "PNG", optimize=True)
            print(f"Saved {folder}/splash.png @ {tw}x{th}")

        draw_dir = RES_DIR / "drawable"
        draw_dir.mkdir(parents=True, exist_ok=True)
        center_crop_resize(splash_src, 1280, 720).save(draw_dir / "splash.png", "PNG", optimize=True)
        print(f"Saved drawable/splash.png @ 1280x720")


if __name__ == "__main__":
    main()

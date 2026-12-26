"""Post-process Nano Banana generated images for Kıl Payı.

- Resizes/center-crops workbench backgrounds and title art to 1280x720 PNG.
- Splits 2x2 item sprite sheets into 4 isolated sprites.
- Removes pure/near-white background ONLY where connected to the outer border
  (preserving internal white highlights like watch faces, snow globes, soap bands).
- Applies gentle 1px alpha feathering to avoid jagged edges or white halos.
- Trims transparent bounds with 10px padding and fits within 256x256 PNG.
- Outputs a contact sheet on dark wood background for visual verification.
"""

from __future__ import annotations

import json
import sys
from collections import deque
from pathlib import Path
from typing import Iterable

from PIL import Image, ImageDraw, ImageFilter

PROJECT_ROOT = Path(__file__).resolve().parent.parent
TABLES_DIR = PROJECT_ROOT / "public" / "assets" / "tables"
ITEMS_DIR = PROJECT_ROOT / "public" / "assets" / "items"
UI_DIR = PROJECT_ROOT / "public" / "assets" / "ui"
CONTACT_SHEET = PROJECT_ROOT / "scripts" / "items_preview.png"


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


def is_bg_pixel(r: int, g: int, b: int, dist_sq_thresh: int, min_val: int) -> bool:
    if r < min_val or g < min_val or b < min_val:
        return False
    dr = 255 - r
    dg = 255 - g
    db = 255 - b
    return (dr * dr + dg * dg + db * db) <= dist_sq_thresh


def remove_border_connected_white(
    img: Image.Image, threshold: int = 34, min_channel: int = 212
) -> Image.Image:
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    dist_sq_thresh = threshold * threshold * 3

    visited = bytearray(w * h)
    bg_mask = bytearray(w * h)
    queue: deque[tuple[int, int]] = deque()

    def try_seed(x: int, y: int) -> None:
        idx = y * w + x
        if visited[idx]:
            return
        r, g, b, a = px[x, y]
        if a < 10 or is_bg_pixel(r, g, b, dist_sq_thresh, min_channel):
            visited[idx] = 1
            bg_mask[idx] = 1
            queue.append((x, y))

    for x in range(w):
        try_seed(x, 0)
        try_seed(x, h - 1)
    for y in range(h):
        try_seed(0, y)
        try_seed(w - 1, y)

    while queue:
        cx, cy = queue.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                idx = ny * w + nx
                if visited[idx]:
                    continue
                visited[idx] = 1
                r, g, b, a = px[nx, ny]
                if a < 10 or is_bg_pixel(r, g, b, dist_sq_thresh, min_channel):
                    bg_mask[idx] = 1
                    queue.append((nx, ny))

    # Build alpha mask
    alpha_img = Image.new("L", (w, h), 255)
    alpha_px = alpha_img.load()
    for y in range(h):
        row = y * w
        for x in range(w):
            if bg_mask[row + x]:
                alpha_px[x, y] = 0

    # Slight soft edge feathering + defringe near-white edge pixels
    soft_alpha = alpha_img.filter(ImageFilter.GaussianBlur(radius=0.65))
    s_px = soft_alpha.load()

    for y in range(h):
        row = y * w
        for x in range(w):
            idx = row + x
            if bg_mask[idx]:
                px[x, y] = (0, 0, 0, 0)
            else:
                a_soft = s_px[x, y]
                r, g, b, _ = px[x, y]
                # Check if touching a background pixel to gently knock out bright white halo
                touches_bg = False
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < w and 0 <= ny < h and bg_mask[ny * w + nx]:
                        touches_bg = True
                        break
                if touches_bg and r > 225 and g > 225 and b > 225:
                    whiteness = min(r, g, b)
                    fade = max(0, min(255, int((255 - whiteness) * 6)))
                    px[x, y] = (r, g, b, min(fade, a_soft))
                else:
                    px[x, y] = (r, g, b, min(255, int(a_soft * 1.15)) if a_soft < 235 else 255)

    return rgba


def trim_and_fit(img: Image.Image, max_size: int = 256, pad: int = 10) -> Image.Image:
    bbox = img.getbbox()
    if not bbox:
        return img
    # Ignore stray 1-2px specks using alpha threshold
    alpha = img.split()[3]
    strong_alpha = alpha.point(lambda p: 255 if p > 30 else 0)
    bbox = strong_alpha.getbbox() or bbox
    x0, y0, x1, y1 = bbox
    cropped = img.crop((x0, y0, x1, y1))

    cw, ch = cropped.size
    inner_max = max_size - pad * 2
    scale = min(inner_max / max(cw, 1), inner_max / max(ch, 1))
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (nw + pad * 2, nh + pad * 2), (0, 0, 0, 0))
    canvas.paste(resized, (pad, pad), resized)
    return canvas


def split_sheet(sheet_path: Path, item_ids: list[str]) -> list[tuple[str, Path]]:
    sheet = Image.open(sheet_path).convert("RGBA")
    w, h = sheet.size
    mid_x = w // 2
    mid_y = h // 2
    # Slight overlap guard isn't needed if margin is wide; cut clean quadrants
    quads = [
        (0, 0, mid_x, mid_y),
        (mid_x, 0, w, mid_y),
        (0, mid_y, mid_x, h),
        (mid_x, mid_y, w, h),
    ]
    out: list[tuple[str, Path]] = []
    for item_id, box in zip(item_ids, quads):
        quad = sheet.crop(box)
        cleaned = remove_border_connected_white(quad, threshold=34, min_channel=212)
        final = trim_and_fit(cleaned, max_size=256, pad=10)
        dest = ITEMS_DIR / f"{item_id}.png"
        final.save(dest, "PNG", optimize=True)
        out.append((item_id, dest))
        print(f"Saved item {item_id}: {final.size} -> {dest}")
    return out


def make_contact_sheet(items: Iterable[tuple[str, Path]]) -> None:
    items = list(items)
    cols = 4
    rows = (len(items) + cols - 1) // cols
    cell = 260
    sheet = Image.new("RGBA", (cols * cell, rows * cell), (72, 48, 32, 255))
    draw = ImageDraw.Draw(sheet)

    for idx, (item_id, path) in enumerate(items):
        cx = (idx % cols) * cell
        cy = (idx // cols) * cell
        # Subtle wood checker tint
        if ((idx % cols) + (idx // cols)) % 2 == 0:
            draw.rectangle([cx, cy, cx + cell, cy + cell], fill=(92, 62, 40, 255))
        draw.rectangle([cx, cy, cx + cell - 1, cy + cell - 1], outline=(180, 140, 88, 120))
        sp = Image.open(path).convert("RGBA")
        sp.thumbnail((200, 200), Image.Resampling.LANCZOS)
        ox = cx + (cell - sp.width) // 2
        oy = cy + (cell - 28 - sp.height) // 2
        sheet.paste(sp, (ox, oy), sp)
        draw.text((cx + 12, cy + cell - 26), item_id, fill=(247, 239, 225, 255))

    sheet.convert("RGB").save(CONTACT_SHEET, "PNG")
    print(f"Saved contact sheet -> {CONTACT_SHEET}")


def main() -> None:
    if len(sys.argv) < 2:
        raise SystemExit("Usage: python process_assets.py <manifest.json>")

    manifest = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    TABLES_DIR.mkdir(parents=True, exist_ok=True)
    ITEMS_DIR.mkdir(parents=True, exist_ok=True)
    UI_DIR.mkdir(parents=True, exist_ok=True)

    for name, src in manifest.get("tables", {}).items():
        img = Image.open(src).convert("RGB")
        resized = center_crop_resize(img, 1280, 720)
        dest = TABLES_DIR / f"{name}.png"
        resized.save(dest, "PNG", optimize=True)
        print(f"Saved table {name}: {resized.size} -> {dest}")

    if "title_bg" in manifest:
        img = Image.open(manifest["title_bg"]).convert("RGB")
        resized = center_crop_resize(img, 1280, 720)
        dest = UI_DIR / "title_bg.png"
        resized.save(dest, "PNG", optimize=True)
        print(f"Saved title_bg: {resized.size} -> {dest}")

    all_items: list[tuple[str, Path]] = []
    for entry in manifest.get("sheets", []):
        all_items.extend(split_sheet(Path(entry["path"]), entry["items"]))

    if all_items:
        make_contact_sheet(all_items)


if __name__ == "__main__":
    main()

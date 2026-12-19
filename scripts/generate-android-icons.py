#!/usr/bin/env python3
"""Generate Android launcher icons + splash screens from resources/.

Sources (committed):
  resources/icon.png    1024x1024 launcher icon
  resources/splash.png  2732x2732 splash (auto-created from the icon on
                        the app's #0b7a5a background if missing)

Output: android/app/src/main/res/ mipmap densities (legacy + adaptive
foregrounds), adaptive-icon background color, and splash drawables in
the density/orientation buckets the Capacitor template uses.

Requires Pillow:  pip install pillow
Usage:            npm run assets      (after `cap add android`)
"""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
RES = ROOT / "android/app/src/main/res"
ICON = ROOT / "resources/icon.png"
SPLASH_SRC = ROOT / "resources/splash.png"
BG = (11, 122, 90)  # #0b7a5a, matches theme-color in index.html

LEGACY = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
FOREGROUND = {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}
SPLASH = {
    "drawable": (480, 320),
    "drawable-port-mdpi": (320, 480),
    "drawable-port-hdpi": (480, 800),
    "drawable-port-xhdpi": (720, 1280),
    "drawable-port-xxhdpi": (960, 1600),
    "drawable-port-xxxhdpi": (1280, 1920),
    "drawable-land-mdpi": (480, 320),
    "drawable-land-hdpi": (800, 480),
    "drawable-land-xhdpi": (1280, 720),
    "drawable-land-xxhdpi": (1600, 960),
    "drawable-land-xxxhdpi": (1920, 1280),
}


def ensure_splash_source(icon: Image.Image) -> Image.Image:
    if SPLASH_SRC.exists():
        return Image.open(SPLASH_SRC).convert("RGB")
    size = 2732
    canvas = Image.new("RGB", (size, size), BG)
    glyph = icon.resize((1024, 1024), Image.LANCZOS)
    canvas.paste(glyph, ((size - 1024) // 2, (size - 1024) // 2))
    SPLASH_SRC.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(SPLASH_SRC)
    print(f"created {SPLASH_SRC}")
    return canvas


def center_crop_resize(img: Image.Image, size: tuple[int, int]) -> Image.Image:
    """Resize to fill `size`, center-cropping overflow (splash behavior)."""
    target_w, target_h = size
    scale = max(target_w / img.width, target_h / img.height)
    resized = img.resize(
        (round(img.width * scale), round(img.height * scale)), Image.LANCZOS
    )
    left = (resized.width - target_w) // 2
    top = (resized.height - target_h) // 2
    return resized.crop((left, top, left + target_w, top + target_h))


def main() -> None:
    if not RES.is_dir():
        raise SystemExit("android/app/src/main/res not found — run `npx cap add android` first.")
    if not ICON.exists():
        raise SystemExit(f"launcher icon not found at {ICON}")

    icon = Image.open(ICON).convert("RGBA")
    splash = ensure_splash_source(icon)

    for density, px in LEGACY.items():
        out_dir = RES / f"mipmap-{density}"
        out_dir.mkdir(parents=True, exist_ok=True)
        resized = icon.resize((px, px), Image.LANCZOS)
        resized.save(out_dir / "ic_launcher.png")
        resized.save(out_dir / "ic_launcher_round.png")

    # Adaptive-icon foregrounds: glyph inside the 66% safe zone.
    for density, px in FOREGROUND.items():
        out_dir = RES / f"mipmap-{density}"
        glyph_px = round(px * 0.66)
        canvas = Image.new("RGBA", (px, px), (0, 0, 0, 0))
        glyph = icon.resize((glyph_px, glyph_px), Image.LANCZOS)
        offset = (px - glyph_px) // 2
        canvas.paste(glyph, (offset, offset), glyph)
        canvas.save(out_dir / "ic_launcher_foreground.png")

    # Adaptive-icon background color -> app green (template default is white).
    values_bg = RES / "values/ic_launcher_background.xml"
    values_bg.write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n'
        "<resources>\n"
        '    <color name="ic_launcher_background">#0B7A5A</color>\n'
        "</resources>\n",
        encoding="utf-8",
    )

    for folder, size in SPLASH.items():
        out_dir = RES / folder
        out_dir.mkdir(parents=True, exist_ok=True)
        center_crop_resize(splash, size).save(out_dir / "splash.png")

    print(f"generated icons + splash screens in {RES}")


if __name__ == "__main__":
    main()

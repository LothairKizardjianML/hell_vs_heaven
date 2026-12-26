"""Turns old paintings into the skies of the game: cut, dimmed, and laid in haze.

    python3 tools/paintings.py <folder of originals> src/scenery/paintings

The originals are in the public domain. Their sources are listed in the README.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

Image.MAX_IMAGE_PIXELS = None
SIZE = (1760, 1024)

# Painting, cut as shares of its size, colour kept, darkness, tint, haze: colour, at the top, below.
PLACES = {
    'gate': ('eldena', (0.19, 0.35, 0.81, 0.857), 0.62, 0.86, (1.02, 0.96, 0.88), (0x9A, 0x86, 0x6C), 0.10, 0.46),
    'styx': ('toteninsel', (0.04, 0.0, 0.955, 1.0), 0.55, 0.82, (0.9, 1.0, 1.0), (0x4A, 0x5A, 0x5C), 0.06, 0.42),
    'throne': ('triptych', (0.0, 0.0, 0.325, 0.9), 0.55, 0.86, (1.04, 0.99, 0.88), (0xD8, 0xC8, 0xA0), 0.10, 0.42),
    'causeway': ('desolation', (0.0, 0.03, 1.0, 0.965), 0.72, 1.02, (1.0, 0.97, 0.9), (0x84, 0x7C, 0x70), 0.05, 0.36),
    'minos': ('pandemonium', (0.02, 0.06, 0.985, 0.90), 0.86, 1.3, (1.08, 0.95, 0.86), (0x46, 0x20, 0x18), 0.04, 0.34),
    'belfry': ('bard', (0.0, 0.055, 0.64, 0.35), 0.62, 0.86, (1.04, 0.98, 0.9), (0xA8, 0x98, 0x90), 0.08, 0.40),
    'march': ('wrath', (0.03, 0.0, 0.965, 0.84), 0.82, 0.92, (1.08, 0.94, 0.86), (0x58, 0x30, 0x24), 0.05, 0.36),
    'foundry': ('coalbrookdale', (0.08, 0.0, 0.93, 0.775), 0.78, 0.74, (1.04, 0.94, 0.86), (0x40, 0x24, 0x18), 0.06, 0.36),
    'terraces': ('expulsion', (0.3, 0.0, 1.0, 0.565), 0.7, 1.06, (1.05, 1.0, 0.88), (0xC0, 0xAC, 0x7C), 0.08, 0.38),
    'cloister': ('triptych', (0.34, 0.0, 0.565, 0.635), 0.62, 0.6, (1.05, 0.98, 0.86), (0x66, 0x5C, 0x50), 0.04, 0.34),
}


def paint(source: Path, spec) -> Image.Image:
    name, (x0, y0, x1, y1), keep, light, tint, haze, top, low = spec
    img = Image.open(source / f'{name}.jpg')
    w, h = img.size
    # No need to read all of a picture that is thirty thousand pixels wide.
    span = min((x1 - x0) * w / SIZE[0], (y1 - y0) * h / SIZE[1])
    img.draft('RGB', (int(w / max(1, span / 1.5)), int(h / max(1, span / 1.5))))
    w, h = img.size
    img = img.convert('RGB').crop((int(x0 * w), int(y0 * h), int(x1 * w), int(y1 * h)))
    img = img.resize(SIZE, Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.8))
    a = np.asarray(img, dtype=np.float32) / 255
    grey = (a @ np.array([0.3, 0.59, 0.11], dtype=np.float32))[..., None]
    a = grey + (a - grey) * keep
    a = np.clip(a * light, 0, None)
    # The brightest parts bend instead of burning out, so that whoever fights in front stays in view.
    a = np.where(a > 0.55, 0.55 + (a - 0.55) * 0.6, a) * np.array(tint, dtype=np.float32)
    v = np.linspace(0, 1, SIZE[1], dtype=np.float32)[:, None, None]
    share = top + (low - top) * np.clip((v - 0.3) / 0.7, 0, 1) ** 1.3
    a = a * (1 - share) + np.array(haze, dtype=np.float32) / 255 * share
    return Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))


if __name__ == '__main__':
    source, out = Path(sys.argv[1]), Path(sys.argv[2])
    for place, spec in PLACES.items():
        paint(source, spec).save(out / f'{place}.webp', quality=80, method=6)

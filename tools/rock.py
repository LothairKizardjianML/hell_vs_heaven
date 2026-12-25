"""Makes the grain of all stone in the game out of one photograph that repeats on every side.

    python3 tools/rock.py <Rock030_1K-JPG_Color.jpg> src/scenery/rock.webp
"""
import sys

import numpy as np
from PIL import Image

img = Image.open(sys.argv[1]).convert('L').resize((512, 512), Image.LANCZOS)
a = np.asarray(img, dtype=np.float64)
# Wide light and dark patches would show where it repeats: only what is finer stays.
f = np.fft.fft2(a)
q = np.hypot(np.fft.fftfreq(512)[:, None], np.fft.fftfreq(512)[None, :]) * 512
a = np.real(np.fft.ifft2(f * (1 - 0.8 * np.exp(-((q / 5) ** 2)))))
a = (a - a.mean()) / a.std()
a = 0.5 + 0.17 * np.tanh(a / 1.6) * 1.6
Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(sys.argv[2], quality=62, method=6)

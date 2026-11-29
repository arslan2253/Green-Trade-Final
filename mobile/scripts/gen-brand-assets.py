# Generates the app icon, Android adaptive/monochrome icons, iOS dark/tinted
# icons, splash images and favicon from the real GreenTrade mark.
#
#   python scripts/gen-brand-assets.py
#
# The mark is read from assets/auth/brand.js (BRAND_PATH) and the colours from
# theme/tokens.js, so the icons always match the logo and theme used in the app.
# Needs Pillow (pip install pillow).
import os
import re
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(__file__), '..')
OUT = os.path.join(ROOT, 'assets', 'images')
SS = 4  # supersampling factor for smooth edges


def read(rel):
    with open(os.path.join(ROOT, rel), encoding='utf8') as f:
        return f.read()


# ── Brand mark: rectilinear path made of M / h / v / z commands ─────────────
path = re.search(r'BRAND_PATH = "([^"]+)"', read('assets/auth/brand.js')).group(1)
polys = []
for sub in re.findall(r'M[^M]+', path):
    tokens = re.findall(r'[Mhvz]|-?\d+(?:\.\d+)?', sub)
    x = y = 0.0
    pts = []
    i = 0
    while i < len(tokens):
        cmd = tokens[i]
        if cmd == 'M':
            x, y = float(tokens[i + 1]), float(tokens[i + 2]); pts = [(x, y)]; i += 3
        elif cmd == 'h':
            x += float(tokens[i + 1]); pts.append((x, y)); i += 2
        elif cmd == 'v':
            y += float(tokens[i + 1]); pts.append((x, y)); i += 2
        elif cmd == 'z':
            i += 1
        else:
            raise ValueError(f'Unexpected path command {cmd!r}')
    if len(pts) >= 3:
        polys.append(pts)

xs = [p[0] for poly in polys for p in poly]
ys = [p[1] for poly in polys for p in poly]
BX0, BY0, BX1, BY1 = min(xs), min(ys), max(xs), max(ys)
BW, BH = BX1 - BX0, BY1 - BY0

# ── Theme colours ───────────────────────────────────────────────────────────
tokens = read('theme/tokens.js')
light_block, dark_block = tokens.split('  dark: {', 1)


def color(block, name):
    return re.search(r'\b' + name + r": '(#[0-9A-Fa-f]{6})'", block).group(1)


FOREST = color(light_block, 'primary')        # #1E5E3B
CREAM = color(light_block, 'background')      # #F7F5EF
MINT = color(dark_block, 'primary')           # #6FCF97
NIGHT = color(dark_block, 'background')       # #0E1512


def hex_rgba(h, a=255):
    h = h.lstrip('#')
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def render(size, mark_frac, mark_color, bg=None, offset_y=0.0):
    """Mark centred by its bounding box, its larger side = mark_frac of the canvas."""
    big = size * SS
    img = Image.new('RGBA', (big, big), hex_rgba(bg) if bg else (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    scale = (mark_frac * big) / max(BW, BH)
    ox = (big - BW * scale) / 2 - BX0 * scale
    oy = (big - BH * scale) / 2 - BY0 * scale + offset_y * big
    fill = hex_rgba(mark_color)
    for poly in polys:
        d.polygon([(ox + px * scale, oy + py * scale) for px, py in poly], fill=fill)
    return img.resize((size, size), Image.LANCZOS)


def save(img, name):
    os.makedirs(OUT, exist_ok=True)
    p = os.path.join(OUT, name)
    img.save(p, optimize=True)
    print(f'wrote assets/images/{name} ({img.size[0]}x{img.size[1]})')


# iOS / store icon: opaque, cream mark on forest green. iOS masks the corners itself.
save(render(1024, 0.60, CREAM, bg=FOREST).convert('RGB'), 'icon.png')
# iOS 18 dark icon: transparent background (the system draws the dark backdrop), mint mark.
save(render(1024, 0.60, MINT), 'icon-dark.png')
# iOS 18 tinted icon: a light greyscale mark the system tints.
save(render(1024, 0.60, '#E6E6E6'), 'icon-tinted.png')
# Android adaptive icon: the launcher crops to a circle/squircle using the middle
# 66% of the canvas, so the mark stays well inside that safe zone.
save(render(1024, 0.44, CREAM), 'adaptive-icon.png')
# Android 13+ themed icon: single-colour silhouette, same safe zone.
save(render(1024, 0.44, '#FFFFFF'), 'adaptive-icon-monochrome.png')
# Splash: transparent mark, shown centred on the theme background.
save(render(1024, 0.90, FOREST), 'splash-icon.png')
save(render(1024, 0.90, MINT), 'splash-icon-dark.png')
# Web favicon.
save(render(48, 0.72, CREAM, bg=FOREST), 'favicon.png')

print(f'colours: forest {FOREST}, cream {CREAM}, mint {MINT}, night {NIGHT}')

# app.json can't import the theme, so check its colours still match the tokens.
import json
cfg = json.loads(read('app.json'))['expo']
splash = next(p[1] for p in cfg['plugins'] if isinstance(p, list) and p[0] == 'expo-splash-screen')
expected = {
    'splash backgroundColor': (splash['backgroundColor'], CREAM),
    'splash dark backgroundColor': (splash['dark']['backgroundColor'], NIGHT),
    'android adaptiveIcon backgroundColor': (cfg['android']['adaptiveIcon']['backgroundColor'], FOREST),
}
bad = [f'{k}: app.json has {got}, theme has {want}' for k, (got, want) in expected.items() if got.upper() != want.upper()]
print('app.json colours match the theme' if not bad else 'MISMATCH:\n  ' + '\n  '.join(bad))

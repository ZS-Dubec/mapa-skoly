#!/usr/bin/env python3
"""Z originálních fotek vytvoří WebP: plnou (4096 px) a mobilní (2048 px, přípona _mobile).
Použití: python3 tools/optimize-photos.py   (originály dejte do assets/photos/originals/, vyžaduje pillow)"""
import os
from PIL import Image
SRC, OUT = 'assets/photos/originals', 'assets/photos'
for name in sorted(os.listdir(SRC)) if os.path.isdir(SRC) else []:
    base, ext = os.path.splitext(name)
    if ext.lower() not in ('.jpg', '.jpeg', '.png', '.tif', '.tiff'):
        continue
    im = Image.open(os.path.join(SRC, name)).convert('RGB')
    if abs(im.width / im.height - 2) > 0.02:
        print(f'POZOR: {name} nemá poměr stran 2:1 ({im.width}x{im.height})')
    for width, suffix, q in ((4096, '', 80), (2048, '_mobile', 75)):
        w = min(width, im.width)
        out = os.path.join(OUT, f'{base}{suffix}.webp')
        im.resize((w, round(w * im.height / im.width)), Image.LANCZOS).save(out, 'WEBP', quality=q, method=6)
        print(f'{out}: {os.path.getsize(out) // 1024} kB')

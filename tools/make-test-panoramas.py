#!/usr/bin/env python3
"""
Vygeneruje lokální TESTOVACÍ panoramata (equirectangular 2:1) do assets/photos/.
Jsou to jednoduché 3D místnosti (podlaha, strop, stěny, dveře) vykreslené paprsky,
aby šipky v panoramatu ukazovaly přesně na dveře. Slouží jen do doby, než nahrajete
skutečné fotky školy. Použití:  python3 tools/make-test-panoramas.py
Vyžaduje: pip install pillow numpy
"""
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'photos')
W, H = 4096, 2048          # velikost panoramatu
EYE = 1.6                  # výška očí v metrech


def font(size):
    for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
              '/Library/Fonts/Arial Bold.ttf', 'C:/Windows/Fonts/arialbd.ttf'):
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def door_texture(label, color, size=(512, 1024)):
    im = Image.new('RGB', size, color)
    d = ImageDraw.Draw(im)
    d.rectangle([14, 14, size[0] - 14, size[1] - 14], outline=(255, 255, 255), width=10)
    d.rectangle([40, 40, size[0] - 40, 330], outline=(255, 255, 255), width=6)
    d.ellipse([size[0] - 110, size[1] // 2, size[0] - 70, size[1] // 2 + 40], fill=(240, 220, 120))
    f = font(54)
    d.text((size[0] // 2, 190), label, fill=(255, 255, 255), font=f, anchor='mm')
    return np.asarray(im, dtype=np.uint8)


def render_room(path, width, length, height, wall, doors, title):
    """doors = [(yaw_ve_stupních, 'popisek', (r,g,b)), ...]  yaw 0 = stěna před kamerou (+z)."""
    xs = (np.arange(W) + 0.5) / W * 360.0 - 180.0          # yaw -180..180
    ys = 90.0 - (np.arange(H) + 0.5) / H * 180.0           # pitch 90..-90
    yaw, pitch = np.meshgrid(np.radians(xs), np.radians(ys))
    dx = np.cos(pitch) * np.sin(yaw)    # yaw 0 = +z, kladný yaw = doprava (+x)
    dy = np.sin(pitch)
    dz = np.cos(pitch) * np.cos(yaw)
    hw, hl = width / 2.0, length / 2.0
    big = 1e9
    with np.errstate(divide='ignore', invalid='ignore'):
        tx = np.where(dx > 0, (hw - 0) / dx, np.where(dx < 0, (-hw) / dx, big))
        tz = np.where(dz > 0, hl / dz, np.where(dz < 0, -hl / dz, big))
        ty = np.where(dy > 0, (height - EYE) / dy, np.where(dy < 0, (-EYE) / dy, big))
    t = np.minimum(np.minimum(tx, tz), ty)
    hx, hy, hz = dx * t, EYE + dy * t, dz * t
    img = np.zeros((H, W, 3), dtype=np.float32)

    # podlaha: šachovnice
    floor = (ty <= np.minimum(tx, tz)) & (dy < 0)
    chk = ((np.floor(hx / 0.6) + np.floor(hz / 0.6)) % 2).astype(np.float32)
    img[floor] = (np.where(chk[..., None] > 0, [150, 150, 158], [118, 120, 130]))[floor]
    # strop: světlé panely
    ceil = (ty <= np.minimum(tx, tz)) & (dy > 0)
    cc = ((np.floor(hx / 1.2) + np.floor(hz / 1.2)) % 2).astype(np.float32)
    img[ceil] = (np.where(cc[..., None] > 0, [245, 245, 240], [225, 225, 222]))[ceil]
    # stěny
    wallmask = ~(floor | ceil)
    shade = np.clip(1.0 - 0.18 * (hy - EYE) / height, 0.6, 1.0)
    base = np.array(wall, dtype=np.float32)
    img[wallmask] = (base[None, None, :] * shade[..., None])[wallmask]
    # lišta (sokl) u podlahy
    sokl = wallmask & (hy < 0.15)
    img[sokl] = [70, 70, 78]

    # dveře: textura na stěně, kam míří yaw
    for (dyaw, label, color) in doors:
        tex = door_texture(label, color)
        th, tw = tex.shape[:2]
        # směr středu dveří
        ang = math.radians(dyaw)
        cx, cz = math.sin(ang), math.cos(ang)
        # průsečík středního paprsku se stěnou
        tt = min((hw / abs(cx)) if abs(cx) > 1e-9 else big, (hl / abs(cz)) if abs(cz) > 1e-9 else big)
        px, pz = cx * tt, cz * tt
        on_x_wall = abs(abs(px) - hw) < 1e-6
        door_w, door_h = 1.1, 2.1
        # Souřadnice "doprava" při pohledu na danou stěnu zevnitř (aby se text nezrcadlil):
        #   stěna +z: doprava = +x, stěna -z: -x, stěna +x: -z, stěna -x: +z
        if on_x_wall:
            u = -hz if px > 0 else hz
            center_u = -pz if px > 0 else pz
        else:
            u = hx if pz > 0 else -hx
            center_u = px if pz > 0 else -px
        sel = wallmask & ((np.abs(hx) > hw - 1e-3) if on_x_wall else (np.abs(hz) > hl - 1e-3))
        if on_x_wall:
            sel &= (np.sign(hx) == np.sign(px))
        else:
            sel &= (np.sign(hz) == np.sign(pz))
        dist = math.hypot(px, pz)
        pitch_deg = math.degrees(math.atan2(door_h / 2 - EYE, dist))
        print(f'   dveře "{label}": yaw {dyaw}, pitch {pitch_deg:.1f}')
        sel &= (np.abs(u - center_u) < door_w / 2) & (hy > 0) & (hy < door_h)
        uu = ((u - center_u) / door_w + 0.5)
        vv = 1.0 - hy / door_h
        ix = np.clip((uu * (tw - 1)).astype(int), 0, tw - 1)
        iy = np.clip((vv * (th - 1)).astype(int), 0, th - 1)
        img[sel] = tex[iy, ix][sel]

    out = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(out)
    f = font(64)
    for k in range(4):                                       # název místnosti do 4 směrů
        x = int((k * 90 + 45 + 180) % 360 / 360 * W)
        d.text((x, int(H * 0.30)), title, fill=(30, 41, 59), font=f, anchor='mm')
    out.save(path, 'JPEG', quality=82, optimize=True)
    print('OK', os.path.relpath(path), f'{os.path.getsize(path) / 1024:.0f} kB')


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    # yaw dveří = yaw šipky v scenes.json (aby šipka ležela přesně na dveřích)
    render_room(os.path.join(OUT, 'test_vchod.jpg'), 6, 8, 3.2, (205, 190, 160),
                [(0, 'CHODBA', (160, 82, 45))], 'Test 1: Hlavní vchod')
    render_room(os.path.join(OUT, 'test_chodba.jpg'), 4, 10, 3.2, (170, 200, 190),
                [(0, 'VCHOD', (160, 82, 45)), (120, 'UČEBNA', (70, 110, 170))], 'Test 2: Hlavní chodba')

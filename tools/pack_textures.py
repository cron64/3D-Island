"""Empaqueta las texturas originales (assets-src/textures) en el formato que usa el runtime.

Por cada set PBR genera en public/textures/<ruta>/:
  diff.jpg    albedo  (sRGB)                 calidad 88
  nor_gl.jpg  normal OpenGL (lineal)         calidad 92
  arm.jpg     R = AO, G = roughness, B = height/displacement (lineal)
  opacity.jpg (solo si existe en el set)
Los originales no se modifican. Uso:  python tools/pack_textures.py
"""
import os, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets-src', 'textures')
DST = os.path.join(ROOT, 'public', 'textures')

def L(path, size):
    if not os.path.exists(path):
        return Image.new('L', size, 255)
    return Image.open(path).convert('L').resize(size, Image.LANCZOS)

# originales conservados pero no usados en runtime
EXCLUDE = {'island/sand/sand_01'}

for dirpath, _, files in os.walk(SRC):
    if 'diff.jpg' not in files:
        continue
    rel = os.path.relpath(dirpath, SRC)
    if rel.replace(os.sep, '/') in EXCLUDE:
        continue
    out = os.path.join(DST, rel)
    os.makedirs(out, exist_ok=True)
    diff = Image.open(os.path.join(dirpath, 'diff.jpg')).convert('RGB')
    size = diff.size
    diff.save(os.path.join(out, 'diff.jpg'), quality=88)
    Image.open(os.path.join(dirpath, 'nor_gl.jpg')).convert('RGB').resize(size).save(
        os.path.join(out, 'nor_gl.jpg'), quality=92)
    ao = L(os.path.join(dirpath, 'ao.jpg'), size)
    rough = L(os.path.join(dirpath, 'rough.jpg'), size)
    disp = L(os.path.join(dirpath, 'disp.jpg'), size)
    Image.merge('RGB', (ao, rough, disp)).save(os.path.join(out, 'arm.jpg'), quality=90)
    if 'opacity.jpg' in files:
        L(os.path.join(dirpath, 'opacity.jpg'), size).save(os.path.join(out, 'opacity.jpg'), quality=92)
    print('packed', rel, size)

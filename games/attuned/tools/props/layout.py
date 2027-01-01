"""Shared by the atlas painter and the Blender build: where each surface lies in the atlas."""
import math

SIZE = 1024
PAD = 3

# name: (x, y, width, height in pixels, metres covered across, metres covered up)
CELLS = {
    'masonry': (0, 0, 512, 512, 4.0, 4.0),
    'stone': (512, 0, 256, 256, 2.0, 2.0),
    'rock': (768, 0, 256, 256, 2.5, 2.5),
    'moss': (512, 256, 256, 256, 2.5, 2.5),
    'capstone': (768, 256, 256, 256, 2.0, 2.0),
    'waystone': (0, 512, 256, 256, 1.4, 2.4),
    'wood': (256, 512, 256, 256, 2.0, 2.0),
    'bark': (512, 512, 256, 256, 1.2, 1.2),
    'canvas': (768, 512, 256, 256, 3.0, 3.0),
    'banner': (0, 768, 128, 256, 2.9, 6.0),
    'crimson': (128, 768, 128, 128, 1.5, 1.5),
    'rope': (128, 896, 128, 128, 0.5, 0.5),
    'iron': (512, 768, 128, 128, 1.0, 1.0),
    'rust': (640, 768, 128, 128, 1.0, 1.0),
    'bronze': (512, 896, 128, 128, 0.8, 0.8),
    'ash': (640, 896, 128, 128, 1.0, 1.0),
    'glow': (768, 768, 128, 128, 1.0, 1.0),
    'patch': (768, 896, 128, 128, 1.0, 1.0),
}

# The waystone glyph in metres, x to the right and z up, on the flat front face.
GLYPH_CENTRE_Z = 1.42
STONE_HALF_WIDTH = CELLS['waystone'][4] / 2


def glyph_lines():
    spiral = []
    for i in range(49):
        t = i / 48
        a = math.pi * 0.5 + t * math.pi * 4.0
        r = 0.31 - 0.26 * t
        spiral.append((r * math.cos(a), GLYPH_CENTRE_Z + r * math.sin(a)))
    stem = [(0.0, GLYPH_CENTRE_Z - 0.40), (0.0, 0.42)]
    bars = [[(-0.13, z), (0.13, z + 0.05)] for z in (0.55, 0.70, 0.85)]
    crown = [(-0.14, 1.86), (0.0, 2.02), (0.14, 1.86)]
    return [spiral, stem, *bars, crown]

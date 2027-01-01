"""Pictures: Unity masks to glTF ORM, resizing that keeps cut-out hair dense, the atlas of the merged levels."""
import io

import numpy as np
from PIL import Image

QUALITY = {'base': 85, 'orm': 80, 'normal': 90, 'emission': 80}


def to_orm(mask):
    """R metal, G occlusion, A smoothness becomes R occlusion, G roughness, B metal."""
    m = np.asarray(mask.convert('RGBA'))
    return Image.fromarray(np.dstack([m[..., 1], 255 - m[..., 3], m[..., 0]]))


def shrink(image, size):
    if image.width == size:
        return image
    if image.mode != 'RGBA':
        return image.resize((size, size), Image.LANCZOS)
    # A smaller cut-out loses its thin tips. The alpha is raised until as much passes the test as before.
    colour = image.convert('RGB').resize((size, size), Image.LANCZOS)
    alpha = np.asarray(image.getchannel('A'), np.float32) / 255
    wanted = (alpha > 0.5).mean()
    small = np.asarray(image.getchannel('A').resize((size, size), Image.BOX), np.float32) / 255
    cut = np.quantile(small, 1 - wanted) if 0 < wanted < 1 else 0.5
    small = np.clip(small * 0.5 / max(cut, 0.05), 0, 1)
    colour.putalpha(Image.fromarray((small * 255).astype(np.uint8)))
    return colour


def cells(images, size=1024, count=2):
    """Puts square pictures into the cells of an atlas; cell 0 is at the lower left, as UVs count."""
    cell, margin = size // count, 4 * size // 1024   # the same margin as lib.mesh.to_cell
    inner = cell - 2 * margin
    mode = 'RGBA' if any(i.mode == 'RGBA' for i in images) else 'RGB'
    sheet = Image.new(mode, (size, size), (128, 128, 128, 255) if mode == 'RGBA' else (128, 128, 128))
    for n, image in enumerate(images):
        tile = np.asarray(shrink(image, inner).convert(mode))
        tile = np.pad(tile, ((margin, margin), (margin, margin), (0, 0)), 'edge')
        sheet.paste(Image.fromarray(tile), ((n % count) * cell, size - (n // count + 1) * cell))
    return sheet


def webp(image, kind):
    buffer = io.BytesIO()
    if kind == 'lossless':
        image.save(buffer, 'WEBP', lossless=True, quality=100, method=6)
    else:
        image.save(buffer, 'WEBP', quality=QUALITY[kind], method=6)
    return buffer.getvalue()

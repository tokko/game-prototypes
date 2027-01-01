"""Puts the pictures into the raw GLB levels of a party character and writes them to assets/chars."""
import os

from PIL import Image

from lib.glb import Glb
from lib.maps import cells, shrink, to_orm, webp
from party_kinds import PARTY
from paths import CHARS, SORCERERS

SOURCE = {'base': 'BaseColor', 'orm': 'Mask', 'normal': 'Normal'}


def picture(row, part, kind_of_map):
    name = {'emission': 'Emission', **SOURCE}[kind_of_map]
    image = Image.open(f'{SORCERERS}/{row["tex"].format(map=row["maps"][part], type=name)}')
    return to_orm(image) if kind_of_map == 'orm' else image


def pack(kind, raw):
    row = PARTY[kind]
    os.makedirs(CHARS, exist_ok=True)
    full = Glb(f'{raw}/{kind}.L0.raw.glb')
    for part in row['parts']:
        maps = {}
        for k in SOURCE:
            maps[k] = full.add_picture(webp(shrink(picture(row, part, k), 1024), k), f'{kind}_{part}_{k}')
        if part in row['emissive']:
            maps['emission'] = full.add_picture(webp(shrink(picture(row, part, 'emission').convert('RGB'), 512),
                                                     'emission'), f'{kind}_{part}_emission')
        full.set_material(f'{kind}_{part}', maps, mask=part in row['cards'])
    full.save(f'{CHARS}/{kind}.L0.glb')

    low = Glb(f'{raw}/{kind}.L1.raw.glb')
    maps = {}
    for k in SOURCE:
        maps[k] = low.add_picture(webp(cells([picture(row, p, k) for p in row['parts']]), k), f'{kind}_all_{k}')
    if row['emissive']:
        dark = Image.new('RGB', (64, 64))
        tiles = [picture(row, p, 'emission').convert('RGB') if p in row['emissive'] else dark for p in row['parts']]
        maps['emission'] = low.add_picture(webp(cells(tiles, size=512), 'emission'), f'{kind}_all_emission')
    low.set_material(f'{kind}_all', maps, mask=bool(row['cards']))
    low.save(f'{CHARS}/{kind}.L1.glb')

    last = Glb(f'{raw}/{kind}.L2.raw.glb')
    last.set_material(f'{kind}_all', {}, mask=bool(row['cards']))
    last.save(f'{CHARS}/{kind}.L2.glb')

"""Reading and writing GLB files without Blender: nodes, rest pose, pictures and materials."""
import json
import struct


class Glb:
    def __init__(self, path):
        data = open(path, 'rb').read()
        size = struct.unpack_from('<I', data, 12)[0]
        self.json = json.loads(data[20:20 + size])
        self.bin = bytearray(data[28 + size:]) if len(data) > 28 + size else bytearray()

    def add_picture(self, data, name):
        """Appends a WebP file and returns the index of a texture that uses it."""
        while len(self.bin) % 4:
            self.bin.append(0)
        views = self.json.setdefault('bufferViews', [])
        views.append({'buffer': 0, 'byteOffset': len(self.bin), 'byteLength': len(data)})
        self.bin += data
        images = self.json.setdefault('images', [])
        images.append({'bufferView': len(views) - 1, 'mimeType': 'image/webp', 'name': name})
        self.json.setdefault('samplers', [{'magFilter': 9729, 'minFilter': 9987}])
        textures = self.json.setdefault('textures', [])
        textures.append({'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': len(images) - 1}}})
        for key in ('extensionsUsed', 'extensionsRequired'):
            if 'EXT_texture_webp' not in self.json.setdefault(key, []):
                self.json[key].append('EXT_texture_webp')
        return len(textures) - 1

    def set_material(self, name, maps, mask=False, two_sided=False):
        """maps: {'base' | 'orm' | 'normal' | 'emission': (texture index)}"""
        material = next(m for m in self.json['materials'] if m['name'] == name)
        pbr = {'metallicFactor': 1.0 if 'orm' in maps else 0.0, 'roughnessFactor': 1.0}
        if 'base' in maps:
            pbr['baseColorTexture'] = {'index': maps['base']}
        if 'orm' in maps:
            pbr['metallicRoughnessTexture'] = {'index': maps['orm']}
            material['occlusionTexture'] = {'index': maps['orm']}
        if 'normal' in maps:
            material['normalTexture'] = {'index': maps['normal']}
        if 'emission' in maps:
            material['emissiveTexture'] = {'index': maps['emission']}
            material['emissiveFactor'] = [1, 1, 1]
        material['pbrMetallicRoughness'] = pbr
        material['doubleSided'] = two_sided
        if mask:
            material['alphaMode'] = 'MASK'
            material['alphaCutoff'] = 0.5

    def save(self, path):
        while len(self.bin) % 4:
            self.bin.append(0)
        self.json['buffers'] = [{'byteLength': len(self.bin)}]
        text = json.dumps(self.json, separators=(',', ':')).encode()
        text += b' ' * (-len(text) % 4)
        with open(path, 'wb') as f:
            f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(self.bin)))
            f.write(struct.pack('<I4s', len(text), b'JSON') + text)
            f.write(struct.pack('<I4s', len(self.bin), b'BIN\0') + self.bin)

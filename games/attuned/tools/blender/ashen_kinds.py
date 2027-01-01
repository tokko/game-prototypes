"""One row per type of the Ashen. No Blender import here: the painter reads it too.

parts:   object in the source file -> {'group': body or gear, 'to': triangles kept in E0 (optional),
         'dye': {texel kind: material class}} or, without a picture, {'cls': one class for all of it,
         'keep': (least and greatest x, least and greatest height) of what is not hidden inside other parts}
drop:    prefixes of bones of the source that the character does not have
shape:   bone -> scale (x, length, z) for other proportions; it becomes the rest pose
palm:    how much further from the wrist the grip is than in a hand of the source
grow:    bone prefix -> scale of what hangs on it, for the thick hands and feet of the painted style
weapons: socket bone -> node of weapons.glb; `worn` pieces are part of the gear at every level
chest:   exports how far each point is from the chest, for the front of a shift
scaled_weapons: quiver and the bow in E2 have the scale of the body, not their real size
split:   thin the pieces of the weapon out one by one, so that a block survives next to a chain
importance: start of a piece's name -> its share of the triangles against the others in E1 and E2
levels:  triangles of body, gear and (in E2) weapon; size in metres of loose bits to drop; share of fur tufts to keep;
         `without`: starts of the names of pieces that are left out whole
focus:   where the socket Focus sits in the space of the weapon

DENSITY: material class -> texture density against the rest
OUTLINE: the outermost points of a weapon in its own space (+Y up the shaft, +Z towards the target), for the floor of
         the solver
SHARED:  the types that play the reactions of ashen.clips; none of their weapons may go through the ground there
"""
import math

OUTLINE = {
    'Axe': [(0, -0.29, 0), (0, 0.52, 0), (0, 0.575, 0.16), (0, 0.41, 0.22), (0, 0.19, 0.16)],
    'Shield': [(0.40 * math.sin(a), 0.40 * math.cos(a), 0.04) for a in (k * math.pi / 6 for k in range(12))],
    'Bow': [(0, 0.81, -0.15), (0, 0.55, -0.074), (0, 0, 0.03), (0, -0.55, -0.074), (0, -0.81, -0.15)],
    'HexStaff': [(0, -1.08, 0), (0, 0.86, 0), (0.12, 0.565, 0), (-0.12, 0.565, 0), (0, 0.565, 0.12), (0, 0.565, -0.12)],
    'Maul': [(x, y, z) for x in (-0.14, 0.14) for y, z in ((0.62, -0.36), (0.62, 0.20), (0.76, 0.34), (0.95, 0.34), (1.09, 0.20), (1.09, -0.34))]
    + [(0, 1.19, 0), (0, -0.73, 0)],
    'CarvingStaff': [(0, -1.05, 0), (0, 1.31, 0), (0.11, 0.80, 0), (-0.11, 0.80, 0)],
    'SornStaff': [(0, -1.39, 0), (0.08, 1.23, 0), (-0.08, 1.23, 0), (0.15, 0.98, 0), (-0.15, 0.98, 0)],
}
SHARED = ('reaver', 'bowman', 'hexer')

DENSITY = {'void': 0.4, 'plank': 1.4, 'iron': 1.15, 'pale': 1.0, 'stone': 0.6}

ASHEN = {
    'reaver': {
        'source': 'Male_Peasant',
        'scale': 1.0,
        'height': 1.8,
        'parts': {
            'Male_Peasant_Arms': {'group': 'body', 'to': 4000, 'dye': {'metal': 'iron', 'light': 'leather', 'rest': 'soot'}},
            'Male_Peasant_Body': {'group': 'body', 'dye': {'metal': 'iron', 'light': 'leather', 'rest': 'soot'}},
            'Male_Peasant_Feet': {'group': 'body', 'to': 2200, 'dye': {'metal': 'iron', 'light': 'leather', 'rest': 'leather'}},
            'Male_Peasant_Legs': {'group': 'body', 'dye': {'metal': 'iron', 'light': 'soot', 'rest': 'soot'}},
        },
        'grow': {'hand_': 1.12, 'foot_': 1.08},
        'weapons': {'Weapon': 'Axe', 'Shield': 'Shield'},
        'focus': (0, 0.41, 0.19),
        'importance': {'helm': 2.4, 'dark': 0.5, 'Male_Peasant_Feet': 0.8},
        'levels': {'E1': {'body': 2900, 'gear': 3100, 'small': 0.02, 'tufts': 0.6},
                   'E2': {'body': 900, 'gear': 1280, 'weapon': 320, 'small': 0.07, 'tufts': 0.3}},
    },
    'bowman': {
        'source': 'Male_Ranger',
        'scale': 0.97,
        'height': 1.75,
        'parts': {
            'Male_Ranger_Arms': {'group': 'body', 'to': 3400, 'dye': {'metal': 'iron', 'green': 'soot', 'rest': 'leather'}},
            'Male_Ranger_Arms_Bracer': {'group': 'body', 'to': 1500, 'dye': {'metal': 'iron', 'rest': 'leather'}},
            'Male_Ranger_Body': {'group': 'body', 'to': 2600, 'dye': {'metal': 'iron', 'green': 'ash', 'rest': 'leather'}},
            'Male_Ranger_Feet_Boots': {'group': 'body', 'to': 2800, 'dye': {'metal': 'iron', 'rest': 'leather'}},
            'Male_Ranger_Legs': {'group': 'body', 'dye': {'metal': 'iron', 'green': 'soot', 'rest': 'soot'}},
            'Male_Ranger_Head_Hood': {'group': 'gear', 'dye': {'green': 'soot', 'rest': 'soot'}},
        },
        'grow': {'hand_': 1.08},
        'weapons': {'Weapon': 'Bow'},
        'scaled_weapons': True,
        'worn': {'Quiver': 'spine_03'},
        'importance': {'Male_Ranger_Head_Hood': 1.5, 'case': 0.6},
        'levels': {'E1': {'body': 3000, 'gear': 3000, 'small': 0.03, 'tufts': 1},
                   'E2': {'body': 1100, 'gear': 1250, 'weapon': 150, 'small': 0.07, 'tufts': 1}},
    },
    'hexer': {
        'source': 'Female_Ranger',
        'scale': 1.0,
        'height': 1.8,
        'parts': {
            'Female_Ranger_Arms': {'group': 'body', 'to': 3600, 'dye': {'metal': 'iron', 'green': 'soot', 'rest': 'leather'}},
            'Female_Ranger_Body': {'group': 'body', 'to': 2600, 'dye': {'metal': 'iron', 'green': 'soot', 'rest': 'leather'}},
            'Female_Ranger_Feet': {'group': 'body', 'to': 2600, 'dye': {'metal': 'iron', 'rest': 'leather'}},
            'Female_Ranger_Legs': {'group': 'body', 'dye': {'metal': 'iron', 'green': 'soot', 'rest': 'soot'}},
            'Female_Ranger_Head_Hood': {'group': 'gear', 'dye': {'green': 'soot', 'rest': 'soot'}},
        },
        'grow': {'hand_': 1.12},
        'weapons': {'Weapon': 'HexStaff'},
        'focus': (0, 0.565, 0),
        'importance': {'Female_Ranger_Head_Hood': 1.4, 'slit': 9.0, 'mask': 1.5, 'Female_Ranger_Body': 0.6},
        'levels': {'E1': {'body': 2700, 'gear': 3300, 'small': 0.03, 'tufts': 1},
                   'E2': {'body': 900, 'gear': 1200, 'weapon': 400, 'small': 0.07, 'tufts': 1}},
    },
    'brute': {
        'source': 'Male_Peasant',
        'scale': 1.38,
        'height': 2.5,
        'shape': {'spine_01': (1.14, 1, 1.16), 'spine_02': (1.28, 1, 1.32), 'spine_03': (1.38, 1, 1.40), 'neck_01': (1.2, 0.3, 1.2),
                  'clavicle_l': (1, 1.3, 1), 'clavicle_r': (1, 1.3, 1), 'upperarm_l': (1.40, 1.25, 1.40), 'upperarm_r': (1.40, 1.25, 1.40),
                  'lowerarm_l': (1.50, 1.25, 1.50), 'lowerarm_r': (1.50, 1.25, 1.50), 'hand_l': (1.38,) * 3, 'hand_r': (1.38,) * 3,
                  'thigh_l': (1.16, 0.9, 1.16), 'thigh_r': (1.16, 0.9, 1.16), 'calf_l': (1.18, 0.9, 1.18), 'calf_r': (1.18, 0.9, 1.18),
                  'foot_l': (1.16,) * 3, 'foot_r': (1.16,) * 3},
        'palm': 1.38,
        'parts': {
            'Male_Peasant_Arms': {'group': 'body', 'to': 3150, 'dye': {'metal': 'iron', 'light': 'leather', 'rest': 'soot'}},
            'Male_Peasant_Body': {'group': 'body', 'to': 2600, 'dye': {'metal': 'iron', 'rest': 'soot'}},
            'Male_Peasant_Feet': {'group': 'body', 'to': 1900, 'dye': {'metal': 'iron', 'light': 'leather', 'rest': 'leather'}},
            'Male_Peasant_Legs': {'group': 'body', 'dye': {'metal': 'iron', 'light': 'soot', 'rest': 'soot'}},
        },
        'grow': {},
        'weapons': {'Weapon': 'Maul'},
        'split': True,
        'focus': (0, 0.86, 0.36),
        'importance': {'helm': 2.0, 'dark': 0.5, 'lame': 1.4, 'emblem': 1.6, 'Male_Peasant_Feet': 0.7,
                       'slab': 9, 'haft': 2, 'chain': 0.4},
        'levels': {'E1': {'body': 2600, 'gear': 3340, 'small': 0.02, 'tufts': 0.6},
                   'E2': {'body': 760, 'gear': 1200, 'weapon': 420, 'small': 0.11, 'tufts': 0.3, 'without': ('stud', 'chain', 'boss')}},
    },
    'ritualist': {
        'source': 'Male_Ranger',
        'scale': 1.05,
        'height': 1.9,
        'parts': {
            'Male_Ranger_Arms': {'group': 'body', 'to': 3000, 'dye': {'metal': 'iron', 'green': 'soot', 'rest': 'leather'}},
            'Male_Ranger_Body': {'group': 'body', 'to': 2000, 'dye': {'metal': 'iron', 'green': 'soot', 'rest': 'soot'}},
            'Male_Ranger_Feet_Boots': {'group': 'body', 'to': 1700, 'dye': {'metal': 'iron', 'rest': 'leather'}},
            'Male_Ranger_Legs': {'group': 'body', 'to': 600, 'dye': {'metal': 'iron', 'green': 'soot', 'rest': 'soot'}},
            'Male_Ranger_Head_Hood': {'group': 'gear', 'dye': {'green': 'soot', 'rest': 'soot'}},
        },
        'grow': {'hand_': 1.12},
        'weapons': {'Weapon': 'CarvingStaff'},
        'split': True,
        'focus': (0, 0.80, 0),
        'importance': {'Male_Ranger_Head_Hood': 1.4, 'slit': 9, 'mask': 1.5, 'ring': 9, 'spike': 0.5, 'sleeve': 1.4, 'orb': 2, 'blade': 3},
        'levels': {'E1': {'body': 2300, 'gear': 3610, 'small': 0.03, 'tufts': 1},
                   'E2': {'body': 620, 'gear': 1420, 'weapon': 240, 'small': 0.055, 'tufts': 1}},
    },
    'magister': {
        'source': 'Heroine',
        'scale': 1.27,        # his thighs are thin trousers (gear): the body's own would come through the robes in a long stride
        'height': 2.3,
        'drop': ('robe_',),
        'shape': {'pelvis': (0.86, 1, 0.90), 'spine_01': (0.92, 1, 0.95), 'spine_02': (0.98, 1, 0.92), 'clavicle_l': (1, 1.147, 1), 'clavicle_r': (1, 1.147, 1),
                  'upperarm_l': (0.92, 1, 0.92), 'upperarm_r': (0.92, 1, 0.92), 'lowerarm_l': (0.94, 1.05, 0.94), 'lowerarm_r': (0.94, 1.05, 0.94),
                  'thigh_l': (0.78, 1, 0.84), 'thigh_r': (0.78, 1, 0.84)},
        'parts': {
            'Superhero_Female': {'group': 'body', 'cls': 'soot', 'to': 2400, 'keep': (-0.36, 0.36, 0.99, 1.80)},
            'Gauntlet_l': {'group': 'body', 'cls': 'iron', 'to': 1500},
            'Gauntlet_r': {'group': 'body', 'cls': 'iron', 'to': 1500},
            'Boot_l': {'group': 'body', 'cls': 'leather', 'to': 500, 'keep': (-0.3, 0.3, -0.1, 0.46)},
            'Boot_r': {'group': 'body', 'cls': 'leather', 'to': 500, 'keep': (-0.3, 0.3, -0.1, 0.46)},
        },
        'grow': {'hand_': 1.10},
        'weapons': {'Weapon': 'SornStaff'},
        'split': True,
        'chest': True,
        'focus': (0, 0.945, 0),
        'importance': {'mask': 1.5, 'eye': 9, 'socket': 3, 'horn': 4, 'circlet': 1.5, 'slot': 0.2, 'thorn': 0.5, 'collar': 1.6, 'shoe': 0.6, 'under': 0.7, 'seat': 2, 'trousers': 1.8, 'Boot': 1.7, 'sleeve': 1.7, 'mantle': 2.0, 'belt': 1.8},
        'levels': {'E1': {'body': 2100, 'gear': 3630, 'small': 0.03, 'tufts': 1},
                   'E2': {'body': 380, 'gear': 1405, 'weapon': 200, 'small': 0.055, 'tufts': 1}},
    },
}

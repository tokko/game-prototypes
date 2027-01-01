"""One row per party character: source file, parts, levels of detail.

`parts` maps the contract's part name to the object in the source file, in the order of the atlas cells.
A level gives triangles for a collapsed part (by region for the body), or a share of the hair cards.
`sockets` adds bones the source lacks: name: (parent, how far along it). `motion` are the options of the solver: `hock` for legs on their toes, and what touches the ground (motion/solve.py).
"""

REGIONS = {
    'head': ['Head', 'Jaw', 'Eye_', 'Ear_'],
    'hands': ['Hand_', 'Index', 'Middle', 'Ring', 'Little', 'Thumb'],
    'feet': ['Foot_', 'Toes_'],
}

PARTY = {
    'wolf': {
        'blend': 'werewolf/Werewolf.blend',
        'motion': {'hock': 70, 'fingers': 'claw', 'tip': 0.12, 'elbow': 0.08, 'paw': 0.14, 'sole': (0, 0.26)},
        'tex': 'werewolf/tex/Werewolf_{map}_{type}.png',
        'rig': 'Werewolf_Rig',
        'parts': {'body': 'Werewolf_Body', 'hair': 'Werewolf_Hair', 'outfit': 'Werewolf_Outfit'},
        'maps': {'body': 'Skin', 'hair': 'Hair', 'outfit': 'Outfit'},
        'cards': ['hair'],
        'emissive': [],
        'levels': {
            'L1': {'body': {'head': 4400, 'hands': 3000, 'feet': 1700, 'rest': 5100}, 'hair': {'share': 0.45}, 'outfit': 6000},
            'L2': {'body': {'head': 1700, 'hands': 1100, 'feet': 700, 'rest': 2400}, 'hair': {'share': 0.42, 'rows': 2}, 'outfit': 2500},
        },
        'mane': (1.75, 2.25),
        'chest': True,
        'coat': True,
    },
    'minotaur': {
        'blend': 'minotaur/Minotaur.blend',
        'motion': {'hock': 70, 'paw': 0.11, 'sole': (0, 0.15), 'elbow': 0.09},
        'tex': 'minotaur/tex/Minotaur_{map}_{type}.png',
        'rig': 'Minotaur_Rig',
        'parts': {'body': 'Minotaur_Body', 'hair': 'Minotaur_Hair', 'outfit': 'Minotaur_Outfit'},
        'maps': {'body': 'Skin', 'hair': 'Hair', 'outfit': 'Outfit'},
        'cards': ['hair'],
        'emissive': ['body', 'outfit'],
        'levels': {
            'L1': {'body': {'head': 4000, 'hands': 2700, 'feet': 1200, 'rest': 5300}, 'hair': {'share': 0.36}, 'outfit': 7200},
            'L2': {'body': {'head': 1500, 'hands': 1000, 'feet': 500, 'rest': 2400}, 'hair': {'share': 0.32, 'rows': 2}, 'outfit': 2900},
        },
        'mane': None,
        'chest': False,
        'coat': False,
    },
    'naga': {
        'blend': 'naga/Naga.blend',
        'motion': {'fingers': 'claw', 'tip': 0.08},
        'tex': 'naga/tex/Naga_{map}_{type}.png',
        'rig': 'Naga_Rig',
        'sockets': {'Censer': ('CharmCenser2', 0.5), 'Tail_Tip': ('Tail_26', 1)},
        'parts': {'body': 'Naga_Body', 'outfit': 'Naga_Outfit', 'tail': 'Naga_Tail'},
        'maps': {'body': 'Skin', 'outfit': 'Outfit', 'tail': 'Tail'},
        'cards': [],
        'emissive': [],
        'levels': {
            'L1': {'body': {'head': 4000, 'hands': 2700, 'rest': 6800}, 'outfit': 9000, 'tail': 3500},
            'L2': {'body': {'head': 1500, 'hands': 1000, 'rest': 3000}, 'outfit': 3500, 'tail': 1500},
        },
        'mane': None,
        'chest': False,
        'coat': False,
    },
}

"""Materials of the Ashen: four painted values each, from dark to light, with roughness and metal (VISUAL.md 9.1)."""

RAMPS = {
    #          shadow     body       light      edge       rough metal
    'soot':    ('#1C191D', '#2F2A2F', '#453E43', '#5F565A', 0.92, 0.0),
    'ash':     ('#2E2A2A', '#47413F', '#605954', '#7C746D', 0.94, 0.0),
    'leather': ('#211919', '#382A28', '#51403A', '#6E5A50', 0.80, 0.0),
    'iron':    ('#222127', '#3A393F', '#56555B', '#85838A', 0.48, 0.7),
    'crimson': ('#330E17', '#53141F', '#721A26', '#8E1F2B', 0.90, 0.0),
    'fur':     ('#4B4441', '#7B726B', '#A69C90', '#D2C9B8', 0.96, 0.0),
    'bone':    ('#6B6255', '#938877', '#B5AB97', '#D6CDB9', 0.85, 0.0),
    'wood':    ('#2C201D', '#49342A', '#664C3B', '#856752', 0.82, 0.0),
    'pale':    ('#77726F', '#9B9691', '#BDB8B1', '#E2DED6', 0.90, 0.0),   # takes the element's colour of a caster
    'void':    ('#0C0A0D', '#100D11', '#151116', '#1B161C', 1.00, 0.0),
    'plank':   ('#241F20', '#3A3231', '#524745', '#6B5E59', 0.88, 0.0),   # shield boards; the painter adds the wheel
    'stone':   ('#29282C', '#454347', '#666260', '#8C8781', 0.95, 0.0),
}
CLASSES = list(RAMPS)


def ramp(name):
    """4 x 3 colours, 0 to 1, sRGB."""
    return [[int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)] for c in RAMPS[name][:4]]

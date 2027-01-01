// VISUAL.md 2.10 (global), 4 (signal colours), 1 (identity) and 5.2 (coats).
const tones = (signal, pale, dark) => ({ signal, pale, dark });
const coat = (shadow, body, highlight, extremity, edge, maneRoot, maneTip, eyes, veins) => ({
  shadow, body, highlight, extremity, edge, maneRoot, maneTip, eyes, veins,
});

export const palette = Object.freeze({
  sky: {
    zenith: '#4B3B5C', upper: '#5F4868', mid: '#865973', horizon: '#EC8C74', sunGlow: '#FFB978',
    sunDisc: '#FFC27A', sunCore: '#FFE9B8',
  },
  cloud: { shadow: '#684868', body: '#A25A6A', lit: '#D76865' },
  fog: { near: '#6E5A7E', far: '#B4808A' },
  shading: { shadow: '#4B3F6B', half: '#B79AA0', light: '#FFE0B8', ambientSky: '#6A5A9A', ambientGround: '#5A4636', rim: '#9A86C8' },
  rock: { light: '#8A8590', mid: '#5E5A66', shadow: '#2F2C3A' },
  lichen: '#A8A070',
  moss: '#5E6A3A',
  ashen: {
    crimson: '#8E1F2B', dark: '#4A0F1A', ash: '#8A8680', soot: '#1F1B1E', iron: '#6B4A3A', bone: '#CFC6B0',
    tell: '#C0283A', tellFront: '#E8485A',
  },
  mana: tones('#8FA2FF', '#E6EAFF', '#3A4270'),
  health: '#D2495A',
  hud: { ink: '#1B1526', parchment: '#E8DCC0', bronze: '#B08A4A' },
  elements: {
    frost: tones('#9AD4FF', '#CFEAFF', '#233E78'),
    fire: tones('#FF9A2E', '#FFD09A', '#7A1A12'),
    storm: tones('#FFE94A', '#FFF7B0', '#2A2466'),
    stone: tones('#E9C57C', '#F1DDB0', '#5E564E'),
    void: tones('#D14BE6', '#E9B4F2', '#3B1E5C'),
    tide: tones('#3FA98A', '#A9DCCB', '#0F4A3E'),
    lifedeath: tones('#F2C76A', '#FFF6DC', '#2A2622'),
  },
  life: '#F2C76A',
  death: '#7A746C',
  impact: '#E8DCC0',
  identity: { wolf: '#E8EEF6', minotaur: '#E0703A', naga: '#3FA98A', heron: '#D9B25A' },
  ring: { friend: '#E8D9A8', foe: '#C0283A' },
  coat: {
    neutral: { veins: '#C8304A', eyes: '#F0B9BD' },
    frost: coat('#BFD0E6', '#EEF1F5', '#FFFFFF', '#D8F0FF', '#D8F0FF', '#DCE4EE', '#BFE6FF', '#8FD8FF', '#A8E4FF'),
    fire: coat('#6A2412', '#C4551F', '#EBB26A', '#2B1A16', '#FF8A2A', '#5A1E12', '#FFC24A', '#FFB02E', '#FF6A1A'),
    storm: coat('#1F2444', '#3F4A7A', '#8E9BD0', '#2A3158', '#FFF48A', '#1F2444', '#FFF48A', '#FFF04A', '#FFF7B0'),
    stone: coat('#4A4038', '#8E7E6A', '#C8B694', '#5E564E', '#E9C57C', '#4A4038', '#A89880', '#E9B44A', '#E9C57C'),
    void: coat('#0E0816', '#17101F', '#34264C', '#0E0816', '#D14BE6', '#0E0816', '#34264C', '#F3ECFF', '#D9B8FF'),
  },
});

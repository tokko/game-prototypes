// The seven elements. Colours: VISUAL.md 4. `strippedBy` only applies to Ashen wards.
// `note` is the pitch name of VISUAL.md 13.1.
const element = (id, name, key, colours, palette, prime, strippedBy, note) => Object.freeze({
  id, name, key, ...colours, palette, prime, strippedBy, note, glyph: id,
});
const tones = (signal, pale, dark) => ({ signal, pale, dark });

export const elements = Object.freeze({
  frost: element('frost', 'Frost', 'q', tones('#9AD4FF', '#CFEAFF', '#233E78'),
    { core: '#F2FAFF', body: '#9AD4FF', deep: '#4A86D8', shadow: '#233E78', accent: '#CFC8FF' }, 'chill', 'fire', 'A'),
  fire: element('fire', 'Fire', 'e', tones('#FF9A2E', '#FFD09A', '#7A1A12'),
    { core: '#FFF3C4', body: '#FF9A2E', deep: '#E2451B', shadow: '#7A1A12', accent: '#2B2024' }, 'burn', 'void', 'F'),
  storm: element('storm', 'Storm', 'r', tones('#FFE94A', '#FFF7B0', '#2A2466'),
    { core: '#FFFFFF', body: '#FFE94A', deep: '#6A5CFF', shadow: '#2A2466', accent: '#FFF7B0' }, 'charge', 'stone', 'G'),
  stone: element('stone', 'Stone', 't', tones('#E9C57C', '#F1DDB0', '#5E564E'),
    { core: '#E9C57C', body: '#8A8076', deep: '#5A4A3C', shadow: '#2F2A2C', accent: '#C2AE8C' }, 'cracked', 'frost', 'D'),
  void: element('void', 'Void', 'f', tones('#D14BE6', '#E9B4F2', '#3B1E5C'),
    { core: '#FFFFFF', body: '#D14BE6', deep: '#3B1E5C', shadow: '#0E0816', accent: '#E9DCFF' }, 'hollow', 'storm', 'C'),
  tide: element('tide', 'Tide', null, tones('#3FA98A', '#A9DCCB', '#0F4A3E'),
    { core: '#E4F2E6', body: '#2F8F74', deep: '#0F4A3E', shadow: '#0A2A2C', accent: '#4A3A6E' }, 'soaked', null, 'E'),
  lifedeath: element('lifedeath', 'Life and Death', null, tones('#F2C76A', '#FFF6DC', '#2A2622'),
    { core: '#FFF6DC', body: '#F2C76A', deep: '#7A746C', shadow: '#2A2622', accent: '#EDE3CC' }, 'wither', null, 'A'),
});

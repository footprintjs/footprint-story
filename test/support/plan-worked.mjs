// The worked film of design §9: four stops along three routes, a device the second route bends round, a change at the
// third stop, a key word, a named close, a small piece shown at the last stop that rides one route back. Plain data.
export const kit = {
  pieces: { hero: { role: 'hero', size: [140, 84] }, reply: { role: 'piece', size: [60, 40] } }, routeWidth: 6,
  measured: { 'name-a': [70, 30], 'name-b': [62, 30], 'name-c': [60, 30], 'name-d': [64, 30], 'tag-old': [96, 26], 'tag-new': [176, 26], berth: [150, 52] },
  things: {
    a: { role: 'stop', box: [120, 300, 240, 420], ports: { out: [240, 360] } }, b: { role: 'stop', box: [540, 300, 660, 420], ports: { in: [540, 360], out: [660, 360] } },
    'badge-b': { role: 'badge', owner: 'b', box: [628, 268, 668, 308] }, c: { role: 'stop', box: [960, 380, 1080, 500], ports: { in: [960, 440], out: [1080, 440] } },
    d: { role: 'stop', box: [1380, 380, 1500, 500], ports: { in: [1380, 440] } }, crate: { role: 'device', box: [780, 380, 860, 440] },
  },
};
export const intent = {
  pieces: [{ id: 'hero', starts: 'a' }, { id: 'reply', starts: 'd', hidden: true }],
  routes: [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'c', to: 'd' }], ends: 19.4,
  reactions: [{ of: 'hero', mark: 'badge-b', because: 'it lights as the hero lands' }],
  labels: [{ id: 'name-a', of: 'a', text: 'Mill' }, { id: 'name-b', of: 'b', text: 'Ford' }, { id: 'name-c', of: 'c', text: 'Yard' }, { id: 'name-d', of: 'd', text: 'Quay' },
    { id: 'tag-old', of: 'hero', text: 'to: Quay' }, { id: 'tag-new', of: 'hero', text: 'to: Quay, berth 4' }],
  beats: [
    { show: ['name-a', 'name-b', 'name-c', 'name-d'], at: [6.0, 7.2], until: [10.0, 10.4] }, { go: 'hero', to: 'b', at: [6.5, 7.9] }, { go: 'hero', to: 'c', at: [8.4, 9.4] },
    { change: 'hero', stop: 'c', from: 'tag-old', to: 'tag-new', beats: [[10.0, 10.6], [11.4, 11.9], [12.2, 12.6]] },
    { close: 'c', at: [10.4, 10.8], until: [13.6, 14.0], why: 'the change at the yard' }, { keyword: 'berth', text: 'BERTH 4', on: 'c', at: [13.0, 13.6] },
    { go: 'hero', to: 'd', at: [14.2, 15.6] }, { hide: 'hero', at: [16.3, 16.6] }, { show: 'reply', stop: 'd', at: [16.6, 17.0] }, { go: 'reply', to: 'c', at: [17.2, 18.4] },
  ],
};

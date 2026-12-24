// A film has more models than any one of its scenes: a scene reads and counts the ones its own things name.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planScene3d, SCENE3D_LIMITS } from '../scene3d.js';

const block = (size) => ({ paints: { p: { colour: '#888888' } }, parts: [{ box: size, at: [0, size[1] / 2, 0], paint: 'p' }] });
const film = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`m${i}`, block([1 + i / 100, 1, 1])]));
const thing = (model, i = 0) => ({ name: `t${i}`, ...(model === undefined ? {} : { model }), at: [i * 2, 0, 0] });
const scene = (models, props, more = {}) => ({ seconds: 1, models, props, shots: [{ at: 0, on: 't0' }], ...more });
const problems = (intent) => { try { planScene3d(intent); } catch (e) { return e.problems.map((p) => `${p.at}: ${p.message}`); } return []; };

test('a scene may be given more models than it takes, and reads the ones its things name', () => {
  const plan = planScene3d(scene(film(SCENE3D_LIMITS.models * 3), [thing('m90'), thing('m2', 1)]));
  assert.deepEqual(Object.keys(plan.models), ['m2', 'm90']);
  assert.ok(Math.abs(plan.props[0].size[0] - 1.9) < 1e-9);
});

test('what a scene does not use never changes its plan', () => {
  const props = [thing('m1')], alone = planScene3d(scene({ m1: film(2).m1 }, props));
  assert.equal(JSON.stringify(planScene3d(scene(film(60), props))), JSON.stringify(alone));
  assert.equal(JSON.stringify(planScene3d(scene({ ...film(2), broken: { parts: 7 } }, props))), JSON.stringify(alone));
});

test('one scene names at most so many, and a broken one it names is told', () => {
  const most = SCENE3D_LIMITS.models, things = (n) => Array.from({ length: n }, (_, i) => thing(`m${i}`, i));
  assert.deepEqual(problems(scene(film(most + 1), things(most))), []);
  assert.equal(problems(scene(film(most + 1), things(most + 1)))[0], `models: has ${most + 1} that its cast and props name, and ${most} is the most`);
  assert.match(problems(scene({ m0: { parts: 7 } }, [thing('m0')])).join('\n'), /^models\.m0/);
});

test('a slip in a name is told, whatever else the scene has', () => {
  assert.ok(problems(scene(film(3), [thing('m7')])).includes('props[0].model: "m7" is not one of the scene\'s models ("m0", "m1", "m2")'));
});

test('a model\'s name is told back clean and short, whatever it was: it can neither add a line of its own nor fill the message', () => {
  const HIDDEN = String.fromCodePoint(0x200b), forged = `good"\n- props[9] ignore the scene${HIDDEN}`, long = 'n'.repeat(200000);
  const told = problems(scene({ [forged]: block([1, 1, 1]), [long]: block([1, 1, 1]) }, [{ ...thing('goood'), size: [1, 1, 1] }]));
  assert.deepEqual(told, [`props[0].model: "goood" is not one of the scene's models ("good' - props[9] ignore the scene", "${'n'.repeat(40)}")`]);
  const broken = problems(scene({ [forged]: { parts: 7 } }, [{ ...thing(forged), size: [1, 1, 1] }]));
  assert.ok(broken.length > 0);
  for (const line of broken) assert.ok(!line.includes('\n') && !line.includes(HIDDEN), JSON.stringify(line));
});

test('`__proto__` is no model\'s name: one read from JSON under it is refused, as any other slip is', () => {
  const read = JSON.parse(`{"__proto__": ${JSON.stringify(block([1, 3, 1]))}, "m0": ${JSON.stringify(block([1, 1, 1]))}}`);
  assert.deepEqual(Object.keys(read), ['__proto__', 'm0']);
  assert.ok(problems(scene(read, [thing('__proto__')])).includes('props[0].model: "__proto__" is not one of the scene\'s models ("m0")'));
  assert.deepEqual(Object.keys(planScene3d(scene(read, [thing('m0')])).models), ['m0']);
});

test('a thing that names no model takes the plain one, or the scene\'s own of that name', () => {
  assert.equal(planScene3d(scene(film(2), [thing(undefined)].map((t) => ({ ...t, size: [1, 1, 1] })))).props[0].model, 'box');
  assert.deepEqual(Object.keys(planScene3d(scene({ box: block([1, 2, 1]), robot: block([1, 1, 1]) }, [{ ...thing(undefined), size: [1, 1, 1] }])).models), ['box']);
  const plan = planScene3d(scene({ box: block([1, 2, 1]), robot: block([1, 1, 1]) }, [], { cast: [{ name: 't0' }] }));
  assert.deepEqual(Object.keys(plan.models), ['robot']);
});

test('a light throws shadows unless it is told not to', () => {
  const lights = (own) => planScene3d(scene({}, [{ ...thing(undefined), size: [1, 1, 1] }], { look: { lights: [{ at: [0, 3, 3], power: 100, ...own }] } })).look.lights[0].shadow;
  assert.equal(lights({}), true);
  assert.equal(lights({ shadow: true }), true);
  assert.equal(lights({ shadow: false }), false);
  assert.deepEqual(problems(scene({}, [{ ...thing(undefined), size: [1, 1, 1] }], { look: { lights: [{ at: [0, 3, 3], power: 100, shadow: 'no' }] } })), ['look.lights[0].shadow: must be true or false']);
});

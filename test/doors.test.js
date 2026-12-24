// The nineteen doors (the record door and the mapflow door, the two that reach a package, are the last tests; the choreography doors, 0.42.0, and the face, 3D model and 3D scene doors, 0.48.0, are at the end). The pure door ('footprint-story'), the motion door ('footprint-story/motion'), the storyboard door
// ('footprint-story/storyboard'), the shot door ('footprint-story/shot'), the isometric door ('footprint-story/isometric'), the layout door ('footprint-story/layout'), the human door ('footprint-story/human'), the geometry door ('footprint-story/geometry') and the body door ('footprint-story/body') run in a browser: nothing they reach may import a Node module, or every React project
// that bundles them breaks. The voice door
// ('footprint-story/voice') is Node only. The motion door is its own: the pure door never loads it, so a page that
// only captions never pays for motion. Every public symbol has ONE door, and the hand-kept types declare every symbol
// their door hands out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { builtinModules } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
// every way a module names another: import/export … from '…', a bare import '…', and import('…')
const specifiers = (file) => [...readFileSync(file, 'utf8').matchAll(/^\s*(?:import|export)\b[^'"]*?from\s+['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]/gm)].map((m) => m[1] ?? m[2] ?? m[3]);

/** Every file a door reaches, and every specifier each one imports. */
function reach(door) {
  const seen = new Map(), todo = [path.join(root, door)];
  while (todo.length) {
    const file = todo.pop();
    if (seen.has(file)) continue;
    const specs = specifiers(file);
    seen.set(file, specs);
    for (const s of specs) if (s.startsWith('.')) todo.push(path.resolve(path.dirname(file), s));
  }
  return seen;
}

/** Every .js file under a folder of src/, its subfolders too, as a path from the package's root. */
const filesUnder = (dir) => readdirSync(path.join(root, dir)).flatMap((f) => (statSync(path.join(root, dir, f)).isDirectory() ? filesUnder(`${dir}/${f}`) : f.endsWith('.js') ? [`${dir}/${f}`] : []));

const NODE = new Set([...builtinModules, ...builtinModules.map((m) => `node:${m}`)]);
const relative = (file) => path.relative(root, file);
/** The one seed rule (FNV-1a, then mulberry32), a leaf that imports nothing: shared by the isometric and human doors
 *  since 0.27.0, so their seeded marks can never drift apart. Every door may reach exactly this one shared file. */
const SEED = 'src/seed/seeded.js';
/** The scripts written without spaces between words: one pattern (0.43.0), read by the storyboard door's saysName and the script checks. */
const UNSPACED = 'src/spoken/unspaced.js';
/** The package's closed-form spring: the human door's physics settles on it (src/human/physics/settle.js), reused, never copied. */
const SPRING = 'src/motion/spring.js';
/** The minimum-jerk law, a leaf that imports nothing: a hand's reach (the human door) and a camera's move (the shot door)
 *  start and stop by it, so it is one file both reach; the human door hands it out. */
const MIN_JERK = 'src/timing/minJerk.js';
/** Walking's own numbers (0.49.0): a step from the leg, and how long a foot is down — one law for the side plane's footsteps and the 3D scene's. */
const GAIT = 'src/timing/gait.js';
/** The geometry leaf (angles, quaternions, slerp, squad, spherical places, look-at): its files import only each other.
 *  Exactly the doors that use it may reach it: the geometry door, which hands it out, the shot door (camera moves), and
 *  the human door with the humanflow door that runs its steps (0.31.0: the roll-slip and spin critics read a drawn turn
 *  the short way round, geom/angles.js · wrapAngle and shortestTurn — reused, never copied). */
const GEOM = 'src/geom/';
/** The package's one name rule, a leaf that imports nothing: the human door's strategy names and the body door's
 *  bodies, parts and chains, so the two can never disagree on a name. */
const NAME_RULE = 'src/names/name.js';
/** The flat-plane leaf (0.42.0): convex polygons cut exactly (moved from src/shot/) and the slab clip of a stretch to a box
 *  (moved out of src/isometric/under.js · crossesBox). Its files import only each other; exactly the doors that use it
 *  reach it — the shot door (cut-off shares), the isometric door (a way through a box of words), the choreography door
 *  with the choreographyflow door that runs its critics (a plate's covered share, a route under a device). */
const PLANE = 'src/plane/';
const GEOM_DOORS = ['geometry.js', 'shot.js', 'human.js', 'humanflow.js', 'scene3d.js', 'scene3dflow.js'];
/** The body maths (footprint-story/body's folder). Since 0.40.0 the human door's body moves (src/human/body/) solve on it,
 *  so the human and humanflow doors reach it — never the reverse: the body door never loads src/human. */
const BODY = 'src/body/';
const BODY_DOORS = ['body.js', 'human.js', 'humanflow.js'];

test('the pure door, the motion door, the storyboard door, the shot door, the isometric door, the layout door, the geometry door and the body door reach no Node module and no package: they run in a browser', () => {
  for (const [file, specs] of [...reach('index.js'), ...reach('motion.js'), ...reach('storyboard.js'), ...reach('shot.js'), ...reach('isometric.js'), ...reach('layout.js'), ...reach('geometry.js'), ...reach('body.js'), ...reach('choreography.js'), ...reach('face.js'), ...reach('model3d.js'), ...reach('kits3d.js'), ...reach('scene3d.js')]) {
    for (const s of specs) {
      assert.ok(!NODE.has(s) && !s.startsWith('node:'), `${relative(file)} imports ${s}: the pure door must run in a browser`);
      assert.ok(s.startsWith('.'), `${relative(file)} imports the package ${s}: footprint-story has no dependencies`);
    }
  }
});

test('every source file is behind exactly one door, only the voice door reaches src/voice, only the motion door src/motion', () => {
  const pure = [...reach('index.js').keys()].map(relative), voice = [...reach('voice.js').keys()].map(relative), motion = [...reach('motion.js').keys()].map(relative), board = [...reach('storyboard.js').keys()].map(relative), shot = [...reach('shot.js').keys()].map(relative), iso = [...reach('isometric.js').keys()].map(relative), layout = [...reach('layout.js').keys()].map(relative);
  assert.ok(pure.every((f) => !f.startsWith('src/voice/')), 'src/voice is Node only');
  assert.ok([...pure, ...voice].every((f) => !f.startsWith('src/motion/')), 'src/motion loads only through its own door');
  assert.ok(motion.every((f) => f === 'motion.js' || f.startsWith('src/motion/')), 'the motion door reaches nothing else');
  assert.ok([...pure, ...voice, ...motion].every((f) => !f.startsWith('src/storyboard/')), 'src/storyboard loads only through its own door');
  assert.ok(board.every((f) => f === 'storyboard.js' || f.startsWith('src/storyboard/') || f === UNSPACED), 'the storyboard door reaches nothing else (but the unspaced-scripts pattern, a leaf it shares with the script checks)');
  assert.deepEqual(specifiers(path.join(root, UNSPACED)), [], `${UNSPACED} imports nothing`);
  assert.ok([...pure, ...voice, ...motion, ...board].every((f) => !f.startsWith('src/shot/')), 'src/shot loads only through its own door');
  assert.ok(shot.every((f) => f === 'shot.js' || f.startsWith('src/shot/') || f.startsWith(GEOM) || f === MIN_JERK || f === 'src/timing/cameraPace.js' || f.startsWith(PLANE)), 'the shot door reaches nothing else (but the geometry leaf, the minimum-jerk law, the shared camera pace and the plane leaf)');
  assert.ok([...pure, ...voice, ...motion, ...board, ...shot].every((f) => !f.startsWith('src/isometric/')), 'src/isometric loads only through its own door');
  assert.ok(iso.every((f) => f === 'isometric.js' || f.startsWith('src/isometric/') || f === SEED || f.startsWith(PLANE)), 'the isometric door reaches nothing else (but the shared seed rule and the plane leaf)');
  assert.ok([...pure, ...voice, ...motion, ...board, ...shot, ...iso].every((f) => !f.startsWith('src/layout/')), 'src/layout loads only through its own door');
  assert.ok(layout.every((f) => f === 'layout.js' || f.startsWith('src/layout/')), 'the layout door reaches nothing else');
  const files = ['spoken', 'sentences', 'captions', 'chapters', 'said', 'differs', 'voice', 'motion', 'storyboard', 'shot', 'isometric', 'layout', 'geom', 'timing', 'body', 'names', 'plane'].flatMap((d) => readdirSync(path.join(root, 'src', d)).filter((f) => f.endsWith('.js')).map((f) => `src/${d}/${f}`));
  const geometry = [...reach('geometry.js').keys()].map(relative), body = [...reach('body.js').keys()].map(relative);
  assert.ok(geometry.every((f) => f === 'geometry.js' || f.startsWith(GEOM)), 'the geometry door reaches nothing else');
  for (const f of files) assert.ok(pure.includes(f) || voice.includes(f) || motion.includes(f) || board.includes(f) || shot.includes(f) || iso.includes(f) || layout.includes(f) || geometry.includes(f) || body.includes(f), `${f} is behind no door`);
  for (const f of voice.filter((v) => v.startsWith('src/') && !v.startsWith('src/voice/'))) assert.ok(pure.includes(f), `${f}: a pure file the voice door uses is pure, behind the pure door too`);
});

/** A door's types: its .d.ts, with every file it re-exports whole (`export * from './….js'`, the .d.ts beside it) read in. */
const typesOf = (file) => { const text = readFileSync(file, 'utf8'); return [text, ...[...text.matchAll(/^export \* from '(\.[^']+)\.js';/gm)].map((m) => typesOf(path.resolve(path.dirname(file), `${m[1]}.d.ts`)))].join('\n'); };

test('every public symbol has one door, and its types declare it', async () => {
  const doors = { 'index.js': Object.keys(await import('../index.js')), 'voice.js': Object.keys(await import('../voice.js')), 'motion.js': Object.keys(await import('../motion.js')), 'storyboard.js': Object.keys(await import('../storyboard.js')), 'shot.js': Object.keys(await import('../shot.js')), 'isometric.js': Object.keys(await import('../isometric.js')), 'layout.js': Object.keys(await import('../layout.js')), 'record.js': Object.keys(await import('../record.js')), 'mapflow.js': Object.keys(await import('../mapflow.js')), 'human.js': Object.keys(await import('../human.js')), 'geometry.js': Object.keys(await import('../geometry.js')), 'humanflow.js': Object.keys(await import('../humanflow.js')), 'body.js': Object.keys(await import('../body.js')), 'choreography.js': Object.keys(await import('../choreography.js')), 'choreographyflow.js': Object.keys(await import('../choreographyflow.js')), 'face.js': Object.keys(await import('../face.js')), 'model3d.js': Object.keys(await import('../model3d.js')), 'kits3d.js': Object.keys(await import('../kits3d.js')), 'scene3d.js': Object.keys(await import('../scene3d.js')), 'scene3dflow.js': Object.keys(await import('../scene3dflow.js')) };
  const all = Object.values(doors).flat();
  assert.deepEqual(all.filter((name, i) => all.indexOf(name) !== i), [], 'a symbol with two doors');
  for (const [door, names] of Object.entries(doors)) {
    const types = typesOf(path.join(root, door.replace(/\.js$/, '.d.ts')));
    for (const name of names) assert.match(types, new RegExp(`export (?:declare )?(?:function|const) ${name}\\b`), `${door.replace(/\.js$/, '.d.ts')} does not declare ${name}`);
    // and the other way round: the types promise no function or value the door does not hand out
    for (const [, declared] of types.matchAll(/^export (?:declare )?(?:function|const) (\w+)/gm)) assert.ok(names.includes(declared), `${door.replace(/\.js$/, '.d.ts')} declares ${declared}, which ${door} does not export`);
  }
});

test('the record door is Node only and reaches footprintjs and foottrace, the caller\'s own', () => {
  const record = reach('record.js'), others = [...reach('index.js'), ...reach('voice.js'), ...reach('motion.js'), ...reach('storyboard.js'), ...reach('shot.js'), ...reach('isometric.js'), ...reach('layout.js'), ...reach('mapflow.js'), ...reach('geometry.js')];
  for (const [file] of others) assert.ok(!relative(file).startsWith('src/record/'), `${relative(file)}: src/record loads only through its own door`);
  const packages = [...record].flatMap(([, specs]) => specs.filter((s) => !s.startsWith('.') && !NODE.has(s))).map((s) => s.split('/')[0]);
  assert.deepEqual([...new Set(packages)].sort(), ['footprintjs', 'foottrace']);
  const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.deepEqual(Object.keys(pkg.peerDependencies).sort(), ['footprintjs', 'foottrace']);
  assert.ok(Object.values(pkg.peerDependenciesMeta).every((m) => m.optional === true), 'optional: a page that only captions installs neither');
  assert.equal(pkg.dependencies, undefined);
  for (const [file] of record) assert.ok(relative(file) === 'record.js' || relative(file).startsWith('src/record/') || relative(file) === 'src/said/oneline.js', `${relative(file)}: the record door reaches its own folder and the one-line rule`);
});

test('the mapflow door reaches footprintjs alone, its own folder, and the isometric files the map\'s steps compose — no others', () => {
  const flow = reach('mapflow.js'), others = [...reach('index.js'), ...reach('voice.js'), ...reach('motion.js'), ...reach('storyboard.js'), ...reach('shot.js'), ...reach('isometric.js'), ...reach('layout.js'), ...reach('record.js'), ...reach('geometry.js')];
  for (const [file] of others) assert.ok(!relative(file).startsWith('src/mapflow/'), `${relative(file)}: src/mapflow loads only through its own door`);
  const packages = [...flow].flatMap(([, specs]) => specs.filter((s) => !s.startsWith('.'))).map((s) => s.split('/')[0]);
  assert.deepEqual([...new Set(packages)], ['footprintjs'], 'footprintjs, the caller\'s own (an optional peer), and no Node module: a chart runs anywhere footprintjs does');
  // what it may reach of src/isometric is what the steps reach (mapSteps.js and the reader of its input): it composes
  // the one copy of the algorithm, never a second
  const steps = new Set([...reach('src/isometric/mapSteps.js').keys()].map(relative));
  for (const [file] of flow) {
    const f = relative(file);
    assert.ok(f === 'mapflow.js' || f.startsWith('src/mapflow/') || steps.has(f), `${f}: the mapflow door reaches its own folder and the map's steps`);
  }
  assert.ok(steps.has('src/isometric/mapSpec.js') && [...steps].every((f) => f.startsWith('src/isometric/') || f === SEED), 'the steps reach the isometric folder only (and the shared seed rule)');
  for (const f of readdirSync(path.join(root, 'src', 'mapflow')).filter((x) => x.endsWith('.js'))) assert.ok(flow.has(path.join(root, 'src', 'mapflow', f)), `src/mapflow/${f} is behind no door`);
});

test('the shared seed rule is one leaf: it imports nothing, both the isometric and the human door reach it, and no other file of src/seed exists', () => {
  assert.deepEqual(specifiers(path.join(root, SEED)), [], `${SEED} imports nothing`);
  assert.deepEqual(specifiers(path.join(root, SPRING)), [], `${SPRING} imports nothing`);
  assert.deepEqual(filesUnder('src/seed'), [SEED]);
  for (const door of ['isometric.js', 'human.js']) assert.ok([...reach(door).keys()].map(relative).includes(SEED), `${door} reaches the shared seed rule`);
  for (const door of ['index.js', 'voice.js', 'motion.js', 'storyboard.js', 'shot.js', 'layout.js', 'record.js', 'geometry.js']) assert.ok(![...reach(door).keys()].map(relative).includes(SEED), `${door} has no seeded numbers`);
});

test('the human door is pure — no Node module, no package — and loads only src/human; no other door reaches src/human, and every file there is behind it', () => {
  const human = reach('human.js'), others = [...reach('index.js'), ...reach('voice.js'), ...reach('motion.js'), ...reach('storyboard.js'), ...reach('shot.js'), ...reach('isometric.js'), ...reach('layout.js'), ...reach('record.js'), ...reach('mapflow.js'), ...reach('geometry.js')];
  for (const [file, specs] of human) {
    assert.ok(relative(file) === 'human.js' || relative(file).startsWith('src/human/') || [SEED, SPRING, MIN_JERK, GAIT, NAME_RULE].includes(relative(file)) || relative(file).startsWith(GEOM) || relative(file).startsWith(BODY), `${relative(file)}: the human door reaches its own folder, the shared seed rule, the motion spring, the minimum-jerk law, the name rule, the geometry leaf and the body maths only (a page that moves a hand never loads the isometric maths)`);
    for (const s of specs) {
      assert.ok(!NODE.has(s) && !s.startsWith('node:'), `${relative(file)} imports ${s}: the human door must run in a browser`);
      assert.ok(s.startsWith('.'), `${relative(file)} imports the package ${s}: footprint-story/human has no dependencies`);
    }
  }
  for (const [file] of others) assert.ok(!relative(file).startsWith('src/human/'), `${relative(file)}: src/human loads only through its own door`);
  const behind = new Set([...human.keys()].map(relative));
  for (const f of filesUnder('src/human')) assert.ok(behind.has(f), `${f} is behind no door`);
});

test('the minimum-jerk law and the geometry are leaves: they import nothing outside themselves, and exactly the doors that use them reach them', () => {
  assert.deepEqual(specifiers(path.join(root, MIN_JERK)), [], `${MIN_JERK} imports nothing`);
  assert.deepEqual(specifiers(path.join(root, GAIT)), [], `${GAIT} imports nothing`);
  assert.deepEqual(filesUnder('src/timing'), ['src/timing/cameraPace.js', GAIT, MIN_JERK]);
  assert.deepEqual(specifiers(path.join(root, 'src/timing/cameraPace.js')), ['./minJerk.js'], 'the camera pace imports only the minimum-jerk law beside it');
  const geom = filesUnder('src/geom');
  assert.ok(geom.length > 0);
  for (const f of geom) for (const s of specifiers(path.join(root, f))) assert.ok(s.startsWith('./') && !s.slice(2).includes('/'), `${f} imports ${s}: the geometry leaf imports only its own files`);
  const doors = ['index.js', 'voice.js', 'motion.js', 'storyboard.js', 'shot.js', 'isometric.js', 'layout.js', 'record.js', 'mapflow.js', 'human.js', 'geometry.js', 'humanflow.js', 'body.js', 'choreography.js', 'choreographyflow.js', 'face.js', 'model3d.js', 'kits3d.js', 'scene3d.js', 'scene3dflow.js'];
  for (const door of doors) {
    const reached = [...reach(door).keys()].map(relative);
    assert.equal(reached.includes(MIN_JERK), ['shot.js', 'human.js', 'humanflow.js', 'choreography.js', 'choreographyflow.js', 'face.js', 'scene3d.js', 'scene3dflow.js'].includes(door), `${door} ${reached.includes(MIN_JERK) ? 'reaches' : 'does not reach'} the minimum-jerk law`);
    assert.equal(reached.includes(GAIT), ['human.js', 'humanflow.js', 'body.js', 'scene3d.js', 'scene3dflow.js'].includes(door), `${door} ${reached.includes(GAIT) ? 'reaches' : 'does not reach'} the walking numbers`);
    assert.equal(reached.some((f) => f.startsWith(GEOM)), GEOM_DOORS.includes(door), `${door} ${reached.some((f) => f.startsWith(GEOM)) ? 'reaches' : 'does not reach'} the geometry leaf`);
  }
  // one copy: the geometry door reaches every geometry file and nothing else, and no file outside src/geom defines a quaternion product or slerp
  const door = reach('geometry.js');
  for (const f of geom) assert.ok(door.has(path.join(root, f)), `${f} is behind no door`);
  for (const [file] of door) assert.ok(relative(file) === 'geometry.js' || relative(file).startsWith(GEOM), `${relative(file)}: the geometry door loads only src/geom/`);
});

test('one copy: no file outside the shared leaves defines any name they hand out, as a function or as a const, let or var', async () => {
  const names = [...Object.keys(await import('../geometry.js')), ...Object.keys(await import('../src/timing/minJerk.js'))];
  assert.ok(names.length >= 24);
  const dirs = readdirSync(path.join(root, 'src')).filter((d) => d !== 'geom' && d !== 'timing' && statSync(path.join(root, 'src', d)).isDirectory());
  const files = [...dirs.flatMap((d) => filesUnder(`src/${d}`)), ...readdirSync(root).filter((f) => f.endsWith('.js'))];
  for (const f of files) {
    const text = readFileSync(path.join(root, f), 'utf8');
    for (const name of names) assert.doesNotMatch(text, new RegExp(`\\bfunction\\s*\\*?\\s*${name}\\s*\\(|\\b(?:const|let|var)\\s+${name}\\s*=|[{,]\\s*${name}\\s*[:=]\\s*(?:function|\\()`), `${f}: a second copy of ${name}, which a shared leaf hands out`);
  }
});

test('the humanflow door reaches footprintjs alone, its own folder, and what the intent decider\'s steps reach — no others', () => {
  const flow = reach('humanflow.js'), others = [...reach('index.js'), ...reach('voice.js'), ...reach('motion.js'), ...reach('storyboard.js'), ...reach('shot.js'), ...reach('isometric.js'), ...reach('layout.js'), ...reach('record.js'), ...reach('mapflow.js'), ...reach('human.js')];
  for (const [file] of others) assert.ok(!relative(file).startsWith('src/humanflow/'), `${relative(file)}: src/humanflow loads only through its own door`);
  const packages = [...flow].flatMap(([, specs]) => specs.filter((s) => !s.startsWith('.'))).map((s) => s.split('/')[0]);
  assert.deepEqual([...new Set(packages)], ['footprintjs'], 'footprintjs, the caller\'s own (an optional peer), and no Node module: a chart runs anywhere footprintjs does');
  // what it may reach of src/human is what the steps reach (steps.js, which reads the input with read.js): it composes
  // the one copy of the decider, never a second
  const steps = new Set([...reach('src/human/intents/steps.js').keys()].map(relative));
  for (const [file] of flow) {
    const f = relative(file);
    assert.ok(f === 'humanflow.js' || f.startsWith('src/humanflow/') || steps.has(f), `${f}: the humanflow door reaches its own folder and the decider's steps`);
  }
  assert.ok(steps.has('src/human/intents/read.js') && [...steps].every((f) => f.startsWith('src/human/') || f === SEED || f === SPRING || f === MIN_JERK || f === GAIT || f === NAME_RULE || f.startsWith(GEOM) || f.startsWith(BODY)), 'the steps reach the human folder only (and the shared seed rule, the motion spring, the minimum-jerk law, the name rule, the geometry leaf and the body maths)');
  for (const f of readdirSync(path.join(root, 'src', 'humanflow')).filter((x) => x.endsWith('.js'))) assert.ok(flow.has(path.join(root, 'src', 'humanflow', f)), `src/humanflow/${f} is behind no door`);
});

/** What the body door may reach besides its own folder (docs/design/2026-11-bodies.md §11, decision 2): the shared
 *  leaves only — the geometry, the minimum-jerk law, the seed rule. Never src/human: the human door's body moves import
 *  src/body (round 1C, 0.40.0), never the reverse, so a page that poses a body never loads the human models. */
const BODY_MAY = (f) => f === 'body.js' || f.startsWith('src/body/') || f.startsWith(GEOM) || f.startsWith('src/timing/') || f.startsWith('src/seed/') || f === NAME_RULE;

test('the body door is pure — no Node module, no package — and reaches src/body and the shared leaves only, never src/human; no other door reaches src/body, and every file there is behind it', () => {
  const body = reach('body.js');
  for (const [file, specs] of body) {
    assert.ok(BODY_MAY(relative(file)), `${relative(file)}: the body door reaches src/body, src/geom, src/timing and src/seed only`);
    assert.ok(!relative(file).startsWith('src/human/'), `${relative(file)}: the body door must not load src/human`);
    for (const s of specs) {
      assert.ok(!NODE.has(s) && !s.startsWith('node:'), `${relative(file)} imports ${s}: the body door must run in a browser`);
      assert.ok(s.startsWith('.'), `${relative(file)} imports the package ${s}: footprint-story/body has no dependencies`);
    }
  }
  const others = ['index.js', 'voice.js', 'motion.js', 'storyboard.js', 'shot.js', 'isometric.js', 'layout.js', 'record.js', 'mapflow.js', 'geometry.js'];
  for (const door of others) for (const [file] of reach(door)) assert.ok(!relative(file).startsWith(BODY), `${relative(file)} (behind ${door}): src/body loads only through its own door and the doors whose body moves solve on it (${BODY_DOORS.join(', ')})`);
  // the human door's body moves reach the body maths — and the body door reaches none of them back
  for (const door of ['human.js', 'humanflow.js']) assert.ok([...reach(door).keys()].map(relative).some((f) => f.startsWith(BODY)), `${door} reaches src/body: its body moves solve on it`);
  for (const f of filesUnder('src/body')) for (const s of specifiers(path.join(root, f))) assert.ok(!path.resolve(path.dirname(path.join(root, f)), s).startsWith(path.join(root, 'src', 'human')), `${f} imports ${s}: src/body never imports src/human`);
  for (const f of filesUnder('src/body')) assert.ok(body.has(path.join(root, f)), `${f} is behind no door`);
  assert.ok(filesUnder('src/body').length >= 5);
});

test('the name rule is one leaf: it imports nothing, it is the only file of src/names, and exactly the human, humanflow and body doors reach it', () => {
  assert.deepEqual(specifiers(path.join(root, NAME_RULE)), [], `${NAME_RULE} imports nothing`);
  assert.deepEqual(filesUnder('src/names'), [NAME_RULE]);
  for (const door of ['index.js', 'voice.js', 'motion.js', 'storyboard.js', 'shot.js', 'isometric.js', 'layout.js', 'record.js', 'mapflow.js', 'human.js', 'geometry.js', 'humanflow.js', 'body.js', 'choreography.js', 'choreographyflow.js', 'face.js', 'model3d.js', 'kits3d.js', 'scene3d.js', 'scene3dflow.js']) {
    const reached = [...reach(door).keys()].map(relative).includes(NAME_RULE);
    assert.equal(reached, ['human.js', 'humanflow.js', 'body.js'].includes(door), `${door} ${reached ? 'reaches' : 'does not reach'} the name rule`);
  }
  // one copy in the two doors that share it: neither writes the rule's pattern again (src/isometric keeps two older
  // copies of the same pattern for its style and paint names — a later move to this leaf, not done here)
  for (const f of ['src/human', 'src/body'].flatMap((d) => filesUnder(d))) assert.ok(!readFileSync(path.join(root, f), 'utf8').includes('/^[a-z][a-z0-9-]{0,31}$/'), `${f}: a second copy of the name rule`);
});

/** The one file of src/motion the choreography door reaches: the turns reader, a leaf that imports nothing, so a plan's
 *  groups ('(a b)') are read by the same rule a film's and a deck's turns are (design §4, R1). */
const TURNS = 'src/motion/turns.js';
/** The spoken leaf the script checks reach (round 2, 0.43.0): a script is judged in the words a voice says (the shown↔spoken
 *  map) split as the aligner splits them (src/spoken/words.js) — the one law the pure door hands out, never a second copy. */
const SPOKEN = 'src/spoken/';
/** The shared camera pace (0.44.0): the shot door's limits, moved to the timing leaf so the choreography push is timed by
 *  the same numbers and the same sum — reused, never copied. It imports only the minimum-jerk law beside it. */
const CAMERA_PACE = 'src/timing/cameraPace.js';
/** The layout door's one framing rule (frameZoom): a close is framed by the rule every camera of both tools frames by. */
const FRAME_ZOOM = 'src/layout/frame.js';
/** Round 4 (0.44.0) reaches the spring law (a role's settle, readFeel's {zeta, hz}), the timing leaf (a ride and a push on
 *  the minimum-jerk law, at the shared camera pace) and the layout's frameZoom — each a file that imports nothing outside
 *  its own leaf. */
const CHOREOGRAPHY_MAY = (f) => f === 'choreography.js' || f.startsWith('src/choreography/') || f === SEED || f.startsWith(PLANE) || f === TURNS || f.startsWith(SPOKEN) || f === SPRING || f === MIN_JERK || f === CAMERA_PACE || f === FRAME_ZOOM;
const ALL_DOORS = ['index.js', 'voice.js', 'motion.js', 'storyboard.js', 'shot.js', 'isometric.js', 'layout.js', 'record.js', 'mapflow.js', 'human.js', 'geometry.js', 'humanflow.js', 'body.js', 'choreography.js', 'choreographyflow.js', 'face.js', 'model3d.js', 'kits3d.js', 'scene3d.js', 'scene3dflow.js'];

test('the choreography door is pure — no Node module, no package — and reaches src/choreography, the seed rule, the plane leaf, the turns reader and the spoken leaf only; no other door but choreographyflow reaches src/choreography, and every file there is behind it', () => {
  const door = reach('choreography.js');
  // the spoken leaf imports only its own files, so reaching it reaches nothing else
  for (const f of filesUnder('src/spoken')) for (const s of specifiers(path.join(root, f))) assert.ok(s.startsWith('./') && !s.slice(2).includes('/'), `${f} imports ${s}: the spoken leaf imports only its own files`);
  assert.ok([...door.keys()].map(relative).includes('src/spoken/words.js'), 'the script checks split a line by the one word rule');
  for (const [file, specs] of door) {
    assert.ok(CHOREOGRAPHY_MAY(relative(file)), `${relative(file)}: the choreography door reaches its own folder, the seed rule, the plane leaf and the turns reader only (a page that checks a film never loads the human models or the isometric maths)`);
    for (const s of specs) {
      assert.ok(!NODE.has(s) && !s.startsWith('node:'), `${relative(file)} imports ${s}: the choreography door must run in a browser`);
      assert.ok(s.startsWith('.'), `${relative(file)} imports the package ${s}: footprint-story/choreography has no dependencies`);
    }
  }
  assert.deepEqual(specifiers(path.join(root, TURNS)), [], `${TURNS} imports nothing`);
  for (const other of ALL_DOORS.filter((d) => d !== 'choreography.js' && d !== 'choreographyflow.js')) for (const [file] of reach(other)) assert.ok(!relative(file).startsWith('src/choreography/'), `${relative(file)} (behind ${other}): src/choreography loads only through its own doors`);
  for (const f of filesUnder('src/choreography')) assert.ok(door.has(path.join(root, f)), `${f} is behind no door`);
  assert.ok(filesUnder('src/choreography/critics').length >= 10, 'a critic a file');
});

test('the choreographyflow door reaches footprintjs alone, its own folder, and what the check\'s steps reach — no others', () => {
  const flow = reach('choreographyflow.js');
  for (const other of ALL_DOORS.filter((d) => d !== 'choreographyflow.js')) for (const [file] of reach(other)) assert.ok(!relative(file).startsWith('src/choreographyflow/'), `${relative(file)}: src/choreographyflow loads only through its own door`);
  const packages = [...flow].flatMap(([, specs]) => specs.filter((s) => !s.startsWith('.'))).map((s) => s.split('/')[0]);
  assert.deepEqual([...new Set(packages)], ['footprintjs'], 'footprintjs, the caller\'s own (an optional peer), and no Node module: a chart runs anywhere footprintjs does');
  // what it may reach of src/choreography is what the steps reach (steps.js and the input reader): it composes the one
  // copy of the check, never a second
  const steps = new Set([...reach('src/choreography/steps.js').keys(), ...reach('src/choreography/input.js').keys(), ...reach('src/choreography/planners/steps.js').keys()].map(relative));
  for (const [file] of flow) {
    const f = relative(file);
    assert.ok(f === 'choreographyflow.js' || f.startsWith('src/choreographyflow/') || steps.has(f), `${f}: the choreographyflow door reaches its own folder, the check's steps and the planners' steps`);
  }
  assert.ok([...steps].every(CHOREOGRAPHY_MAY), 'the steps reach the choreography folder and its leaves only');
  for (const f of filesUnder('src/choreographyflow')) assert.ok(flow.has(path.join(root, f)), `${f} is behind no door`);
});

test('the plane leaf imports only its own files, is reached by exactly the shot, isometric, choreography and choreographyflow doors and the 3D scene ones that look through its camera, and no door hands it out', async () => {
  const plane = filesUnder('src/plane');
  assert.deepEqual(plane.sort(), ['src/plane/polygon.js', 'src/plane/slab.js']);
  for (const f of plane) for (const s of specifiers(path.join(root, f))) assert.ok(s.startsWith('./') && !s.slice(2).includes('/'), `${f} imports ${s}: the plane leaf imports only its own files`);
  for (const door of ALL_DOORS) {
    const reached = [...reach(door).keys()].map(relative).some((f) => f.startsWith(PLANE));
    assert.equal(reached, ['shot.js', 'isometric.js', 'choreography.js', 'choreographyflow.js', 'scene3d.js', 'scene3dflow.js'].includes(door), `${door} ${reached ? 'reaches' : 'does not reach'} the plane leaf`);
    const names = Object.keys(await import(`../${door}`));
    for (const n of ['keep', 'clipTo', 'areaOf', 'rectangle', 'middleOf', 'slabClip']) assert.ok(!names.includes(n), `${door} hands out ${n}: the plane leaf is shared, never a door's`);
  }
});

/** What the face door reaches besides its own folder: the seed rule and the minimum-jerk law. */
const FACE_MAY = (f) => f === 'face.js' || f.startsWith('src/face/') || f === SEED || f === MIN_JERK;
/** What the 3D scene's steps reach: their folder, the models, the face maths, and the shot door's camera with the leaves it stands on. */
const SCENE3D_MAY = (f) => f.startsWith('src/scene3d/') || f.startsWith('src/check3d/') || f.startsWith('src/shapes3d/') || f.startsWith('src/model3d/') || f.startsWith('src/soft/') || f.startsWith('src/shot/') || (FACE_MAY(f) && f !== 'face.js') || f.startsWith(GEOM) || f.startsWith(PLANE) || f === CAMERA_PACE || f === GAIT;

test('the face door reaches src/face, the seed rule and the minimum-jerk law only: a page that moves a mouth loads no camera', () => {
  const face = [...reach('face.js').keys()].map(relative);
  for (const f of face) assert.ok(FACE_MAY(f), `${f}: the face door reaches its own folder, the seed rule and the minimum-jerk law only`);
  for (const f of filesUnder('src/face')) assert.ok(face.includes(f), `${f} is behind no door`);
  for (const other of ALL_DOORS.filter((d) => !['face.js', 'scene3d.js', 'scene3dflow.js'].includes(d))) for (const [file] of reach(other)) assert.ok(!relative(file).startsWith('src/face/'), `${relative(file)} (behind ${other}): src/face loads only through its own door and the 3D scene ones`);
});

test('the model door reaches src/model3d and the one reader of untrusted data: writing a model loads no camera and no scene', () => {
  const model = [...reach('model3d.js').keys()].map(relative), may = (f) => f === 'model3d.js' || f.startsWith('src/model3d/') || f === 'src/shot/fields.js' || reach('src/shot/fields.js').has(path.join(root, f));
  for (const f of model) assert.ok(may(f), `${f}: the model door reaches its own folder and the field reader only`);
  for (const other of ALL_DOORS.filter((d) => !['model3d.js', 'kits3d.js', 'scene3d.js', 'scene3dflow.js'].includes(d))) for (const [file] of reach(other)) assert.ok(!relative(file).startsWith('src/model3d/'), `${relative(file)} (behind ${other}): src/model3d loads only through its own door and the 3D scene ones`);
  const all = [...reach('model3d.js').keys(), ...reach('scene3d.js').keys()].map(relative);
  for (const f of filesUnder('src/model3d')) assert.ok(all.includes(f), `${f} is behind no door`);
});

test('the kits door reaches src/kits3d and what makes a model: a page that takes a person loads no camera and no scene', () => {
  // src/model3d/skin/ is behind no line of the model door: a kit makes a skin, to lay a brow on it
  const kits = [...reach('kits3d.js').keys()].map(relative), model = new Set([...reach('model3d.js').keys()].map(relative));
  for (const f of kits) assert.ok(f === 'kits3d.js' || f.startsWith('src/kits3d/') || f.startsWith('src/model3d/skin/') || model.has(f), `${f}: the kits door reaches its own folder and what makes a model only`);
  for (const [file, specs] of reach('kits3d.js')) for (const s of specs) assert.ok(s.startsWith('.'), `${relative(file)} imports ${s}: the kits need no package and no Node module`);
  for (const f of filesUnder('src/kits3d')) assert.ok(kits.includes(f), `${f} is behind no door`);
  for (const other of ALL_DOORS.filter((d) => d !== 'kits3d.js')) for (const [file] of reach(other)) assert.ok(!relative(file).startsWith('src/kits3d/'), `${relative(file)} (behind ${other}): a kit loads only through its own door`);
});

test('the 3D scene doors reach the steps and what they stand on; only the flow door reaches a package, footprintjs', () => {
  const plan = [...reach('scene3d.js').keys()].map(relative), flow = reach('scene3dflow.js');
  for (const f of plan) assert.ok(f === 'scene3d.js' || SCENE3D_MAY(f), `${f}: the scene3d door reaches its own folder, src/model3d, src/soft, src/face, src/shot and their leaves only`);
  for (const f of [...filesUnder('src/scene3d'), ...filesUnder('src/check3d'), ...filesUnder('src/shapes3d'), ...filesUnder('src/soft')]) assert.ok(plan.includes(f), `${f} is behind no door`);
  for (const f of plan.filter((p) => p.startsWith('src/soft/'))) for (const s of specifiers(path.join(root, f))) assert.ok(s.startsWith('./'), `${f}: a cloth and a swing know nothing of who wears them`);
  for (const [file] of flow) { const f = relative(file); assert.ok(f === 'scene3dflow.js' || f.startsWith('src/scene3dflow/') || SCENE3D_MAY(f), `${f}: the scene3dflow door reaches its own folder and the planner's steps`); }
  for (const f of filesUnder('src/scene3dflow')) assert.ok(flow.has(path.join(root, f)), `${f} is behind no door`);
  assert.deepEqual([...new Set([...flow].flatMap(([, specs]) => specs.filter((s) => !s.startsWith('.'))).map((s) => s.split('/')[0]))], ['footprintjs'], 'footprintjs, the caller\'s own (an optional peer), and no Node module');
  for (const other of ALL_DOORS.filter((d) => !d.startsWith('scene3d'))) for (const [file] of reach(other)) assert.ok(!/^src\/(scene3d|check3d)/.test(relative(file)), `${relative(file)} (behind ${other}): the 3D scene loads only through its own doors`);
});

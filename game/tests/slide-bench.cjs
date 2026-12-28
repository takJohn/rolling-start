// node tests/slide-bench.cjs                       prints a single driving report
// node tests/slide-bench.cjs <other-src> <folder> writes a blind pair; keep stdout private
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { randomInt } = require('node:crypto');
const { compileFunction } = require('node:vm');
const ts = require('typescript');
const THREE = require('three');

function load(src, name) {
  const filename = path.join(src, name + '.ts');
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  const modules = { three: THREE, './courseProps': { addCourseProps: () => () => {} } };
  compileFunction(outputText, ['exports', 'require'], { filename })(exports, id => modules[id]);
  return exports;
}

// All runs use one open-loop driver. The car never gets a position-dependent steering assist.
const cases = {
  'grip': { shifts: 0, brake: 0 },
  'no brake': { brake: 0 },
  'shift + noise': { brake: .04, shifts: 2 },
  'dry double': { brake: 0, shifts: 2 },
  'dry lift': { brake: 0, lift: 0 },
  'auto grip': { shifts: 0, auto: true, brake: 0 },
  'brake only': { shifts: 0 },
  'single': {},
  'quick single': { up: .60 },
  'quick double': { shifts: 2, up: .45, fourth: .60 },
  'quick catch': { shifts: 2, up: .45, fourth: .60, correction: .1 },
  'mid double': { shifts: 2, up: .65, fourth: .82 },
  'mid catch': { shifts: 2, up: .65, fourth: .82, correction: .1 },
  'double': { shifts: 2 },
  'late double': { shifts: 2, second: .85 },
  'early up': { up: .85 },
  'lift': { lift: 0 },
  'half gas': { lift: .5 },
  'double lift': { shifts: 2, lift: 0 },
  'double catch': { shifts: 2, correction: .10 },
  'short catch': { correction: .10 },
  'two catches': { correction: .10, repeat: true },
  'long catch': { correction: .50 },
  'neutral': { correction: .10, neutral: true },
  'auto': { shifts: 0, auto: true, brake: .25 },
};

function report(src, check = false) {
  const { SpeedwayTrack } = load(src, 'track');
  const { PlayerCarPhysics, MPS_TO_MPH } = load(src, 'physics');
  SpeedwayTrack.prototype.buildMeshes = () => {};
  const track = new SpeedwayTrack();

  function run({ shifts = 1, brake = .12, second = .15, up = 1.35, fourth = 1.50, lift = 1, correction = 0, repeat, neutral, auto, unwind = 1.35, resume = -.65 },
               hz = 120, speed = 88, timing = 0) {
    const car = new PlayerCarPhysics();
    car.resetForRollingStart(track, auto ? 'AT' : 'MT');
    Object.assign(car, { s: 1190, totalDistance: 1190, lateral: 4, speed, gear: 4 });
    car.syncTransform(track);
    const tick = seconds => Math.round(hz * seconds);
    const displacement = new THREE.Vector3();
    const frames = [];
    let walls = 0, firstWall = null, wallX = null, entry = null, end = null, peakYaw = 0, peakSlip = 0, low = Infinity;
    for (let i = 0; car.s < 1450 && i < 8 * hz; i++) {
      const during = (start, end) => i >= tick(start) && i < tick(end);
      let steerAxis = during(.20 + timing, unwind) ? -1 : i >= tick(unwind + .5) ? resume : 0;
      if (during(.70, .70 + correction) || (repeat && during(1.05, 1.05 + correction))) {
        steerAxis = neutral ? 0 : 1;
      }
      displacement.copy(car.worldPos);
      const event = car.update(1 / hz, {
        steerAxis, gasAmount: during(.55, .95) ? lift : 1,
        brakeAmount: during(0, .075) ? brake : 0,
        shiftDownPressed: (shifts > 0 && i === tick(.05)) || (shifts > 1 && i === tick(second)),
        shiftUpPressed: (shifts > 0 && i === tick(up)) || (shifts > 1 && i === tick(fourth)),
      }, track, false, 0);
      const t = (i + 1) / hz;
      if (event.wallHitIntensity) {
        walls++;
        firstWall ??= t;
        wallX ??= car.lateral;
      }
      if (car.isDrifting && entry === null) entry = t;
      if (!car.isDrifting && entry !== null && end === null) end = t;
      const { tangent, right } = track.sampleAt(car.s);
      displacement.subVectors(car.worldPos, displacement);
      const yaw = THREE.MathUtils.radToDeg(car.driftAngle);
      const slip = yaw + THREE.MathUtils.radToDeg(Math.atan2(displacement.dot(right), displacement.dot(tangent)));
      const mph = car.speed * MPS_TO_MPH;
      assert(Number.isFinite(slip + mph + car.lateral + car.lateralVel));
      if (i < tick(1.35)) {
        peakYaw = Math.max(peakYaw, yaw);
        peakSlip = Math.max(peakSlip, slip);
        low = Math.min(low, mph);
      }
      frames.push({ t, s: car.s, yaw, slip, mph, x: car.lateral, vx: car.lateralVel, drifting: car.isDrifting });
    }
    assert(car.s >= 1450, 'Car did not finish the bend within eight seconds');
    const a = frames.at(-2), b = frames.at(-1);
    const crossing = key => THREE.MathUtils.lerp(a[key], b[key], (1450 - a.s) / (b.s - a.s));
    const exit = { t: crossing('t'), x: crossing('x'), mph: crossing('mph') };
    return { entry, end, peakYaw, peakSlip, low, walls, firstWall, wallX, exit, at: t => frames[tick(t) - 1] };
  }

  const rows = [
    'Banked left, 1190 to 1450 m. Fourth gear at 197 mph, 4 m outside centre. No tow or traffic.',
    'Manual unless auto. Full gas. Brake 12% for 75 ms. Downshift at 0.05 s, if double again at 0.15 s.',
    'Full left 0.20–1.35 s, then neutral and shift back up at 1.35 and 1.50 s as needed. 65% left from 1.85 s.',
    'Grip = no brake or shift. No brake = single downshift. Dry double = two with no brake. Noise = two with 4% brake.',
    'Dry lift = single downshift and lift with no brake. Auto grip = no brake in automatic. Auto uses 25% brake.',
    'Quick returns to fourth at 0.60 s via third at 0.45 s for doubles. Mid uses 0.65 and 0.82 s. Catch adds 0.10 s right at 0.70 s.',
    'Late double delays second shift to 0.85 s. Early up returns to fourth at 0.85 s.',
    'Lift/half gas change only gas from 0.55 to 0.95 s. Short and double catch apply full right for 0.10 s at 0.70 s.',
    'The second short catch starts at 1.05 s in the two catches run. Long catch holds full right from 0.70 to 1.20 s.',
    'Neutral releases steering for 0.10 s at 0.70 s. All variations use single downshift unless indicated.',
    'Yaw = body vs road, slip = body vs measured travel in degrees, positive left. x (m) and vx (m/s) positive right.',
    'Start/end = first slide onset and end in seconds. Peaks and minimum mph cover 0–1.35 s.',
    'Exit measured at 1450 m. First wall contact in seconds. All runs at 120 Hz except the final sweep.',
    '',
  ];
  const line = (...values) => rows.push(values.map((x, i) =>
    i === 0 ? x.padEnd(13) : (x == null ? '-' : typeof x === 'number' ? x.toFixed(2) : x).padStart(8)).join(' '));
  const runs = Object.entries(cases).map(([name, params]) => [name, run(params)]);
  if (check) {
    // End the slide before the apex, then try to rescue the line with full lock.
    for (const hz of [30, 60, 120, 240]) {
      const early = run({ up: .60, unwind: .80, resume: -1 }, hz);
      // At .80 s the car crosses the road edge but can miss the barrier at finer time steps.
      assert(early.end !== null && early.end < 1.30 && early.exit.x > track.roadHalfWidth,
        'Early regrip should wash wide at ' + hz + ' Hz');
      // Releasing 100 ms earlier reliably reaches the barrier at every tested rate.
      const wide = run({ up: .60, unwind: .70, resume: -1 }, hz);
      assert(wide.end !== null && wide.end < 1.20 && wide.firstWall > 1.30 &&
        wide.wallX > track.roadHalfWidth, 'Outside wall after regrip at ' + hz + ' Hz');
    }
    const { 'quick single': one, 'quick double': two, 'quick catch': caught, double: held } = Object.fromEntries(runs);
    assert(two.peakYaw > one.peakYaw + 4 && two.at(1.35).x < one.at(1.35).x - .5);
    assert(two.low > 180 && two.low > held.low + 10);
    assert(two.exit.mph >= 189 && two.exit.mph > held.exit.mph + 2,
      'Quick double should regain speed and beat the held downshift on exit');
    assert(caught.at(1.35).drifting && caught.at(1.35).x > two.at(1.35).x + 1);
  }
  line('run', 'start', 'end', 'maxYaw', 'maxSlip', 'minMph', 'exitMph', 'exitX', 'exitSec', 'walls', '1stWall');
  for (const [name, r] of runs) {
    line(name, r.entry, r.end, r.peakYaw, r.peakSlip, r.low, r.exit.mph, r.exit.x, r.exit.t, String(r.walls), r.firstWall);
  }
  for (const t of [.55, .80, .95, 1.15, 1.35, 1.85]) {
    rows.push('');
    line(t.toFixed(2) + ' s', 'yaw', 'slip', 'mph', 'x', 'vx', 'sliding');
    for (const [name, r] of runs) {
      const f = r.at(t);
      line(name, f.yaw, f.slip, f.mph, f.x, f.vx, f.drifting ? 'yes' : 'no');
    }
  }
  rows.push('', 'Sensitivity across 30/60/120/240 Hz, 86/88/90 m/s entry and turn-in ±50 ms (36 runs per row).',
    'Entered, held through 1.35 s, caught by 1.85 s before any wall contact and hit a wall count runs independently.');
  line('run', 'entered', 'held', 'caught', 'hitWall', 'minYaw', 'maxYaw', 'minExitX', 'maxExitX');
  for (const [name, params] of Object.entries(cases)) {
    const trials = [];
    for (const hz of [30, 60, 120, 240]) for (const speed of [86, 88, 90]) {
      for (const timing of [-.05, 0, .05]) trials.push(run(params, hz, speed, timing));
    }
    if (params.brake === 0 && params.shifts === 0) {
      assert(trials.every(r => r.entry === null), name + ' started a drift without braking');
    }
    if (check) {
      const expectSlide = params.brake !== 0 || params.shifts !== 0;
      // In manual a high-speed downshift now permits entry with no brake.
      if (['grip', 'auto grip', 'brake only'].includes(name)) {
        assert(trials.every(r => r.wallX > track.roadHalfWidth), name + ' should reach the outside wall');
      } else if (name === 'long catch') {
        // Measure the wide line at first contact. The stronger wall penalty
        // changes how far the car rebounds before it reaches the exit gate.
        assert(trials.every(r => r.walls > 0 && r.end < r.firstWall &&
          r.wallX > Math.max(9,track.roadHalfWidth) && r.exit.x > 0),
          'Sustained opposite lock should catch the slide but run wide');
      } else {
        assert(trials.every(r => !r.walls), name + ' hit a wall');
      }
      assert(trials.every(r => expectSlide ? r.entry !== null && r.end !== null && r.end <= 1.85 : r.entry === null),
        name + ' failed entry or recovery');
    }
    const count = fn => String(trials.filter(fn).length);
    const yaw = trials.map(r => r.peakYaw), x = trials.map(r => r.exit.x);
    line(name, count(r => r.entry !== null), count(r => r.at(1.35).drifting),
      count(r => r.end !== null && r.end <= 1.85 && (r.firstWall === null || r.end < r.firstWall)), count(r => r.walls),
      Math.min(...yaw), Math.max(...yaw), Math.min(...x), Math.max(...x));
  }
  return rows.join('\n') + '\n';
}

const current = path.resolve(__dirname, '../src');
const [, , other, output] = process.argv;
if (other === '--check') {
  report(current, true);
  console.log(Object.keys(cases).length * 36 + ' corner trials passed, including brake noise and sustained corrections.');
} else if (!other) process.stdout.write(report(current));
else {
  assert(output, 'Specify an output folder for the blind reports');
  fs.mkdirSync(output, { recursive: true });
  const sources = [path.resolve(other), current];
  if (randomInt(2)) sources.reverse();
  for (const [i, name] of ['Quartz', 'Slate'].entries()) {
    fs.writeFileSync(path.join(output, name + '.txt'), report(sources[i]));
    console.log(name, sources[i]);
  }
}

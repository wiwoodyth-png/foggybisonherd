import test from 'node:test';
import assert from 'node:assert/strict';
import { FESTIVALS, fold, matches } from '../catalog.mjs';

const event = FESTIVALS.find(f => f.id === 'ol26');
const acts = event.days.flatMap(day => day.acts);
const byId = new Map(acts.map(act => [act.id, act]));
const results = query => acts.filter(a => matches(a, query)).map(a => a.id);

test('Outside Lands 2026 covers all three poster dates and 156 distinct sets', () => {
  assert.equal(event.timezone, 'America/Los_Angeles');
  assert.deepEqual(event.days.map(d => [d.name, d.date, d.acts.length]), [
    ['Friday', '2026-08-07', 55],
    ['Saturday', '2026-08-08', 50],
    ['Sunday', '2026-08-09', 51],
  ]);
  assert.equal(byId.size, 156);
  assert.equal(acts.length, byId.size);
});

test('every set has a valid stage, genre, duration, and no collision', () => {
  const genres = new Set(['Pop', 'Rap', 'Rock', 'Electronic', 'Folk/Country', 'R&B']);
  for (const day of event.days) {
    const stageIds = new Set(day.stages.map(stage => stage.id));
    assert.equal(stageIds.size, 8);
    for (const act of day.acts) {
      assert.ok(act.name.trim(), act.id);
      assert.ok(stageIds.has(act.stage), act.id);
      assert.ok(genres.has(act.genre), act.id);
      assert.ok(Number.isInteger(act.start) && Number.isInteger(act.end), act.id);
      assert.ok(720 <= act.start && act.start < act.end && act.end <= 1320, act.id);
    }
    for (const stage of stageIds) {
      const group = day.acts.filter(a => a.stage === stage).sort((a, b) => a.start - b.start);
      for (let i = 1; i < group.length; i++) {
        assert.ok(group[i - 1].end <= group[i].start, group[i].id);
      }
    }
  }
});

// Independently read from the posters, left to right, in local 12-hour PM time.
// This catches valid-looking but inaccurate times as well as missing stage slots.
const posters = {
  Friday: [
    '1205-1250 120-205 235-325 355-445 515-615 645-755 840-955',
    '1235-120 205-250 335-425 510-600 645-735 825-950',
    '1225-110 140-225 255-340 410-510 550-650 720-820 850-950',
    '1200-1230 120-200 250-330 425-505 600-640 735-820',
    '1200-1255 1255-225 225-355 355-525 525-655 655-825 825-955',
    '1230-115 115-200 200-230 230-320 320-350 350-435 435-520 520-605 605-635 645-730 730-830',
    '205-235 325-355 445-515 615-645 755-840',
    '1230-115 140-225 250-335 405-450 505-605 620-720',
  ],
  Saturday: [
    '1210-1255 125-210 240-330 400-450 520-620 650-750 835-955',
    '1230-110 155-235 310-400 445-545 630-720 810-925',
    '1235-120 150-235 305-350 420-505 535-620 650-800 845-945',
    '1200-1230 110-150 235-305 400-440 545-625 720-805',
    '1235-155 155-325 325-455 455-625 640-810 825-955',
    '1230-115 115-215 315-445 445-545 545-715 715-830',
    '1215-145 210-240 330-400 450-520 620-650 750-835',
    '1230-115 140-225 250-335 405-450 505-605 620-720',
  ],
  Sunday: [
    '1200-1240 110-155 225-315 345-445 515-615 645-745 825-955',
    '1245-125 210-255 340-430 515-605 650-750 840-955',
    '1240-130 150-230 300-345 415-505 535-625 705-755 825-940',
    '1200-1240 125-205 255-335 430-510 605-645 750-835',
    '1205-135 135-310 310-445 445-620 620-755 755-955',
    '1245-225 225-345 345-405 405-505 505-605 605-625 625-725 725-825',
    '205-235 325-355 445-530 615-645 745-845',
    '1230-115 140-225 250-335 405-450 515-545 600-700',
  ],
};

test('all stage and time slots match the corresponding poster column', () => {
  const clock = m => String(Math.floor(m / 60) % 12 || 12) + String(m % 60).padStart(2, '0');
  const stageOrder = ['lands-end', 'twin-peaks', 'sutro', 'panhandle', 'soma', 'dolores', 'duboce', 'cocktail'];
  for (const day of event.days) {
    assert.deepEqual(day.stages.map(s => s.id), stageOrder);
    for (const [i, stage] of stageOrder.entries()) {
      const slots = day.acts.filter(a => a.stage === stage)
        .sort((a, b) => a.start - b.start)
        .map(a => clock(a.start) + '-' + clock(a.end));
      assert.equal(slots.join(' '), posters[day.name][i], day.name + ' ' + stage);
    }
  }
});

test('original set IDs remain stable for Hyperbeam and repeat performers', () => {
  assert.deepEqual(results('Hyperbeam'), ['F-d7']);
  assert.equal(byId.get('F-d7').stage, 'soma');
  assert.equal(byId.get('F-d7').start, 20 * 60 + 25);
  assert.deepEqual(results('Marlon Funaki'), ['U-c7', 'U-g4']);
  assert.equal(byId.get('U-c7').stage, 'sutro');
  assert.equal(byId.get('U-c7').start, 13 * 60 + 50);
  assert.equal(byId.get('U-g4').stage, 'duboce');
  assert.equal(byId.get('U-g4').start, 18 * 60 + 15);
  assert.deepEqual(results('Death Cab for Cutie'), ['U-c1', 'U-c6']);
  assert.equal(byId.get('U-c2').name, 'Momma');
});

test('poster names are corrected and the existing ID still identifies each set', () => {
  assert.equal(byId.get('A-e2').name, '1-800 Girls');
  assert.match(byId.get('A-f2').name, /A Musical Singalong/);
  assert.equal(byId.get('F-e6').name, '¥ØU$UK€ ¥UK1MAT$U');
  assert.deepEqual(results('Open Mic hosted by Rainbow Girls'), ['F-h4', 'A-h4', 'U-h4']);
  assert.equal(byId.get('A-c6').genre, 'Electronic');
});

test('search accepts common spellings, accents, punctuation, and aliases', () => {
  assert.equal(fold('   ŁØ  RÜFÜS   '), 'lo rufus');
  for (const [query, expected] of [
    ['rufus', 'U-a7'], ['RÜFÜS DU SOL', 'U-a7'], ['ben bohmer', 'A-e5'],
    ['Yosuke Yukimatsu', 'F-e6'], ['yousuke', 'F-e6'], ['¥ØU$UK€ ¥UK1MAT$U', 'F-e6'],
    ['1-800', 'A-e2'], ['1800 girls', 'A-e2'], ['I-800 Girls', 'A-e2'],
    ['its murph', 'A-c6'], ['It’s Murph', 'A-c6'], ['Kiki', 'F-e5'],
  ]) assert.deepEqual(results(query), [expected], query);
  assert.deepEqual(results('laszewo'), ['A-b3', 'A-g5']);
  assert.equal(results('  ').length, acts.length);
  assert.deepEqual(results('no such band'), []);
  assert.deepEqual(results('...'), []);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { makeDeck } from './helpers.mjs';

const run = (deck) => spawnSync('node', ['scripts/validate.mjs', deck], { encoding: 'utf8' });

test('clean style deck passes', () => {
  const r = run(makeDeck(`
<section class="slide" data-layout="fixture/kpi" data-role="kpi">
  <p class="fx-num">658+</p>
  <p class="fx-src" data-source>来源：测试夹具</p>
</section>
<section class="slide" data-layout="fixture/card" data-role="points">
  <div class="fx-card" data-shape="rect"></div>
  <h3 class="fx-h">标题</h3>
  <div class="fx-tilt" data-shape="rect" style="rotate: -3deg;"></div>
</section>`));
  assert.equal(r.status, 0, r.stdout);
});

test('style-mode violations are caught', () => {
  const r = run(makeDeck(`
<section class="slide" data-layout="L07" data-role="kpi"><p class="fx-num">658+</p></section>
<section class="slide" data-layout="fixture/card" data-role="cover"><p class="zz-nope">x</p></section>
<section class="slide" data-layout="fixture/bars" data-role="bars">
  <p class="fx-src" data-source>来源</p>
  <div class="fx-bar" data-shape="rect" data-value="10" data-label="a" style="top: 200px; width: 400px;"></div>
  <div class="fx-bar" data-shape="rect" data-value="5" data-label="b" style="top: 260px; width: 400px;"></div>
</section>
<section class="slide" data-layout="fixture/card" data-role="points">
  <div class="fx-chev" data-shape="chevron" style="height: 100px;"></div>
  <p class="fx-h" style="transform: scale(2);">x</p>
</section>`, { extraHead: '\n<link rel="stylesheet" href="assets/extra.css">' }));
  assert.equal(r.status, 1);
  for (const needle of [
    'R1 slide 1: data-layout "L07"',
    'R1 slide 2: role "cover" does not match',
    'R8 slide 1: kpi page requires a data-source',
    'R2 slide 2 <p> "x": class "zz-nope"',
    'R8 slide 3: bar "b"',
    'R16 slide 4 <shape> "": chevron tip',
    'R6 slide 4',
    'R12 stylesheet "assets/extra.css"',
  ]) assert.ok(r.stdout.includes(needle), `missing: ${needle}\n${r.stdout}`);
});

test('R4: 16px floor for reading text, 12px for the style\'s metaClasses', () => {
  const r = run(makeDeck(`
<section class="slide is-dark" data-layout="magazine/statement" data-role="statement">
  <p class="mg-mono mg-folio">NOTE — 12PX META</p>
  <p class="mg-body" style="top: 300px; left: 96px; width: 400px; font-size: 13px;">正文太小</p>
  <p class="mg-mono" style="top: 400px; left: 96px; width: 400px; font-size: 11px;">META TOO SMALL</p>
</section>`, { style: 'magazine' }));
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stdout, /R4 slide 1 <p> "正文太小": font-size 13px below 16px floor/);
  assert.match(r.stdout, /R4 slide 1 <p> "META TOO SMALL": font-size 11px below 12px floor \(meta text\)/);
  assert.doesNotMatch(r.stdout, /R4 .*NOTE — 12PX META/);
});

test('R15: a fourth same-state page in a row warns, three do not', () => {
  const page = '<section class="slide" data-layout="fixture/card" data-role="points"><h3 class="fx-h">标题</h3></section>';
  const three = run(makeDeck(page.repeat(3)));
  assert.doesNotMatch(three.stdout, /consecutive/, three.stdout);
  const four = run(makeDeck(page.repeat(4)));
  assert.match(four.stdout, /R15 slides 1–4: 4 consecutive light pages/, four.stdout);
});

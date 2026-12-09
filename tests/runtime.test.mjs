import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { makeDeck } from './helpers.mjs';

// fixture slides: one opted into the atmosphere layer, one with two reveal steps
const deck = makeDeck(`
<section class="slide" data-layout="fixture/card" data-role="points" style="--fx: ink;">
  <h3 class="fx-h">氛围页</h3>
</section>
<section class="slide" data-layout="fixture/card" data-role="points">
  <h3 class="fx-h">标题</h3>
  <p class="fx-p" data-step="1">第一条</p>
  <div class="fx-card" data-shape="rect" data-step="2"></div>
</section>`);
const url = 'file://' + resolve(deck, 'index.html');
const opacity = (p, sel) => p.$eval(sel, (e) => getComputedStyle(e).opacity);

test('reveal steps advance before the slide does, and flat mode shows everything', async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage();
    await p.goto(url + '#/2');
    await p.waitForTimeout(300);
    assert.equal(await opacity(p, '.fx-p'), '0');
    await p.keyboard.press('ArrowRight');
    await p.waitForTimeout(600);
    assert.equal(await opacity(p, '.fx-p'), '1');
    assert.equal(await opacity(p, '.fx-card'), '0');
    assert.equal(await p.evaluate(() => location.hash), '#/2');
    await p.keyboard.press('ArrowLeft');
    await p.waitForTimeout(600);
    assert.equal(await opacity(p, '.fx-p'), '0');

    const flat = await b.newPage();
    await flat.goto(url + '?flat=1');
    assert.equal(await opacity(flat, '.fx-p'), '1');
    assert.equal(await opacity(flat, '.fx-card'), '1');
    assert.equal(await flat.$$eval('canvas', (c) => c.length), 0);
  } finally {
    await b.close();
  }
});

test('--fx slides get the atmosphere canvas; Esc opens and closes the overview', async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage();
    await p.goto(url + '#/1');
    await p.waitForTimeout(300);
    assert.equal(await p.$$eval('.slide:first-of-type > canvas.deck-fx', (c) => c.length), 1);
    await p.keyboard.press('Escape');
    assert.ok(await p.evaluate(() => document.body.classList.contains('overview')));
    assert.equal(await p.$$eval('.slide', (s) => s.filter((e) => getComputedStyle(e).display !== 'none').length), 2);
    await p.keyboard.press('Escape');
    assert.ok(!(await p.evaluate(() => document.body.classList.contains('overview'))));
  } finally {
    await b.close();
  }
});

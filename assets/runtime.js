/* Deck runtime.
   Modes: default = presentation; ?flat=1 = static stack for scripts;
   ?presenter=1 = presenter console (S key opens it); ?preview=N = passive
   preview iframe inside the console, follows broadcasts at slide offset N.
   Everything below the presenter is web-stage only — flat mode returns at
   the top, so validate / render / export never see transitions, hidden
   reveal steps or the atmosphere canvas. */
(() => {
  const qs = new URLSearchParams(location.search);
  if (qs.has('flat')) return;

  const slides = [...document.querySelectorAll('.slide')];
  if (!slides.length) return;
  const total = slides.length;
  const bc = 'BroadcastChannel' in window ? new BroadcastChannel('deck:' + location.pathname) : null;

  /* ---------- edit mode (?edit=1): content editable, geometry locked ---------- */
  if (qs.has('edit')) {
    document.body.classList.add('edit-ui');
    slides.forEach((s) => s.querySelectorAll('h1, h2, h3, p').forEach((t) => {
      if (!t.closest('.notes')) t.contentEditable = 'plaintext-only';
    }));
    const bar = document.createElement('div');
    bar.className = 'edit-bar';
    bar.innerHTML = '<p>编辑模式：文字可改，版式锁定</p><button>下载修改后的 HTML</button>';
    document.body.appendChild(bar);
    bar.querySelector('button').addEventListener('click', () => {
      const doc = document.documentElement.cloneNode(true);
      doc.querySelectorAll('[contenteditable]').forEach((t) => t.removeAttribute('contenteditable'));
      doc.querySelector('.edit-bar')?.remove();
      doc.querySelector('body').classList.remove('edit-ui');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['<!doctype html>\n' + doc.outerHTML], { type: 'text/html' }));
      a.download = 'index.html';
      a.click();
      alert('已下载。替换 deck 的 index.html 后必须重跑：subset-fonts → validate → 按档位导出');
    });
    return;
  }

  /* ---------- presenter console ---------- */
  if (qs.has('presenter')) {
    document.body.classList.add('presenter-ui');
    document.title = 'Presenter · ' + document.title;
    const el = (cls, parent, tag = 'div') => {
      const d = document.createElement(tag);
      if (cls) d.className = cls;
      parent.appendChild(d);
      return d;
    };
    const grid = el('pc-grid', document.body);
    const main = el('pc-box pc-main', grid);
    el('pc-label', main).textContent = 'CURRENT';
    el('', main, 'iframe').src = location.pathname + '?preview=0';
    const side = el('pc-side', grid);
    const next = el('pc-box pc-next', side);
    el('pc-label', next).textContent = 'NEXT';
    el('', next, 'iframe').src = location.pathname + '?preview=1';
    const panel = el('pc-panel', side);
    const timer = el('pc-timer', panel, 'p');
    const count = el('pc-count', panel, 'p');
    const notes = el('pc-notes', panel);

    let cur = 0;
    let step = 0;
    let steps = 0;
    const update = () => {
      count.textContent = `${cur + 1} / ${total}` + (steps ? ` · 步骤 ${step} / ${steps}` : '');
      const n = slides[cur].querySelector('.notes');
      notes.innerHTML = n ? n.innerHTML : '<p>（本页无讲稿提示）</p>';
      // stage cues (转场/停顿/重音) pop out from regular talk lines
      notes.querySelectorAll('p').forEach((p) => {
        if (/^(转场|停顿|重音|TRANSITION)/.test(p.textContent.trim())) p.classList.add('pc-cue');
      });
    };
    bc?.addEventListener('message', (e) => {
      if (e.data.cur != null) { cur = e.data.cur; step = e.data.step || 0; steps = e.data.steps || 0; update(); }
    });
    bc?.postMessage({ hello: 1 });
    const t0 = Date.now();
    timer.textContent = '00:00';
    setInterval(() => {
      const s = Math.floor((Date.now() - t0) / 1000);
      timer.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    }, 1000);
    // relative moves: the deck window owns slide + reveal-step state, so
    // rapid keypresses queue up there instead of racing a stale index
    addEventListener('keydown', (e) => {
      if (['ArrowRight', 'ArrowDown', ' ', 'PageDown'].includes(e.key)) bc?.postMessage({ nav: 1 });
      else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) bc?.postMessage({ nav: -1 });
    });
    update();
    return;
  }

  /* ---------- presentation & passive preview ---------- */
  const offset = qs.has('preview') ? parseInt(qs.get('preview'), 10) || 0 : null;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.body.classList.add('present');

  const hud = document.createElement('div');
  hud.className = 'deck-hud';
  hud.hidden = offset != null; // previews already sit under labelled frames
  document.body.appendChild(hud);
  let idle;
  const wake = () => {
    hud.classList.remove('is-idle');
    clearTimeout(idle);
    idle = setTimeout(() => hud.classList.add('is-idle'), 2500);
  };

  let cur = Math.min(Math.max(parseInt(location.hash.slice(2), 10) || 1, 1), total) - 1;
  let fitT = '';
  const fit = () => {
    const s = Math.min(innerWidth / 1280, innerHeight / 720);
    fitT = `translate(${-640 * s}px, ${-360 * s}px) scale(${s})`;
    if (!document.body.classList.contains('overview')) slides.forEach((el) => { el.style.transform = fitT; });
  };

  /* reveal steps: elements carrying data-step="N" appear group by group on
     → before the deck advances; ← hides them again. Entering a slide
     backwards shows it complete. */
  const groups = (slide) =>
    [...new Set([...slide.querySelectorAll('[data-step]')].map((el) => +el.dataset.step || 1))].sort((a, b) => a - b);
  let step = 0;
  const applySteps = (slide, n, animate) => {
    const g = groups(slide);
    slide.querySelectorAll('[data-step]').forEach((el) => {
      const on = g.indexOf(+el.dataset.step || 1) < n;
      el.style.transition = animate && !calm
        ? 'opacity 450ms cubic-bezier(0.2, 0, 0.3, 1), transform 450ms cubic-bezier(0.2, 0, 0.3, 1)' : 'none';
      el.style.opacity = on ? '' : '0';
      el.style.transform = on ? '' : 'translateY(12px)';
    });
  };

  /* atmosphere: styles opt slides in with the custom property --fx
     (+ --fx-strength 0–1); one WebGL canvas follows the active slide and
     tints itself from that slide's tokens, so is-dark pages get a dark sky. */
  const fx = (() => {
    const cv = document.createElement('canvas');
    cv.className = 'deck-fx';
    cv.setAttribute('aria-hidden', 'true');
    cv.width = 800; cv.height = 450;
    const gl = cv.getContext('webgl', { antialias: false, preserveDrawingBuffer: true });
    if (!gl) return { attach() {}, toggle() {} };
    const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
    const FS = `precision mediump float;
uniform vec2 res;uniform float t,k;uniform vec3 bg,ink,acc;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.31);}
float n(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);
return mix(mix(h(i),h(i+vec2(1.,0.)),u.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<5;i++){v+=a*n(p);p=m*p;a*=.5;}return v;}
void main(){vec2 uv=gl_FragCoord.xy/res;vec2 p=uv*vec2(res.x/res.y,1.)*1.8;float s=t*.03;
vec2 q=vec2(fbm(p+vec2(s,0.)),fbm(p+vec2(4.7,1.9)-s));
vec2 w=vec2(fbm(p+2.6*q+vec2(1.3,7.1)+s*1.2),fbm(p+2.6*q+vec2(6.2,3.4)-s));
float f=fbm(p+2.2*w);
float cloud=smoothstep(.38,.92,f);
vec3 c=mix(bg,ink,cloud*k);
c=mix(c,acc,smoothstep(.55,.95,w.x*q.y*1.6)*k*.35);
float vig=smoothstep(1.15,.25,length(uv-vec2(.5)));
gl_FragColor=vec4(mix(bg,c,.55+.45*vig),1.);}`;
    const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return { attach() {}, toggle() {} };
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = Object.fromEntries(['res', 't', 'k', 'bg', 'ink', 'acc'].map((n) => [n, gl.getUniformLocation(prog, n)]));
    gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform2f(u.res, cv.width, cv.height);
    const probe = document.createElement('i');
    const rgb = (slide, token) => {
      probe.style.color = `var(${token})`;
      slide.appendChild(probe);
      const m = getComputedStyle(probe).color.match(/[\d.]+/g).map(Number);
      probe.remove();
      return m.slice(0, 3).map((v) => v / 255);
    };
    let on = null, frozen = calm || offset != null, raf = 0, last = 0;
    const t0 = performance.now() - Math.random() * 60000;
    const frame = (now) => {
      raf = 0;
      if (!on) return;
      if (now - last > 33) { last = now; gl.uniform1f(u.t, (now - t0) / 1000); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      if (!frozen && !document.hidden) raf = requestAnimationFrame(frame);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    document.addEventListener('visibilitychange', kick);
    return {
      attach(slide) {
        const kind = getComputedStyle(slide).getPropertyValue('--fx').trim();
        if (!kind || kind === 'none') { on = null; cv.remove(); return; }
        on = slide;
        slide.prepend(cv);
        const k = parseFloat(getComputedStyle(slide).getPropertyValue('--fx-strength')) || 0.2;
        gl.uniform1f(u.k, k);
        gl.uniform3fv(u.bg, rgb(slide, '--bg'));
        gl.uniform3fv(u.ink, rgb(slide, '--text-1'));
        gl.uniform3fv(u.acc, rgb(slide, '--accent'));
        last = 0;
        kick();
      },
      toggle() { frozen = !frozen; kick(); return frozen; },
    };
  })();

  /* horizontal push between slides; previews and reduced-motion jump */
  let moving = [];
  const push = (from, to, dir) => {
    moving.forEach((a) => a.finish());
    moving = [];
    if (calm || offset != null || from === to || document.body.classList.contains('overview') || document.body.classList.contains('is-static')) return;
    const W = innerWidth;
    const ease = { duration: 650, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' };
    from.classList.add('is-leaving');
    const out = from.animate([{ transform: fitT }, { transform: `translateX(${-dir * W}px) ${fitT}` }], ease);
    out.onfinish = out.oncancel = () => from.classList.remove('is-leaving');
    moving = [out, to.animate([{ transform: `translateX(${dir * W}px) ${fitT}` }, { transform: fitT }], ease)];
  };

  const broadcast = () => bc?.postMessage({ cur, total, step, steps: groups(slides[cur]).length });
  const show = (i, { silent = false, fromEnd = false } = {}) => {
    const prev = cur;
    cur = Math.min(Math.max(i, 0), total - 1);
    step = fromEnd ? groups(slides[cur]).length : 0;
    applySteps(slides[cur], step, false);
    slides.forEach((el, k) => el.classList.toggle('is-active', k === cur));
    fit();
    push(slides[prev], slides[cur], cur >= prev ? 1 : -1);
    fx.attach(slides[cur]);
    history.replaceState(null, '', `#/${cur + 1}`);
    hud.textContent = `${cur + 1} / ${total}`;
    if (!silent) broadcast();
  };
  const next = () => {
    if (step < groups(slides[cur]).length) { applySteps(slides[cur], ++step, true); broadcast(); }
    else show(cur + 1);
  };
  const back = () => {
    if (step > 0) { applySteps(slides[cur], --step, true); broadcast(); }
    else if (cur > 0) show(cur - 1, { fromEnd: true });
  };
  addEventListener('resize', () => { fit(); if (document.body.classList.contains('overview')) grid(); });

  if (offset != null) {
    bc?.addEventListener('message', (e) => {
      if (e.data.cur == null) return;
      show(e.data.cur + offset, { silent: true, fromEnd: offset > 0 });
      if (offset === 0) applySteps(slides[cur], e.data.step || 0, false);
    });
    show(cur + offset, { silent: true });
    return;
  }

  /* overview (Esc): every slide as a thumbnail; click one to jump there */
  const grid = () => {
    const cols = total > 16 ? 5 : 4, pad = 40, gap = 24;
    const w = (innerWidth - pad * 2 - gap * (cols - 1)) / cols, sc = w / 1280;
    slides.forEach((el, k) => {
      el.style.left = `${pad + (k % cols) * (w + gap)}px`;
      el.style.top = `${pad + Math.floor(k / cols) * (720 * sc + gap)}px`;
      el.style.transform = `scale(${sc})`;
    });
  };
  const overview = (open) => {
    document.body.classList.toggle('overview', open);
    if (open) {
      slides.forEach((el) => applySteps(el, groups(el).length, false));
      grid();
      slides[cur].scrollIntoView({ block: 'center' });
    } else {
      slides.forEach((el) => { el.style.left = el.style.top = ''; });
      slides.forEach((el, k) => k !== cur && applySteps(el, 0, false));
      applySteps(slides[cur], step, false);
      fit();
    }
  };
  addEventListener('click', (e) => {
    if (!document.body.classList.contains('overview')) return;
    const hit = e.target.closest('.slide');
    if (!hit) return;
    overview(false);
    show(slides.indexOf(hit));
  });

  addEventListener('hashchange', () => show((parseInt(location.hash.slice(2), 10) || 1) - 1));
  addEventListener('mousemove', wake);
  addEventListener('keydown', (e) => {
    wake();
    const ov = document.body.classList.contains('overview');
    if (e.key === 'Escape') overview(!ov);
    else if (ov) return;
    else if (['ArrowRight', 'ArrowDown', ' ', 'PageDown'].includes(e.key)) next();
    else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) back();
    else if (e.key === 'Home') show(0);
    else if (e.key === 'End') show(total - 1);
    else if (e.key === 'b' || e.key === 'B') document.body.classList.toggle('is-static', fx.toggle());
    else if (e.key === 'f' || e.key === 'F') {
      document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    } else if (e.key === 's' || e.key === 'S') {
      open(location.pathname + '?presenter=1', 'deck-presenter', 'width=1120,height=700');
    }
  });
  bc?.addEventListener('message', (e) => {
    if (e.data.go != null) show(e.data.go);
    if (e.data.nav === 1) next();
    if (e.data.nav === -1) back();
    if (e.data.hello) broadcast();
  });
  show(cur, { silent: true });
  wake();
})();

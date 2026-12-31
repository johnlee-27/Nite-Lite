{
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;
  const C = 1.47e-9, VCC = 9;
  const S = { vg: 7.4, mem: .4, shot: 'hero', room: .12, r1: 1e4 };
  const has3d = typeof Lamp !== 'undefined' && Lamp.mount($('#lamp'), $('#names'));
  root.classList.toggle('no3d', !has3d);

  const fmtR = r => r >= 1e9 ? +(r / 1e9).toPrecision(2) + ' GΩ' : r >= 1e6 ? +(r / 1e6).toPrecision(2) + ' MΩ' : r >= 1e3 ? +(r / 1e3).toPrecision(2) + ' kΩ' : Math.round(r) + ' Ω';
  const short = r => fmtR(r).replace(' ', '').replace('Ω', '');
  const glowOf = v => { const x = clamp((v - 2.6) / 2); return x * x * (3 - 2 * x); };
  const ldrOf = room => clamp(12e3 * Math.pow(Math.pow(10, 4.6 * room - 1.6) / 10, -.75), 900, 3e6);
  const divider = () => { const r = ldrOf(S.room); return VCC * r / (S.r1 + r); };

  function paint() {
    const b = glowOf(S.vg), on = b > .5;
    root.classList.toggle('lit', on);
    if (has3d) Lamp.glow(b);
    $('#fill').style.height = Math.max(4, S.vg / VCC * 100) + '%';
    $('#gateRead').textContent = S.vg.toFixed(1) + ' V';
    $('#lampRead').textContent = b > .9 ? 'LED on' : b > .1 ? 'LED half on' : 'LED off';
  }

  // ------------------------------------------------ which part of the story is on screen
  const scenes = {
    hero: () => { S.room = .12; S.vg = divider(); },
    touch: () => { S.room = .95; S.vg = S.mem; },
    gate: () => { S.room = .95; S.vg = S.mem; },
    dark: () => { S.room = roomIn(); S.vg = divider(); auto(); },
    apart: () => { S.room = .35; S.vg = 7.6; }
  };
  const roomIn = () => 1 - $('#room').value / 100;
  function enter(name) {
    if (S.shot === name) return; S.shot = name; scenes[name]();
    if (has3d) { Lamp.shot(name); Lamp.room(S.room); }
    paint();
  }
  const mid = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) enter(e.target.dataset.shot); }), { rootMargin: '-48% 0px -48% 0px' });
  const seen = new Set(), vis = new IntersectionObserver(es => {
    es.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target));
    if (has3d) { Lamp.run(seen.size > 0); $('#lamp').style.visibility = seen.size ? '' : 'hidden'; }
  });
  $$('[data-shot]').forEach(e => { mid.observe(e); vis.observe(e); });

  // ------------------------------------------------ the tap
  const steps = $$('#steps li'), tapBtn = $('#tap');
  let busy = 0;
  function tap() {
    const turnOn = S.vg < 3.2, target = turnOn ? 6.4 + Math.random() * 1.8 : .2 + Math.random() * .7;
    $('#step2').textContent = turnOn ? 'Charge moves onto it.' : 'Charge moves off it.';
    steps[2].textContent = turnOn ? 'The gate holds it, so the LED stays on.' : 'The gate stays empty, so the LED stays off.';
    if (has3d) Lamp.tap();
    tapBtn.classList.remove('go'); void tapBtn.offsetWidth; tapBtn.classList.add('go');
    clearTimeout(busy);
    const light = i => steps.forEach((s, j) => s.classList.toggle('now', j === i));
    light(0);
    const wait = calm ? 0 : 1;
    busy = setTimeout(() => { light(1); busy = setTimeout(() => { S.mem = target; S.vg = target; paint(); light(2); }, 380 * wait); }, 200 * wait);
  }
  tapBtn.onclick = tap;
  if (has3d) Lamp.onTap = tap;

  // ------------------------------------------------ how long would it stay lit
  const res = $('#res'), LO = 3.5, HI = 11;
  const rOf = v => Math.pow(10, LO + (HI - LO) * v / 1000);
  const human = t => t < 1e-3 ? +(t * 1e6).toPrecision(2) + ' µs' : t < 1 ? +(t * 1e3).toPrecision(2) + ' ms' : t < 60 ? +t.toPrecision(2) + ' s' : t < 3600 ? +(t / 60).toPrecision(2) + ' min' : +(t / 3600).toPrecision(2) + ' h';
  const say = t => t < 1e-3 ? 'Over before a camera flash is.' : t < .1 ? 'Too quick to see.' : t < .4 ? 'About one blink.' : t < 5 ? 'Just long enough to notice.' : t < 60 ? 'Long enough to look like a latch.' : t < 3600 ? 'Minutes. That is a working latch.' : 'Hours. A floating gate barely leaks.';
  let holdT = 0;
  function hold() {
    const r = rOf(+res.value); holdT = r * C * Math.log(9 / 4);
    res.style.setProperty('--p', res.value / 10 + '%');
    $('#resT').textContent = fmtR(r); $('#holdT').textContent = human(holdT); $('#holdSay').textContent = say(holdT);
    res.setAttribute('aria-valuetext', `${fmtR(r)}, lamp stays lit for ${human(holdT)}`);
    $$('.marks button').forEach(b => b.setAttribute('aria-pressed', Math.abs(Math.log10(+b.dataset.r) - Math.log10(r)) < .05));
  }
  res.addEventListener('input', hold);
  $$('.marks button').forEach(b => b.onclick = () => { res.value = Math.round((Math.log10(+b.dataset.r) - LO) / (HI - LO) * 1000); hold(); });
  let flashT = 0;
  $('#flash').onclick = () => {
    const m = $('#mini'), ms = Math.min(holdT * 1000, 15000), btn = $('#flash');
    clearTimeout(flashT); m.classList.add('on');
    btn.textContent = ms < 17 ? 'One frame. It really is that short.' : ms >= 15000 ? 'Lit (we stop at 15 s)' : 'Lit…';
    flashT = setTimeout(() => { m.classList.remove('on'); setTimeout(() => btn.textContent = 'Light it for that long', 1600); }, Math.max(16, ms));
  };
  hold();

  // ------------------------------------------------ dark mode
  const room = $('#room');
  function auto() {
    const r = ldrOf(roomIn()), v = VCC * r / (S.r1 + r), b = glowOf(v);
    room.style.setProperty('--p', room.value + '%');
    $('#ldrT').textContent = fmtR(r); $('#eqL').textContent = $('#eqL2').textContent = short(r); $('#eqR').textContent = short(S.r1); $('#eqV').textContent = v.toFixed(1) + ' V';
    $('#vbar').style.width = v / VCC * 100 + '%';
    $('#autoSay').textContent = b > .9 ? 'Past the threshold, so the LED is on.' : b > .1 ? 'Right at the threshold: the MOSFET is half on and the LED glows dimly.' : 'Below the threshold, so the LED stays off.';
    room.setAttribute('aria-valuetext', `LDR ${fmtR(r)}, gate ${v.toFixed(1)} volts`);
    if (S.shot === 'dark') { S.room = roomIn(); S.vg = v; if (has3d) Lamp.room(S.room); paint(); }
  }
  room.addEventListener('input', auto);
  $$('[data-r1]').forEach(b => b.onclick = () => { S.r1 = +b.dataset.r1; $$('[data-r1]').forEach(x => x.setAttribute('aria-pressed', x === b)); auto(); });
  auto();

  // ------------------------------------------------ take it apart
  const pull = $('#pull');
  const setPull = () => { pull.style.setProperty('--p', pull.value + '%'); if (has3d) Lamp.pull(pull.value / 100); };
  pull.addEventListener('input', setPull); setPull();
  const press = (b, v) => b.setAttribute('aria-pressed', v);
  $('#tNames').onclick = e => { const v = e.currentTarget.getAttribute('aria-pressed') !== 'true'; press(e.currentTarget, v); if (has3d) Lamp.names(v); };
  $('#tSpin').onclick = e => { const v = e.currentTarget.getAttribute('aria-pressed') !== 'true'; press(e.currentTarget, v); if (has3d) Lamp.spin(v); };
  if (has3d) Lamp.onSpin = v => press($('#tSpin'), v);

  // ------------------------------------------------ circuit: follow a wire
  const sch = $('#schem'), net = n => sch.dataset.on = n || '';
  sch.querySelectorAll('.w').forEach(e => { e.addEventListener('pointerenter', () => net(e.dataset.n === 'a' ? 'd' : e.dataset.n)); e.addEventListener('pointerleave', () => net('')); });
  $$('.nets button').forEach(b => { const on = () => net(b.dataset.n); b.addEventListener('pointerenter', on); b.addEventListener('focus', on); b.addEventListener('click', on); b.addEventListener('pointerleave', () => net('')); b.addEventListener('blur', () => net('')); });
  sch.querySelector('.pad').addEventListener('click', tap);

  // ------------------------------------------------ more photos, added from the owner page
  fetch('/api/photos').then(r => r.ok ? r.json() : null).then(d => {
    if (!d || !d.photos || !d.photos.length) return;
    const box = $('#photos'), row = box.querySelector('.row');
    d.photos.forEach((p, i) => { const m = new Image(p.w, p.h); m.loading = 'lazy'; m.decoding = 'async'; m.alt = `Photo of the build, ${i + 1} of ${d.photos.length}`; m.src = '/api/photo?id=' + encodeURIComponent(p.id); row.append(m); });
    box.querySelector('.small').textContent = d.caption; box.hidden = false;
  }).catch(() => {});

  S.vg = divider(); paint();
}

const Lamp = (() => {
  const T = window.THREE;
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let R, scene, cam, canvas, namesEl, rig, clock, running = false, raf = 0;
  let hemi, sun, bulb, pool, floorPool, halo, ledMat, gateLeg, ldrHit, ripple, beacon, gatePath;
  const parts = [], wires = [], sparks = [];
  const S = { glow: 0, glowTo: 0, room: .1, roomTo: .1, apart: 1, apartTo: 1, names: true, spin: false, shot: 'hero', turn: 0, turnV: 0, tapT: -9, hint: true };
  const NIGHT = new T.Color(0x0b0a08), DAY = new T.Color(0x3b362c), MOON = new T.Color(0x7d93c4), SUNC = new T.Color(0xfff0d8);

  const SHOTS = {
    hero: { p: V(7.5, 9.6, 18.5), t: V(-.6, -.2, 0), sx: .12, dy: .14, sy: .16 },
    touch: { p: V(-8.2, 4.8, 7.6), t: V(-3.2, 1.1, .2), sx: .24, dy: 0, sy: .2 },
    gate: { p: V(1.6, 3.6, 7), t: V(-1.6, 1.3, .2), sx: .24, dy: 0, sy: .2 },
    dark: { p: V(11, 4.6, 10.5), t: V(1.6, .6, 0), sx: .22, dy: 0, sy: .2 },
    apart: { p: V(0, 9, 18.5), t: V(0, 2.6, 0), sx: .2, dy: 0, sy: .22 }
  };
  const cur = { p: SHOTS.hero.p.clone(), t: SHOTS.hero.t.clone(), sx: .12, sy: .14 };

  function tex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
  }
  const radial = (inner, outer) => tex(256, 256, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, inner); r.addColorStop(.35, outer); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
  const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .6, metalness: 0, ...o });
  const METAL = std(0xc9ccd0, { metalness: .55, roughness: .35 });
  const tube = (pts, r, mat, tension = .5) => new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, 'catmullrom', tension), 48, r, 8, false), mat);

  function breadboard() {
    const top = tex(1800, 640, (g, w, h) => {
      g.fillStyle = '#EDEAE3'; g.fillRect(0, 0, w, h);
      const zy = z => (z + 3.2) * 100, xx = x => (x + 9) * 100;
      g.fillStyle = '#D9D5CC'; g.fillRect(0, zy(-.16), w, 32);
      [[-3, '#D8362B'], [-2.2, '#2D63C8'], [2.2, '#D8362B'], [3, '#2D63C8']].forEach(([z, c]) => { g.fillStyle = c; g.fillRect(40, zy(z) - 3, w - 80, 6); });
      g.fillStyle = '#3B3832';
      const hole = (x, z) => g.fillRect(xx(x) - 6, zy(z) - 6, 12, 12);
      for (let x = -8.4; x <= 8.41; x += .3) {
        for (const z of [-1.6, -1.3, -1, -.7, -.4, .4, .7, 1, 1.3, 1.6]) hole(x, z);
        if (Math.round((x + 8.4) / .3) % 6 !== 5) for (const z of [-2.75, -2.45, 2.45, 2.75]) hole(x, z);
      }
      g.font = '600 22px sans-serif'; g.fillStyle = '#9A958A';
      for (let i = 1; i <= 57; i += 5) g.fillText(i, xx(-8.4 + (i - 1) * .3) - 8, zy(-1.95));
    });
    const side = std(0xe7e3db, { roughness: .7 });
    const b = new T.Mesh(new T.BoxGeometry(18, .9, 6.4), [side, side, std(0xffffff, { map: top, roughness: .72 }), side, side, side]);
    b.position.y = -.45; return b;
  }

  function resistor(a, b, bands) {
    const g = new T.Group(), dir = b.clone().sub(a).setY(0).normalize(), h = .5, half = .55;
    const mid = a.clone().add(b).multiplyScalar(.5).setY(h);
    const skin = tex(16, 256, (c, w, H) => { c.fillStyle = '#D9C39A'; c.fillRect(0, 0, w, H); bands.forEach((col, i) => { c.fillStyle = col; c.fillRect(0, H * (.24 + i * .14), w, H * (i === bands.length - 1 ? .07 : .08)); }); });
    const prof = [[0, -.55], [.14, -.55], [.21, -.46], [.21, -.3], [.165, -.2], [.165, .2], [.21, .3], [.21, .46], [.14, .55], [0, .55]].map(([r, y]) => new T.Vector2(r, y));
    const body = new T.Mesh(new T.LatheGeometry(prof, 24), std(0xffffff, { map: skin, roughness: .45 }));
    body.quaternion.setFromUnitVectors(V(0, 1, 0), dir); body.position.copy(mid); g.add(body);
    for (const [end, s] of [[a, -1], [b, 1]]) {
      const tip = mid.clone().addScaledVector(dir, s * half);
      g.add(tube([end, end.clone().setY(h * .55), end.clone().setY(h * .92).addScaledVector(dir, -s * .08), tip], .03, METAL, .1));
    }
    return g;
  }

  function ldr() {
    const g = new T.Group();
    const face = tex(256, 256, (c, w) => {
      c.fillStyle = '#E9DDC2'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill();
      c.fillStyle = '#B9BEC4'; c.fillRect(34, 60, 22, 136); c.fillRect(200, 60, 22, 136);
      c.strokeStyle = '#B4461F'; c.lineWidth = 9; c.lineJoin = 'round'; c.beginPath();
      for (let i = 0; i < 9; i++) { const y = 66 + i * 15.5; c.lineTo(i % 2 ? 196 : 60, y); c.lineTo(i % 2 ? 60 : 196, y); }
      c.stroke();
    });
    const rim = std(0xc9a46b, { roughness: .35 });
    const head = new T.Mesh(new T.CylinderGeometry(.58, .58, .2, 40), [rim, new T.MeshPhysicalMaterial({ map: face, roughness: .25, clearcoat: 1, clearcoatRoughness: .1 }), rim]);
    head.rotation.x = Math.PI / 2 - .55; head.position.set(0, 1.62, 0); g.add(head);
    for (const x of [-.26, .26]) g.add(tube([V(x, 0, 0), V(x, .9, 0), V(x * .6, 1.4, 0)], .032, METAL, .3));
    ldrHit = new T.Mesh(new T.SphereGeometry(1.15, 12, 8), new T.MeshBasicMaterial({ visible: false })); ldrHit.position.copy(head.position); g.add(ldrHit);
    ripple = new T.Mesh(new T.RingGeometry(.62, .7, 48), new T.MeshBasicMaterial({ color: 0x6fc3ff, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }));
    ripple.rotation.copy(head.rotation); ripple.rotateX(-Math.PI / 2); ripple.position.copy(head.position); g.add(ripple);
    beacon = ripple.clone(); beacon.material = ripple.material.clone(); g.add(beacon);
    return g;
  }

  function mosfet() {
    const g = new T.Group();
    const mark = tex(256, 256, c => { c.fillStyle = '#18181B'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#6E6E74'; c.font = '600 34px sans-serif'; c.textAlign = 'center'; c.fillText('Q1', 128, 118); c.font = '500 24px sans-serif'; c.fillText('N-MOSFET', 128, 158); });
    const blk = std(0x18181b, { roughness: .5 });
    const body = new T.Mesh(new T.BoxGeometry(1.02, .95, .44), [blk, blk, blk, blk, std(0xffffff, { map: mark, roughness: .5 }), blk]); body.position.y = 1.25; g.add(body);
    const tabM = std(0xb9bdc3, { metalness: .6, roughness: .3 });
    const tab = new T.Mesh(new T.BoxGeometry(1.02, .7, .09), tabM); tab.position.set(0, 2.05, -.17); g.add(tab);
    const holeM = std(0x0b0a08); for (const z of [-.11, -.23]) { const h = new T.Mesh(new T.CylinderGeometry(.16, .16, .02, 24), holeM); h.rotation.x = Math.PI / 2; h.position.set(0, 2.12, z); g.add(h); }
    [-.3, 0, .3].forEach((x, i) => {
      const leg = new T.Mesh(new T.BoxGeometry(.09, .8, .035), i ? METAL : (gateLeg = std(0xc9ccd0, { metalness: .55, roughness: .35, emissive: 0x6fc3ff, emissiveIntensity: 0 })));
      leg.position.set(x, .4, 0); g.add(leg);
    });
    return g;
  }

  function led() {
    const g = new T.Group();
    g.add(tube([V(-.13, 0, 0), V(-.13, 1.05, 0)], .03, METAL, 0), tube([V(.13, 0, 0), V(.12, .7, 0), V(.13, 1.05, 0)], .03, METAL, .2));
    const prof = [[0, 1.02], [.32, 1.02], [.32, 1.1], [.26, 1.1], [.26, 1.5]];
    for (let i = 1; i <= 10; i++) { const a = i / 10 * Math.PI / 2; prof.push([.26 * Math.cos(a), 1.5 + .26 * Math.sin(a)]); }
    ledMat = new T.MeshStandardMaterial({ color: 0xf1d36a, roughness: .18, transparent: true, opacity: .9, emissive: 0xffb000, emissiveIntensity: 0 });
    g.add(new T.Mesh(new T.LatheGeometry(prof.map(([r, y]) => new T.Vector2(r, y)), 32), ledMat));
    const die = new T.Mesh(new T.BoxGeometry(.12, .06, .12), std(0x3a2f18)); die.position.y = 1.3; g.add(die);
    halo = new T.Sprite(new T.SpriteMaterial({ map: radial('rgba(255,236,170,1)', 'rgba(255,170,30,.35)'), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 }));
    halo.position.y = 1.5; g.add(halo);
    bulb = new T.PointLight(0xffb447, 0, 18, 2); bulb.position.y = 1.6; g.add(bulb);
    return g;
  }

  function part(name, sub, obj, at, off, label) {
    obj.position.copy(at); rig.add(obj);
    parts.push({ name, sub, obj, at: at.clone(), off, label, el: null });
  }

  function build() {
    scene = new T.Scene(); scene.fog = new T.Fog(NIGHT, 26, 70);
    rig = new T.Group(); scene.add(rig);
    const desk = new T.Mesh(new T.PlaneGeometry(120, 120), std(0x2a241c, { roughness: .92 })); desk.rotation.x = -Math.PI / 2; desk.position.y = -.92; scene.add(desk);
    floorPool = new T.Mesh(new T.PlaneGeometry(26, 26), new T.MeshBasicMaterial({ map: radial('rgba(255,190,80,.9)', 'rgba(255,150,30,.25)'), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 }));
    floorPool.rotation.x = -Math.PI / 2; floorPool.position.set(4.2, -.9, .5); scene.add(floorPool);
    hemi = new T.HemisphereLight(0xfff4e0, 0x1a1510, .2); scene.add(hemi);
    sun = new T.DirectionalLight(0xfff0d8, .3); sun.position.set(-6, 14, 9); scene.add(sun);
    const rimL = new T.DirectionalLight(0x8aa0d0, .22); rimL.position.set(8, 6, -12); scene.add(rimL);

    const board = breadboard(); rig.add(board);
    parts.push({ name: 'Breadboard', sub: 'no solder', obj: board, at: board.position.clone(), off: V(0, -.6, 0), label: V(-7.6, .2, 2.9), el: null });
    pool = new T.Mesh(new T.PlaneGeometry(11, 7), new T.MeshBasicMaterial({ map: radial('rgba(255,200,90,.85)', 'rgba(255,160,40,.3)'), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(4.2, .012, .5); rig.add(pool);

    part('LDR', 'the light sensor', ldr(), V(-4.8, 0, .7), V(-2.4, 3.4, 1.4), V(0, 2.4, 0));
    part('R1', 'sets the switch point', resistor(V(0, 0, -2.75), V(0, 0, -.7), ['#6B3A1E', '#111', '#E2721B', '#C9A13B']), V(-6.3, 0, 0), V(-2.6, 2.1, -1.8), V(0, .9, -1.7));
    part('Q1 · N-MOSFET', 'the switch', mosfet(), V(-1.1, 0, .4), V(0, 4.2, .2), V(0, 2.7, 0));
    part('R2', 'limits the LED current', resistor(V(0, 0, -2.45), V(0, 0, -.4), ['#E8C21C', '#7A3FB0', '#6B3A1E', '#C9A13B']), V(2.1, 0, 0), V(1.6, 2.2, -1.8), V(0, .9, -1.4));
    part('LED', 'the lamp', led(), V(4.2, 0, .5), V(2.6, 3.4, 1.4), V(0, 2.25, 0));

    const red = std(0xc4101c, { roughness: .5, transparent: true }), black = std(0x1b1b1e, { roughness: .45, transparent: true });
    const wire = (pts, mat, keep) => { const m = tube(pts, .075, mat); rig.add(m); wires.push(m); if (keep) gatePath = new T.CatmullRomCurve3(pts, false, 'catmullrom', .5); return m; };
    const up = (x, z, y) => V(x, y, z);
    wire([up(-4.5, .4, 0), up(-4.5, .4, .5), up(-3.4, -.1, 2.3), up(-1.9, -.4, 1.4), up(-1.4, -.4, .3), up(-1.4, -.4, 0)], red, true);
    wire([up(-5.1, .4, 0), up(-5.1, .4, .4), up(-5.6, 1.4, .9), up(-5.4, 2.6, .5), up(-5.4, 2.75, 0)], black);
    wire([up(-6.3, -.7, 0), up(-6.3, -.7, .3), up(-5.6, -.4, .8), up(-4.5, -.1, .5), up(-4.5, .4, .2)], red);
    wire([up(-1.1, .1, 0), up(-1.1, .1, .4), up(.6, .9, 2.4), up(3, 1, 1.6), up(4.35, .8, .4), up(4.35, .8, 0)], red);
    wire([up(-.8, .7, 0), up(-.8, .7, .3), up(-.3, 1.8, .8), up(-.2, 2.6, .5), up(-.2, 2.75, 0)], black);
    wire([up(2.1, -.4, 0), up(2.1, -.4, .3), up(3, .1, 1.1), up(3.95, .4, .5), up(4.05, .5, 0)], red);
    const lead = (z, mat, to) => { const m = tube([up(-8.6, z, 0), up(-8.6, z, .6), up(-10.4, z - .6, 1.4), to], .09, mat); scene.add(m); };
    lead(-3, red, V(-16, -.88, -7)); lead(-2.2, black, V(-15.5, -.88, -4.6));
    parts.push({ name: '9 V DC', sub: 'from the bench supply', obj: null, at: null, off: null, label: V(-10.6, .9, -3.8), el: null });

    for (let i = 0; i < 7; i++) { const s = new T.Mesh(new T.SphereGeometry(.11, 12, 8), new T.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })); s.renderOrder = 3; rig.add(s); sparks.push(s); }
  }

  function labels() {
    namesEl.textContent = '';
    parts.forEach(p => { const e = document.createElement('span'); e.innerHTML = `<b>${p.name}</b> · ${p.sub}`; namesEl.append(e); p.el = e; });
  }

  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    R.setPixelRatio(Math.min(devicePixelRatio || 1, w < 700 ? 1.5 : 1.75)); R.setSize(w, h, false);
    cam.aspect = w / h; cam.fov = w < h ? 48 : 34; cam.updateProjectionMatrix();
  }

  const ray = new T.Raycaster(), ndc = new T.Vector2();
  function hitsLdr(e) {
    const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, cam); return ray.intersectObject(ldrHit).length > 0;
  }
  function pointer() {
    let down = null, moved = 0, lastX = 0;
    canvas.addEventListener('pointerdown', e => { down = e; moved = 0; lastX = e.clientX; if (S.shot === 'apart') canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => {
      if (down && S.shot === 'apart') { const dx = e.clientX - lastX; lastX = e.clientX; moved += Math.abs(dx); S.turnV = dx * .006; S.turn += dx * .006; S.spin = false; api.onSpin && api.onSpin(false); return; }
      if (down) moved += Math.abs(e.clientX - lastX);
      if (e.pointerType === 'mouse') canvas.style.cursor = hitsLdr(e) ? 'pointer' : S.shot === 'apart' ? 'grab' : '';
    });
    const up = e => { if (down && moved < 8 && hitsLdr(e)) api.onTap && api.onTap(); down = null; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', () => down = null);
  }

  const proj = new T.Vector3();
  function placeNames() {
    const w = canvas.clientWidth, h = canvas.clientHeight, show = S.names && S.shot === 'apart';
    if (!show) { if (!S.namesOff) parts.forEach(p => p.el.style.opacity = 0); S.namesOff = true; return; }
    S.namesOff = false;
    parts.forEach(p => {
      if (p.obj) proj.copy(p.label).add(p.obj.position); else proj.copy(p.label);
      p.obj ? rig.localToWorld(proj) : 0; proj.project(cam);
      p.el.style.left = ((proj.x + 1) / 2 * w) + 'px'; p.el.style.top = ((1 - proj.y) / 2 * h) + 'px';
      p.el.style.opacity = proj.z < 1 ? 1 : 0;
    });
  }

  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime, k = 1 - Math.exp(-dt * 3.2);
    const shot = SHOTS[S.shot], w = canvas.clientWidth, h = canvas.clientHeight, wide = w >= 900;
    cur.p.lerp(shot.p, k); cur.t.lerp(shot.t, k); cur.sx += ((wide ? shot.sx : 0) - cur.sx) * k; cur.sy += ((wide ? shot.dy : shot.sy) - cur.sy) * k;
    const sway = S.shot === 'hero' && !calm ? Math.sin(t * .22) * .9 : 0;
    cam.position.set(cur.p.x + sway, cur.p.y, cur.p.z); cam.lookAt(cur.t);
    cam.setViewOffset(w, h, -cur.sx * w, cur.sy * h, w, h);

    if (S.shot === 'apart') { if (S.spin && !calm) S.turn += dt * .35; else { S.turn += S.turnV; S.turnV *= .9; } }
    else { S.turn += (0 - S.turn) * k; S.turnV = 0; }
    rig.rotation.y = S.turn;

    S.room += (S.roomTo - S.room) * k; S.glow += (S.glowTo - S.glow) * (1 - Math.exp(-dt * 22)); S.apart += (S.apartTo - S.apart) * k;
    const b = S.glow, room = S.room;
    hemi.intensity = .1 + room * .85; sun.intensity = .14 + room * 1.05; sun.color.copy(MOON).lerp(SUNC, room);
    const bg = NIGHT.clone().lerp(DAY, room); R.setClearColor(bg); scene.fog.color.copy(bg);
    ledMat.emissiveIntensity = b * 2.4; ledMat.color.setHex(b > .05 ? 0xffe08a : 0xf1d36a);
    bulb.intensity = b * 5.5; halo.material.opacity = b * (1 - room * .55); halo.scale.setScalar(1.2 + b * 4.2);
    pool.material.opacity = b * .55 * (1 - room * .7); floorPool.material.opacity = b * .45 * (1 - room * .8);

    const ex = S.apart;
    parts.forEach(p => { if (p.obj) p.obj.position.copy(p.at).addScaledVector(p.off, ex); });
    pool.position.set(4.2 + 2.6 * ex, .012 + 3.4 * ex, .5 + 1.4 * ex); pool.visible = ex < .05;
    wires.forEach(m => { m.material.opacity = 1 - ex * .92; m.visible = ex < .97; });

    const since = t - S.tapT;
    ripple.material.opacity = since < .7 ? (1 - since / .7) * .9 : 0; ripple.scale.setScalar(1 + since * 1.6);
    sparks.forEach((s, i) => { const u = (since - i * .05) / .5; s.material.opacity = u > 0 && u < 1 ? Math.sin(u * Math.PI) : 0; if (u > 0 && u < 1) s.position.copy(gatePath.getPointAt(u)); });
    gateLeg.emissiveIntensity = since > .35 && since < 1.1 ? (1 - Math.abs(since - .6) / .5) * 1.6 : 0;
    const beat = (t * .9) % 1, hinting = S.hint && (S.shot === 'touch' || S.shot === 'hero') && ex < .05;
    beacon.material.opacity = hinting ? (1 - beat) * .7 : 0; beacon.scale.setScalar(1 + beat * .9);

    R.render(scene, cam); placeNames();
  }

  const api = {
    mount(c, names) {
      canvas = c; namesEl = names;
      document.addEventListener('visibilitychange', () => { if (document.hidden) { api.wasOn = running; api.run(false); } else if (api.wasOn) api.run(true); });
      if (!T) return false;
      try { R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return false; }
      if (!R.getContext()) return false;
      R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
      cam = new T.PerspectiveCamera(34, 1, .1, 200); clock = new T.Clock();
      build(); labels(); size(); pointer();
      new ResizeObserver(size).observe(canvas);
      S.apart = S.apartTo = 0;
      api.run(true); canvas.classList.add('on');
      return true;
    },
    run(on) { if (on && !running) { running = true; clock.getDelta(); frame(); } else if (!on && running) { running = false; cancelAnimationFrame(raf); } },
    shot(name) { S.shot = name; S.apartTo = name === 'apart' ? +S.pull : 0; },
    room(v) { S.roomTo = v; },
    glow(v) { S.glowTo = v; },
    pull(v) { S.pull = v; if (S.shot === 'apart') S.apartTo = v; },
    names(v) { S.names = v; },
    spin(v) { S.spin = v; },
    tap() { S.tapT = clock ? clock.elapsedTime : 0; S.hint = false; },
    onTap: null, onSpin: null
  };
  S.pull = 1;
  return api;
})();

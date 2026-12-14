/* escenario.js — el juego con escenario del molde «Los puntos»: «Un día en la sucursal» (versión 3).
   ------------------------------------------------------------
   Con el lenguaje de los minijuegos de los cursos (minijuegos/motor del kit, el diseño de Hábitos saludables):
   la cabecera de cuatro cajas grises (Situación, Aciertos, Vidas, Tiempo), la pastilla de consigna, la cuenta
   regresiva, las tarjetas con su encabezado de color, los botones de píldora y los corazones del arte. El color
   es el de la categoría (en esta presentación, el azul de Aprendizaje: `datos.color`). Los personajes son los del
   banco gráfico (`datos.personajes`: dos por sector, una mujer y un hombre) y la sucursal está dibujada plana, en
   un solo color, como los escenarios de los minijuegos.

   Por qué no usa el motor del kit tal cual: ese motor dibuja una escena fija de 2520 × 1260 pensada para PC y
   iPad; en un celular su letra quedaría de 5 px. Acá se arma con las mismas piezas, adaptadas al teléfono.

   Uso (lo llama puntos.js):
     Escenario.escena(padre, datos)                     → la sucursal
     Escenario.jugar(contenedor, datos, { alTerminar, alAvanzar, salir, final })
     Escenario.sucursalDeTodos(padre, datos)            → la sucursal que se enciende con los aciertos de la sala */
window.Escenario = (function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const el = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const tx = (p, x, y, s, a = {}) => { const e = el('text', { x, y, ...a }, p); e.textContent = s; return e; };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const md = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

  const SECTORES = {
    entrada: { x: 40, w: 300, nombre: 'Entrada' },
    cajas: { x: 340, w: 320, nombre: 'Cajas' },
    carniceria: { x: 660, w: 300, nombre: 'Carnicería' },
    verduleria: { x: 960, w: 300, nombre: 'Verdulería' },
    salon: { x: 1260, w: 300, nombre: 'Salón' }
  };
  const PISO = 780;
  /* la paleta plana de los escenarios (un solo color, en tres tonos) */
  const T = { osc: '#00466E', med: '#4B8AAF', cla: '#96A5BE', lav: '#D6E2F2', fondo: '#EBF0FF' };

  /* ── LA SUCURSAL ──────────────────────────────────────────────────────────── */
  function escena(padre, datos) {
    const svg = el('svg', { viewBox: '0 0 1600 900', class: 'suc', role: 'img', 'aria-label': 'Una sucursal de COTO con sus sectores y su gente' }, padre);
    const defs = el('defs', {}, svg);
    /* el fondo de los minijuegos: claro, con el patrón de la categoría (acá, puntos: los de la presentación) */
    const pat = el('pattern', { id: 'suc-pat', width: 90, height: 90, patternUnits: 'userSpaceOnUse' }, defs);
    el('circle', { cx: 22, cy: 22, r: 9, fill: '#FFFFFF', opacity: .7 }, pat); el('circle', { cx: 67, cy: 67, r: 5, fill: '#FFFFFF', opacity: .55 }, pat);
    const luz = el('radialGradient', { id: 'suc-luz' }, defs);
    el('stop', { offset: 0, 'stop-color': '#FFFFFF', 'stop-opacity': .95 }, luz); el('stop', { offset: 1, 'stop-color': '#FFFFFF', 'stop-opacity': 0 }, luz);
    el('rect', { x: 0, y: 0, width: 1600, height: 900, fill: T.fondo }, svg);
    el('rect', { x: 0, y: 0, width: 1600, height: PISO, fill: 'url(#suc-pat)' }, svg);
    el('rect', { x: 0, y: PISO, width: 1600, height: 120, fill: T.lav }, svg);
    el('path', { d: `M0 ${PISO}H1600`, stroke: T.cla, 'stroke-width': 4 }, svg);
    /* el cartel de la sucursal */
    el('rect', { x: 690, y: 34, width: 220, height: 60, rx: 30, fill: '#E4251E' }, svg);
    tx(svg, 800, 76, 'COTO', { 'text-anchor': 'middle', 'font-family': 'Faible,Roboto,sans-serif', 'font-weight': 900, 'font-size': 40, fill: '#FFFFFF', 'letter-spacing': 2 });
    const g = {}, gente = {};
    Object.entries(SECTORES).forEach(([id, s]) => {
      const gr = el('g', { class: 'sec', 'data-sec': id }, svg); g[id] = gr;
      el('ellipse', { class: 'brillo', cx: s.x + s.w / 2, cy: 520, rx: s.w * .7, ry: 300, fill: 'url(#suc-luz)' }, gr);
      el('rect', { x: s.x + 24, y: 118, width: s.w - 48, height: 48, rx: 24, class: 'cartel' }, gr);
      tx(gr, s.x + s.w / 2, 150, s.nombre.toUpperCase(), { 'text-anchor': 'middle', 'font-family': 'Roboto,sans-serif', 'font-weight': 700, 'font-size': 22, 'letter-spacing': 3, class: 'cartel-t' });
      const mueble = el('g', { class: 'mueble' }, gr);
      if (id === 'salon' && datos && datos.gondola) el('image', { href: datos.gondola, x: s.x + 10, y: 470, width: s.w - 20, height: 200, preserveAspectRatio: 'xMidYMax meet' }, mueble);
      else (DIBUJOS[id] || (() => {}))(mueble, s);
      /* las dos personas del sector (banco gráfico) */
      const pj = (datos && datos.personajes && datos.personajes[id]) || [];
      gente[id] = {};
      [['f', s.x + s.w * .07, espeja(datos) && ['cajas', 'verduleria'].includes(id)], ['m', s.x + s.w * .53, espeja(datos) && !['cajas', 'verduleria'].includes(id)]].forEach(([q, x, espejo], k) => {
        const src = pj[k]; const p = el('g', { class: 'pj', 'data-animo': 'neutro' }, gr); gente[id][q] = p;
        el('ellipse', { cx: x + 65, cy: PISO + 4, rx: 52, ry: 9, fill: 'rgba(30,45,70,.14)' }, p);
        const cuerpo = el('g', { class: 'pj-cuerpo' }, p);
        if (src) el('image', { href: src, x, y: PISO - 300, width: 130, height: 300, preserveAspectRatio: 'xMidYMax meet', transform: espejo ? `translate(${2 * x + 130} 0) scale(-1 1)` : '' }, cuerpo);
        const globo = el('g', { class: 'pj-globo' }, el('g', { transform: `translate(${x + 65} ${PISO - 330})` }, p));
        el('path', { d: 'M-26 -26 H26 Q34 -26 34 -18 V10 Q34 18 26 18 H8 L0 30 L-8 18 H-26 Q-34 18 -34 10 V-18 Q-34 -26 -26 -26 Z', fill: '#FFFFFF', stroke: T.osc, 'stroke-width': 4 }, globo);
        tx(globo, 0, 8, '!', { class: 'gl-n', 'text-anchor': 'middle', 'font-family': 'Faible,Roboto,sans-serif', 'font-weight': 900, 'font-size': 32, fill: '#E4251E' });
        tx(globo, 0, 8, '♥', { class: 'gl-f', 'text-anchor': 'middle', 'font-size': 30, fill: '#E4251E' });
        tx(globo, 0, 9, '?', { class: 'gl-p', 'text-anchor': 'middle', 'font-family': 'Faible,Roboto,sans-serif', 'font-weight': 900, 'font-size': 32, fill: T.med });
      });
      for (let k = 0; k < 2; k++) el('path', { class: 'estrella e' + (k + 1), d: estrella(s.x + s.w / 2 - 22 + k * 44, 198, 17) }, gr);
    });
    return { svg, g, gente };
  }
  /* UNA ESCENA POR SITUACIÓN: el sector a pantalla completa, con sus muebles grandes y sus dos personas */
  function escenaSector(padre, id, datos) {
    const S = SECTORES[id], svg = el('svg', { viewBox: '0 0 1000 640', class: 'suc diapo', role: 'img', 'aria-label': 'El sector ' + S.nombre }, padre);
    const defs = el('defs', {}, svg), pat = el('pattern', { id: 'dp-pat-' + id, width: 70, height: 70, patternUnits: 'userSpaceOnUse' }, defs);
    el('circle', { cx: 18, cy: 18, r: 8, fill: '#FFFFFF', opacity: .7 }, pat); el('circle', { cx: 53, cy: 53, r: 4, fill: '#FFFFFF', opacity: .55 }, pat);
    const luz = el('radialGradient', { id: 'dp-luz-' + id }, defs);
    el('stop', { offset: 0, 'stop-color': '#FFFFFF', 'stop-opacity': .95 }, luz); el('stop', { offset: 1, 'stop-color': '#FFFFFF', 'stop-opacity': 0 }, luz);
    el('rect', { x: 0, y: 0, width: 1000, height: 640, fill: T.fondo }, svg);
    el('rect', { x: 0, y: 0, width: 1000, height: 560, fill: `url(#dp-pat-${id})` }, svg);
    el('rect', { x: 0, y: 560, width: 1000, height: 80, fill: T.lav }, svg);
    for (let x = -40; x < 1040; x += 90) el('path', { d: `M${x} 560l-26 80`, stroke: '#C9D5E8', 'stroke-width': 3 }, svg);
    el('path', { d: 'M0 560H1000', stroke: T.cla, 'stroke-width': 4 }, svg);
    const g = el('g', { class: 'sec' }, svg);
    el('ellipse', { class: 'brillo', cx: 500, cy: 330, rx: 520, ry: 330, fill: `url(#dp-luz-${id})` }, g);
    /* el cartel del sector y sus estrellas */
    el('rect', { x: 330, y: 26, width: 340, height: 64, rx: 32, class: 'cartel' }, g);
    tx(g, 500, 70, S.nombre.toUpperCase(), { 'text-anchor': 'middle', 'font-family': 'Roboto,sans-serif', 'font-weight': 700, 'font-size': 30, 'letter-spacing': 4, class: 'cartel-t' });
    for (let k = 0; k < 2; k++) el('path', { class: 'estrella e' + (k + 1), d: estrella(476 + k * 48, 120, 18) }, g);
    /* los muebles: los mismos dibujos, grandes, al centro */
    const mueble = el('g', { class: 'mueble' }, g);
    if (id === 'salon') {
      if (datos.gondolaFrio) el('image', { href: datos.gondolaFrio, x: 300, y: 170, width: 260, height: 390, preserveAspectRatio: 'xMidYMax meet' }, mueble);
      if (datos.gondola) el('image', { href: datos.gondola, x: 520, y: 330, width: 260, height: 230, preserveAspectRatio: 'xMidYMax meet' }, mueble);
    } else {
      const k = { entrada: .68, cajas: 1.6, carniceria: .8, verduleria: 1.6 }[id] || 1;
      const inner = el('g', { transform: `translate(${500 - 150 * k} ${560 - 780 * k}) scale(${k})` }, mueble);
      DIBUJOS[id](inner, { x: 0, w: 300 });
    }
    /* las dos personas del banco, grandes */
    const pj = (datos.personajes && datos.personajes[id]) || [], gente = {};
    [['f', 40, espeja(datos) && ['cajas', 'verduleria'].includes(id)], ['m', 760, espeja(datos) && !['cajas', 'verduleria'].includes(id)]].forEach(([q, x, espejo], k) => {
      const p = el('g', { class: 'pj', 'data-animo': 'neutro' }, g); gente[q] = p;
      el('ellipse', { cx: x + 100, cy: 566, rx: 80, ry: 12, fill: 'rgba(30,45,70,.16)' }, p);
      const cuerpo = el('g', { class: 'pj-cuerpo' }, p);
      if (pj[k]) el('image', { href: pj[k], x, y: 120, width: 200, height: 444, preserveAspectRatio: 'xMidYMax meet', transform: espejo ? `translate(${2 * x + 200} 0) scale(-1 1)` : '' }, cuerpo);
      const globo = el('g', { class: 'pj-globo' }, el('g', { transform: `translate(${x + 100} 98)` }, p));
      el('path', { d: 'M-30 -30 H30 Q40 -30 40 -20 V12 Q40 22 30 22 H10 L0 36 L-10 22 H-30 Q-40 22 -40 12 V-20 Q-40 -30 -30 -30 Z', fill: '#FFFFFF', stroke: T.osc, 'stroke-width': 4 }, globo);
      tx(globo, 0, 10, '!', { class: 'gl-n', 'text-anchor': 'middle', 'font-family': 'Faible,Roboto,sans-serif', 'font-weight': 900, 'font-size': 38, fill: '#E4251E' });
      tx(globo, 0, 10, '♥', { class: 'gl-f', 'text-anchor': 'middle', 'font-size': 36, fill: '#E4251E' });
      tx(globo, 0, 11, '?', { class: 'gl-p', 'text-anchor': 'middle', 'font-family': 'Faible,Roboto,sans-serif', 'font-weight': 900, 'font-size': 38, fill: T.med });
    });
    return { svg, g, gente };
  }
  /* Dar vuelta a la mitad de las personas para que se miren entre ellas; `espejar: false` si son de frente (llevan texto, como el logo de COTO). */
  const espeja = (datos) => !(datos && datos.espejar === false);
  const estrella = (cx, cy, r) => { let d = ''; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * .45 : r; d += (k ? 'L' : 'M') + (cx + rr * Math.cos(a)).toFixed(1) + ' ' + (cy + rr * Math.sin(a)).toFixed(1); } return d + 'Z'; };
  /* los muebles, planos y en un solo color (como el bar y el gimnasio de los minijuegos) */
  const DIBUJOS = {
    entrada(p, s) {
      const x = s.x + 40, y = 260, w = s.w - 80;
      el('rect', { x: x - 10, y: y - 14, width: w + 20, height: PISO - y + 14, rx: 10, fill: T.med }, p);
      el('rect', { x, y, width: w / 2 - 4, height: PISO - y, fill: T.lav }, p);
      el('rect', { x: x + w / 2 + 4, y, width: w / 2 - 4, height: PISO - y, fill: T.lav }, p);
      el('rect', { x: x + 16, y: y + 30, width: 16, height: 120, rx: 8, fill: '#FFFFFF', opacity: .8 }, p);
      el('rect', { x: x + w / 2 + 20, y: y + 30, width: 16, height: 120, rx: 8, fill: '#FFFFFF', opacity: .8 }, p);
      el('rect', { x: x + w / 2 - 60, y: y - 70, width: 120, height: 40, rx: 20, fill: T.osc }, p);
      tx(p, x + w / 2, y - 42, '¡HOLA!', { 'text-anchor': 'middle', 'font-family': 'Roboto,sans-serif', 'font-weight': 700, 'font-size': 20, fill: '#FFFFFF' });
    },
    cajas(p, s) {
      for (let k = 0; k < 2; k++) {
        const x = s.x + 26 + k * 150, y = PISO - 130;
        el('rect', { x, y, width: 120, height: 130, rx: 8, fill: T.med }, p);
        el('rect', { x: x - 6, y: y - 12, width: 132, height: 18, rx: 6, fill: T.osc }, p);
        el('rect', { x: x + 34, y: y - 76, width: 52, height: 44, rx: 6, fill: T.osc }, p);
        el('rect', { x: x + 41, y: y - 69, width: 38, height: 22, rx: 3, fill: T.lav }, p);
        el('rect', { x: x + 55, y: y - 32, width: 10, height: 22, fill: T.osc }, p);
        el('circle', { cx: x + 60, cy: 300, r: 22, fill: T.osc }, p);
        tx(p, x + 60, 308, String(k + 1), { 'text-anchor': 'middle', 'font-family': 'Faible,Roboto,sans-serif', 'font-weight': 900, 'font-size': 24, fill: '#FFFFFF' });
      }
    },
    carniceria(p, s) {
      const x = s.x + 20, y = PISO - 150, w = s.w - 40;
      el('rect', { x, y: 250, width: w, height: 12, rx: 6, fill: T.osc }, p);
      for (let k = 0; k < 5; k++) { const hx = x + 30 + k * (w - 60) / 4; el('path', { d: `M${hx} 262v18`, stroke: T.osc, 'stroke-width': 4 }, p); el('path', { d: `M${hx} 280 q22 10 16 46 q-6 30 -16 30 q-10 0 -16 -30 q-6 -36 16 -46 z`, fill: T.med }, p); el('ellipse', { cx: hx, cy: 320, rx: 6, ry: 10, fill: T.lav }, p); }
      el('rect', { x, y, width: w, height: 150, rx: 10, fill: T.osc }, p);
      el('rect', { x: x + 12, y: y + 14, width: w - 24, height: 64, rx: 6, fill: T.lav }, p);
      for (let k = 0; k < 5; k++) el('ellipse', { cx: x + 36 + k * (w - 72) / 4, cy: y + 58, rx: 18, ry: 11, fill: T.med }, p);
    },
    verduleria(p, s) {
      for (let f = 0; f < 2; f++) for (let k = 0; k < 3; k++) {
        const x = s.x + 22 + k * 88, y = PISO - 76 - f * 96;
        el('rect', { x, y, width: 80, height: 64, rx: 6, fill: f ? T.med : T.osc }, p);
        el('path', { d: `M${x + 8} ${y + 22}h64M${x + 8} ${y + 42}h64`, stroke: T.cla, 'stroke-width': 3, 'stroke-linecap': 'round' }, p);
        for (let j = 0; j < 3; j++) el('circle', { cx: x + 16 + j * 24, cy: y - 8, r: 13, fill: [T.cla, T.lav, T.med][(f + k + j) % 3], stroke: T.osc, 'stroke-width': 2 }, p);
      }
    }
  };

  /* ── EL SONIDO (generado: sin archivos) ──────────────────────────────────────── */
  let ac = null, conSonido = true, musica = 0;
  const audio = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { ac = null; } return ac; };
  const nota = (f, t, d, tipo = 'triangle', v = .12) => { const c = audio(); if (!c || !conSonido) return; const o = c.createOscillator(), g = c.createGain(), t0 = c.currentTime + t; o.type = tipo; o.frequency.value = f; g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + .015); g.gain.exponentialRampToValueAtTime(.0001, t0 + d); o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + d + .05); };
  const SON = {
    bien: () => { nota(660, 0, .14); nota(880, .1, .18); nota(1320, .2, .25, 'sine', .08); },
    mal: () => { nota(240, 0, .2, 'sawtooth', .05); nota(180, .14, .3, 'sawtooth', .05); },
    racha: () => [784, 988, 1175, 1568].forEach((f, k) => nota(f, k * .07, .2, 'square', .05)),
    cuenta: (fin) => nota(fin ? 1046 : 523, 0, fin ? .5 : .16, 'square', .06),
    fin: () => [523, 659, 784, 1047, 1319].forEach((f, k) => nota(f, k * .13, .4)),
    tic: () => nota(1400, 0, .03, 'square', .025)
  };
  function arrancarMusica() {
    pararMusica(); const pasos = [261.6, 329.6, 392, 523.2, 392, 329.6, 293.7, 349.2], bajo = [130.8, 130.8, 110, 110, 87.3, 87.3, 98, 98]; let n = 0;
    musica = setInterval(() => { if (!conSonido) return; nota(pasos[n % 8], 0, .16, 'triangle', .035); if (n % 2 === 0) nota(bajo[(n / 2) % 8 | 0], 0, .3, 'sine', .05); n++; }, 230);
  }
  const pararMusica = () => { clearInterval(musica); musica = 0; };

  /* ── LA CÁMARA ─────────────────────────────────────────────────────────────── */
  let anim = 0;
  function camara(svg, sec, inm, dur = 900) {
    let fin = [0, 0, 1600, 900];
    if (sec) {
      const asp = (svg.clientHeight || 1) / (svg.clientWidth || 1), S = SECTORES[sec], cx = S.x + S.w / 2;
      let w = S.w + 140, h = Math.max(720, w * asp); w = h / asp;
      if (w > 1600) { w = 1600; h = w * asp; }
      fin = [Math.max(0, Math.min(1600 - w, cx - w / 2)), Math.min(100, 900 - h), w, h];
    }
    const ini = (svg.getAttribute('viewBox') || '0 0 1600 900').split(' ').map(Number);
    cancelAnimationFrame(anim);
    if (inm) { svg.setAttribute('viewBox', fin.join(' ')); return; }
    const t0 = performance.now();
    const paso = (a) => { const t = Math.min(1, (a - t0) / dur), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; svg.setAttribute('viewBox', ini.map((x, j) => (x + (fin[j] - x) * e).toFixed(1)).join(' ')); if (t < 1) anim = requestAnimationFrame(paso); };
    anim = requestAnimationFrame(paso);
  }

  /* ── EFECTOS: los fuegos del final y las chispas de un acierto ──────────────── */
  function fuegos(caja, cuantos = 6) {
    const cv = document.createElement('canvas'); cv.className = 'jg-fuegos'; caja.appendChild(cv);
    const r = caja.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); cv.width = r.width * d; cv.height = r.height * d;
    const g = cv.getContext('2d'); g.scale(d, d);
    const cols = ['#006EA0', '#4B8AAF', '#F0AA0A', '#E4251E', '#8DB92E', '#96A5BE'], P = [];
    const boom = (x, y) => { for (let k = 0; k < 46; k++) { const a = Math.random() * 6.28, v = 1.5 + Math.random() * 3.5; P.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, c: cols[k % cols.length], vida: 1 }); } };
    for (let k = 0; k < cuantos; k++) setTimeout(() => { boom(r.width * (.15 + Math.random() * .7), r.height * (.15 + Math.random() * .4)); SON.tic(); }, k * 320);
    const t0 = performance.now();
    const f = (a) => { g.clearRect(0, 0, r.width, r.height); P.forEach((p) => { p.x += p.vx; p.y += p.vy; p.vy += .06; p.vida -= .012; if (p.vida > 0) { g.globalAlpha = p.vida; g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, 3.4, 0, 7); g.fill(); } });
      if (a - t0 < cuantos * 320 + 2600) requestAnimationFrame(f); else cv.remove(); };
    requestAnimationFrame(f);
  }
  function flota(caja, x, y, texto, clase) {   // el «+1» que sube, como en los minijuegos
    const r = caja.getBoundingClientRect(), d = document.createElement('span'); d.className = 'jg-flota ' + (clase || ''); d.textContent = texto;
    d.style.left = (x - r.left) + 'px'; d.style.top = (y - r.top) + 'px'; caja.appendChild(d); setTimeout(() => d.remove(), 1100);
  }

  /* ── EL JUEGO ──────────────────────────────────────────────────────────────── */
  const MEDALLAS = [[10, 'Sucursal perfecta', 'Resolviste todo: conocés el Área de punta a punta.'], [7, 'Gran turno', 'La sucursal brilla: casi todo resuelto.'],
    [4, 'Buen comienzo', 'Ya encendiste buena parte de la sucursal.'], [0, 'Mañana es otro día', 'Repasá los programas: están todos en el Área.']];
  const VIDAS = 6;   // de a mitades: tres corazones
  function jugar(cont, datos, op = {}) {
    /* `porPartida`: cuántas situaciones juega cada uno, al azar en cada intento (primero una por sector, para que
       se enciendan todos); sin `porPartida`, todas. */
    const mezcla = (a) => { for (let j = a.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [a[j], a[k]] = [a[k], a[j]]; } return a; };
    let sit = mezcla(datos.situaciones.slice());
    if (datos.porPartida && datos.porPartida < sit.length) {
      const uno = [], vistos = new Set(); sit.forEach((s) => { if (!vistos.has(s.sector)) { vistos.add(s.sector); uno.push(s); } });
      sit = mezcla(mezcla(uno).concat(sit.filter((s) => !uno.includes(s))).slice(0, datos.porPartida));
    }
    /* `segundosPorPregunta` (02/12): cada situación tiene su reloj; si se acaba, cuenta como sin responder y pasa a la siguiente.
       Sin él, un reloj para toda la partida (`segundos`). */
    const porPreg = +datos.segundosPorPregunta || 0, total = porPreg || datos.segundos || 120, N = sit.length, cor = datos.corazones || {};
    const ico = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
    cont.innerHTML = `<div class="jg mj" style="--cat:${esc(datos.color || '#006EA0')}">
      <div class="mj-hud">
        <div class="caja"><b>Situación</b><span class="valor"><span id="jg-i">0</span>/${N}</span><span class="barra"><i id="jg-avance"></i></span></div>
        <div class="caja"><b>Aciertos</b><span class="valor"><svg class="trofeo" viewBox="0 0 24 24" aria-hidden="true"><path fill="#F0AA0A" d="M7 3h10v2h3v3a4 4 0 0 1-4 4h-.3A5 5 0 0 1 13 14.9V17h3v3H8v-3h3v-2.1A5 5 0 0 1 7.3 12H7a4 4 0 0 1-4-4V5h3V3zm-1 4v1a2 2 0 0 0 1.2 1.8A6 6 0 0 1 7 8V7H6zm12 0v1c0 .6-.1 1.2-.2 1.8A2 2 0 0 0 19 8V7h-1z"/></svg><span id="jg-ok">0</span></span></div>
        <div class="caja"><b>Vidas</b><span class="vidas" id="jg-vidas"></span></div>
        <div class="caja caja-t"><b>Tiempo</b><span class="valor"><span id="jg-seg">${total}</span><small>s</small></span><span class="barra"><i id="jg-barra" style="width:100%"></i></span></div>
        <div class="mj-esquina"><button type="button" class="redondo" id="jg-son" aria-label="Silenciar">${ico('M4 9v6h4l5 4V5L8 9H4z M16 9a4 4 0 0 1 0 6')}</button>${op.salir ? `<button type="button" class="redondo" id="jg-salir" aria-label="Salir del juego">${ico('M6 6l12 12M18 6L6 18')}</button>` : ''}</div>
      </div>
      <div class="jg-escena" id="jg-escena"><div class="jg-diapos" id="jg-diapos"></div><p class="consigna" id="jg-consigna">${esc(datos.consigna || 'Tocá el programa del Área que ayuda a cada persona')}</p><div class="mj-banda" id="jg-banda"><b></b><span></span></div><div class="mj-cuenta" id="jg-cuenta"></div></div>
      <div class="jg-carta" id="jg-carta"></div>
    </div>`;
    const $ = (s) => cont.querySelector(s), escenaEl = $('#jg-escena');
    const E = escena(escenaEl, datos), carta = $('#jg-carta');
    const res = { aciertos: 0, ms: 0, sectores: {}, fin: false, respuestas: [] };
    let i = -1, t0 = 0, extra = 0, reloj = 0, cerrado = false, racha = 0, vidas = VIDAS, tPreg = 0, respondida = true;
    camara(E.svg, null, true);
    const pintarVidas = (pierde) => { $('#jg-vidas').innerHTML = [0, 1, 2].map((k) => { const ll = Math.max(0, Math.min(2, vidas - k * 2)); return `<span class="vida${pierde && k === Math.floor(vidas / 2) ? ' pierde' : ''}"><img class="v-vacio" src="${esc(cor.vacio || '')}" alt=""><span class="v-lleno" style="width:${ll * 50}%"><img src="${esc(cor.lleno || '')}" alt=""></span></span>`; }).join(''); };
    pintarVidas();
    $('#jg-son').onclick = () => { conSonido = !conSonido; $('#jg-son').classList.toggle('apagado', !conSonido); $('#jg-son').setAttribute('aria-label', conSonido ? 'Silenciar' : 'Activar el sonido'); };
    if (op.salir) $('#jg-salir').onclick = () => { parar(); op.salir(); };
    let tBanda = 0;
    const banda = (t, x, ms = 1300) => { const b = $('#jg-banda'); b.querySelector('b').textContent = t; b.querySelector('span').textContent = x || ''; b.classList.add('ve'); clearTimeout(tBanda); tBanda = setTimeout(() => b.classList.remove('ve'), ms); };
    const restan = () => porPreg ? Math.max(0, porPreg - (performance.now() - tPreg) / 1000) : Math.max(0, total + extra - (performance.now() - t0) / 1000);
    const tick = () => {
      if (porPreg && respondida) return;
      const q = restan(); $('#jg-seg').textContent = Math.ceil(q); $('#jg-barra').style.width = (q / (porPreg || total + extra) * 100) + '%'; cont.classList.toggle('apurado', q < (porPreg ? 6 : 15));
      if (!q) { if (porPreg) seAcabo(); else terminar(); }
    };
    /* se acabó el tiempo de esta pregunta: cuenta como sin responder (sin perder vida) y sigue */
    function seAcabo() {
      if (cerrado || respondida) return; respondida = true; racha = 0;
      const s = sit[i]; carta.querySelectorAll('.jg-ops button').forEach((x) => { x.disabled = true; if (+x.dataset.j === s.correcta) x.classList.add('bien'); });
      res.respuestas.push({ s: i, bien: false }); banda('¡Se acabó el tiempo!', 'Era: ' + s.opciones[s.correcta], 1800); SON.mal();
      if (op.alAvanzar) op.alAvanzar({ aciertos: res.aciertos, ms: Math.round(performance.now() - t0), sectores: { ...res.sectores }, fin: false });
      setTimeout(siguiente, 2300);
    }
    /* la tarjeta de inicio, como la de los minijuegos */
    const pj0 = (datos.personajes && datos.personajes.entrada && datos.personajes.entrada[1]) || '';
    carta.innerHTML = `<div class="mj-tarjeta"><div class="mj-tarjeta-hd"><small>${esc(datos.tag || 'Juego en vivo')}</small><h2>${esc(datos.tituloJuego || 'Encendé la sucursal')}</h2></div>
      <div class="mj-tarjeta-bd"><div class="inicio-cuerpo">${pj0 ? `<img src="${esc(pj0)}" alt="">` : ''}<p>${md(datos.instrucciones || '')}</p></div>
      <div class="pasos"><div class="paso"><i>1</i><p><b>${N}</b> personas necesitan algo.</p></div><div class="paso"><i>2</i><p>Tocá el programa que las ayuda.</p></div><div class="paso"><i>3</i><p>${porPreg ? `<b>${porPreg} s</b> por pregunta. Cada error: <b>media vida</b>.` : 'Tres seguidas: <b>+5 s</b>. Cada error: <b>media vida</b>.'}</p></div></div>
      <div class="acciones"><button type="button" class="btn" id="jg-go">Empezar</button></div></div></div>`;
    $('#jg-go').onclick = () => {
      audio(); carta.innerHTML = '<p class="jg-preg">La sucursal está abriendo…</p>';
      camara(E.svg, 'entrada', false, 700);
      setTimeout(() => camara(E.svg, 'salon', false, 1500), 750);
      setTimeout(() => camara(E.svg, null, false, 700), 2300);
      const c = $('#jg-cuenta');
      [3, 2, 1, 0].forEach((n, k) => setTimeout(() => { c.innerHTML = `<span>${n || '¡Ya!'}</span>`; SON.cuenta(!n); if (!n) setTimeout(() => { c.innerHTML = ''; }, 650); }, 600 + k * 850));
      setTimeout(() => { t0 = performance.now(); reloj = setInterval(tick, 200); arrancarMusica(); siguiente(); }, 600 + 3 * 850 + 300);
    };
    let D = null;
    function siguiente() {
      i++;
      if (i >= N || cerrado) return terminar();
      const s = sit[i]; tPreg = performance.now(); respondida = false; if (porPreg) tick();
      /* la diapo nueva entra de costado; la anterior sale */
      const caja = $('#jg-diapos'), vieja = caja.firstElementChild, nueva = document.createElement('div');
      nueva.className = 'jg-diapo entra'; caja.appendChild(nueva);
      D = escenaSector(nueva, s.sector, datos);
      if (res.sectores[s.sector]) { D.g.classList.add('on'); D.g.classList.toggle('pleno', res.sectores[s.sector] >= 2); }
      cont.classList.add('en-diapo');
      if (vieja) { vieja.classList.add('sale'); setTimeout(() => vieja.remove(), 600); }
      const P = D.gente[s.quien || 'f'];
      $('#jg-i').textContent = i + 1; $('#jg-avance').style.width = (i / N * 100) + '%';
      P.classList.add('habla'); P.dataset.animo = 'neutro'; D.g.classList.add('foco');
      carta.innerHTML = `<div class="mj-tarjeta dice"><div class="mj-tarjeta-hd"><small>${esc(SECTORES[s.sector].nombre)} · ${s.quien === 'm' ? 'él' : 'ella'} dice</small><h2>«${esc(s.texto)}»</h2></div>
        <div class="mj-tarjeta-bd"><div class="jg-ops">${s.opciones.map((o, j) => `<button type="button" class="op" data-j="${j}"><i>${'ABC'[j]}</i><span>${esc(o)}</span></button>`).join('')}</div></div></div>`;
      carta.querySelectorAll('.jg-ops button').forEach((b) => b.onclick = (ev) => responder(+b.dataset.j, b, ev));
    }
    function responder(j, b, ev) {
      if (cerrado) return;
      if (respondida && porPreg) return; respondida = true;
      const s = sit[i], bien = j === s.correcta, P = D.gente[s.quien || 'f'];
      carta.querySelectorAll('.jg-ops button').forEach((x) => { x.disabled = true; if (+x.dataset.j === s.correcta) x.classList.add('bien'); });
      res.respuestas.push({ s: i, bien });
      if (bien) {
        res.aciertos++; racha++; res.sectores[s.sector] = (res.sectores[s.sector] || 0) + 1;
        E.g[s.sector].classList.add('on'); E.g[s.sector].classList.toggle('pleno', res.sectores[s.sector] >= 2);
        D.g.classList.add('on'); D.g.classList.toggle('pleno', res.sectores[s.sector] >= 2);
        const otro = D.gente[(s.quien || 'f') === 'f' ? 'm' : 'f']; otro.dataset.animo = 'feliz';
        P.dataset.animo = 'feliz'; P.classList.remove('salta'); void P.getBBox(); P.classList.add('salta');
        $('#jg-ok').textContent = res.aciertos; SON.bien(); if (ev) flota(cont, ev.clientX, ev.clientY, '+1', 'bien');
        if (racha && racha % 3 === 0) { if (!porPreg) extra += 5; banda(`¡Racha de ${racha}!`, porPreg ? '¡Imparable!' : '+5 segundos'); SON.racha(); }
      } else {
        racha = 0; b.classList.add('mal'); P.dataset.animo = 'preocupado'; P.classList.remove('tiembla'); void P.getBBox(); P.classList.add('tiembla'); SON.mal();
        vidas--; pintarVidas(true); cont.classList.remove('golpe'); void cont.offsetWidth; cont.classList.add('golpe');
        if (ev) flota(cont, ev.clientX, ev.clientY, '−½ vida', 'mal');
      }
      if (s.dato) carta.querySelector('.mj-tarjeta-bd').insertAdjacentHTML('beforeend', `<p class="jg-dato ${bien ? 'si' : 'no'}">${bien ? '¡Bien!' : 'Era otra.'} ${md(s.dato)}</p>`);
      if (op.alAvanzar) op.alAvanzar({ aciertos: res.aciertos, ms: Math.round(performance.now() - t0), sectores: { ...res.sectores }, fin: false });
      if (vidas <= 0) { banda('¡Sin vidas!', 'Se terminó tu turno', 1500); return setTimeout(terminar, 1500); }
      setTimeout(siguiente, bien ? 1600 : 2300);
    }
    function terminar() {
      if (cerrado) return; cerrado = true; clearInterval(reloj); pararMusica();
      res.ms = Math.round(performance.now() - t0); res.fin = true;
      $('#jg-avance').style.width = '100%';
      cont.classList.remove('en-diapo'); const dp = $('#jg-diapos'); if (dp) dp.innerHTML = '';
      Object.values(E.g).forEach((g) => g.classList.remove('foco'));
      Object.values(E.gente).forEach((x) => { x.f.classList.remove('habla'); x.m.classList.remove('habla'); });
      Object.keys(E.g).forEach((id) => { if (res.sectores[id]) { E.gente[id].f.dataset.animo = 'feliz'; E.gente[id].m.dataset.animo = 'feliz'; } });
      camara(E.svg, null, false, 1200); SON.fin(); cont.classList.add('final');
      if (res.aciertos >= Math.ceil(N / 2)) setTimeout(() => fuegos(escenaEl, res.aciertos === N ? 9 : 5), 600);
      const m = MEDALLAS.find(([min]) => res.aciertos >= min * N / 10), nSec = Object.keys(res.sectores).length;
      carta.innerHTML = `<div class="mj-tarjeta"><div class="mj-tarjeta-hd${res.aciertos >= N / 2 ? '' : ' oscuro'}"><small>Tu turno terminó</small><h2>${esc(m[1])}</h2></div>
        <div class="mj-tarjeta-bd"><p>${esc(m[2])}</p>
        <div class="cifras"><div class="cifra"><b>${res.aciertos}/${N}</b><span>aciertos</span></div><div class="cifra"><b>${nSec}/5</b><span>sectores encendidos</span></div><div class="cifra"><b>${Math.round(res.ms / 1000)}</b><span>segundos</span></div></div>
        <p class="jg-mira">${esc(op.final || 'Mirá la pantalla grande: ahí está la sucursal de todos.')}</p>
        ${op.continuar ? `<button type="button" class="btn jg-continuar" id="jg-continuar">${esc(op.textoContinuar || 'Continuar')} <span aria-hidden="true">→</span></button>` : ''}
        <details class="jg-repaso"><summary>Los programas del Área en tu partida</summary><ul>${sit.map((s, k) => { const r = res.respuestas.find((x) => x.s === k); return `<li class="${r ? (r.bien ? 'si' : 'no') : 'nada'}"><b>${esc(s.opciones[s.correcta])}</b> ${md(s.dato || '')}</li>`; }).join('')}</ul></details></div></div>`;
      if (op.continuar) { const bc = $('#jg-continuar'); bc.onclick = () => op.continuar(); setTimeout(() => bc.focus(), 900); }
      if (op.alTerminar) op.alTerminar({ aciertos: res.aciertos, ms: res.ms, sectores: { ...res.sectores }, fin: true });
    }
    function parar() { cerrado = true; clearInterval(reloj); pararMusica(); }
    return { parar };
  }

  /* ── LA SUCURSAL DE TODOS (pantalla grande) ──────────────────────────────────── */
  function sucursalDeTodos(padre, datos) {
    const E = escena(padre, datos), pct = {};
    Object.entries(SECTORES).forEach(([id, s]) => {
      pct[id] = el('text', { x: s.x + s.w / 2, y: 238, 'text-anchor': 'middle', class: 'pct', 'font-family': 'Faible,Roboto,sans-serif', 'font-weight': 900, 'font-size': 46, 'paint-order': 'stroke', stroke: '#FFFFFF', 'stroke-width': 12, 'stroke-linejoin': 'round' }, E.g[id]);
    });
    return {
      /* antes de jugar: la cámara recorre los sectores y cada uno se prende un momento */
      recorrer() {
        const ids = Object.keys(SECTORES); let n = 0, vivo = true;
        const paso = () => { if (!vivo) return; Object.values(E.g).forEach((g) => g.classList.remove('foco', 'on')); const id = ids[n % (ids.length + 1)];
          if (id) { E.g[id].classList.add('on', 'foco'); E.gente[id].f.dataset.animo = 'feliz'; E.gente[id].m.dataset.animo = 'feliz'; camara(E.svg, id, false, 1300); }
          else { Object.values(E.gente).forEach((x) => { x.f.dataset.animo = 'neutro'; x.m.dataset.animo = 'neutro'; }); camara(E.svg, null, false, 1300); }
          n++; t = setTimeout(paso, 2600); };
        let t = setTimeout(paso, 700);
        return () => { vivo = false; clearTimeout(t); Object.values(E.g).forEach((g) => g.classList.remove('foco', 'on')); camara(E.svg, null, true); };
      },
      pintar(juegos, encender) {
        const lista = Object.values(juegos || {}), n = lista.length;
        Object.keys(SECTORES).forEach((id) => {
          const c = lista.filter((r) => r && r.sectores && r.sectores[id]).length, on = encender || (n > 0 && c > 0);
          E.g[id].classList.toggle('on', on); E.g[id].classList.toggle('pleno', encender || (n > 0 && c / n >= .5));
          E.gente[id].f.dataset.animo = on ? 'feliz' : 'neutro'; E.gente[id].m.dataset.animo = on ? 'feliz' : 'neutro';
          pct[id].textContent = n ? Math.round((c / n) * 100) + '%' : '';
        });
      }
    };
  }

  return { escena, escenaSector, jugar, sucursalDeTodos, SECTORES };
})();

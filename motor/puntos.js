/* puntos.js — el motor del molde «Los puntos» (presentaciones/puntos). No se edita por presentación.
   ------------------------------------------------------------
   LA MECÁNICA. Un solo campo de puntos donde 1 punto = 1 persona. Cada pantalla le pide al campo una FORMA
   (un bloque, columnas, personas, una figura, la foto en trama) y los puntos viajan hasta ella. El panel de la
   izquierda cuenta el número protagonista. Los pasos (cada «siguiente» del control remoto) muestran detalles o
   cambian la forma.

   EL CONTRATO. Todo lo propio de la presentación está en contenido.js (window.PUNTOS). Las formas son datos:
     { tipo: 'nube' | 'fondo' | 'bloque' | 'columnas' | 'personas' | 'sucursales' | 'figura' | 'trama' | 'heroe' | 'publico', … }
   Para las herramientas del kit (encaje-presentacion, exportar-presentacion) expone lo mismo que el molde de
   siempre: irA, CAPITULOS, flujo, LINEAL, E, NOMBRE_ARCHIVO, sinFuente y autoIniciar; cada pantalla es un
   `#escenario .slide`.

   EL PÚBLICO. Con #publico en el link (el QR), la misma página se vuelve la vista del celular: sigue a la
   pantalla grande y responde el juego. La sala la pone sala.js (Firebase si contenido.js trae su
   configuración; si no, entre pestañas del mismo navegador, para probar). */
(function () {
  'use strict';
  const C = window.PUNTOS;
  if (!C) { document.body.textContent = 'Falta contenido.js (window.PUNTOS).'; return; }
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const md = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/__(.+?)__/g, '<em>$1</em>').replace(/\(\((.+?)\)\)/g, '<span>$1</span>').replace(/==(.+?)==/g, '<mark>$1</mark>').replace(/\[\[(\w+)\]\]/g, (m, c) => `<i class="sw in" style="background:${colorDe(c)}"></i>`);
  const pad = (n) => String(n).padStart(2, '0');
  const PUBLICO = location.hash === '#publico';
  document.title = C.titulo || 'Presentación';
  document.body.classList.toggle('publico', PUBLICO);
  /* LAS ESCENAS: cada tema tiene su fondo (y los puntos cambian de color con él). Paleta de Aprendizaje. */
  const ESCENAS = {
    papel: { fondo: '#FFFFFF', puntos: { medio: '#4B8AAF', claro: '#1E2D46', azul: '#006EA0', gris: '#B9C4D8', deep: '#00466E' }, luz: 'rgba(0,110,160,.10)', claro: true },
    claro: { fondo: '#EBF0FF', puntos: { medio: '#4B8AAF', claro: '#1E2D46', azul: '#006EA0', gris: '#A9B6CE', deep: '#00466E' }, luz: 'rgba(255,255,255,.9)', claro: true },
    azul: { fondo: '#006EA0', puntos: { medio: '#96A5BE', claro: '#FFFFFF', azul: '#1E2D46', gris: '#4B8AAF', deep: '#1E2D46' }, luz: 'rgba(255,255,255,.14)' },
    noche: { fondo: '#1E2D46', puntos: { medio: '#4B8AAF', claro: '#EBF0FF', azul: '#006EA0', gris: '#96A5BE', deep: '#00466E' }, luz: 'rgba(0,110,160,.3)' }
  };
  let ESC = ESCENAS.noche, escActual = null;
  const colorDe = (c) => ESC.puntos[c] || (c && c[0] === '#' ? c : ESC.puntos.medio);

  /* ── las pantallas, con los pasos del juego ya desplegados ─────────────────── */
  const PARADAS = C.paradas.map((p) => {
    if (p.tipo === 'escenario') return { ...p, pasos: [{ fase: 'jugando' }, { fase: 'ranking' }] };
    if (p.tipo !== 'juego') return p;
    const pasos = [];
    p.rondas.forEach((r, j) => { pasos.push({ ronda: j, fase: 'armando' }, { ronda: j, fase: 'revelado' }); });
    pasos.push({ fase: 'resultados' });
    return { ...p, pasos };
  });
  const pasos = (i) => PARADAS[i].pasos || [];

  /* ── el decorado: grano, viñeta, el filtro duotono ─────────────────────────── */
  document.body.insertAdjacentHTML('beforeend', `<div class="vineta" aria-hidden="true"></div><div class="grano" aria-hidden="true"></div>
    <svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="duo" color-interpolation-filters="sRGB">
    <feColorMatrix type="matrix" values=".3 .59 .11 0 0 .3 .59 .11 0 0 .3 .59 .11 0 0 0 0 0 1 0"/>
    <feComponentTransfer><feFuncR type="table" tableValues=".118 0 .922"/><feFuncG type="table" tableValues=".176 .431 .941"/><feFuncB type="table" tableValues=".275 .627 1"/></feComponentTransfer></filter></svg>`);

  /* ── EL CAMPO DE PUNTOS ──────────────────────────────────────────────────── */
  const cv = $('#lienzo'), cx = cv.getContext('2d'), zona = $('#zona'), halo = $('#halo');
  const imgJuego = document.createElement('img'); imgJuego.id = 'img-juego'; imgJuego.alt = ''; imgJuego.hidden = true; cv.before(imgJuego);
  const N = C.puntosMax || 3500, P = [];
  let W = 0, H = 0;
  for (let n = 0; n < N; n++) P.push({ x: innerWidth * .7 + Math.random() * 4, y: innerHeight * .45 + Math.random() * 4, r: 0, a: 0, c: 'medio', s: 0, f: null, de: null, t0: 0, d: 1 });
  function tam() { const dpr = Math.min(1.5, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  const SPR = {};
  /* los estilos: 'p' persona (cabeza y hombros), 'c' cuadro (una sucursal), 'a' anillo, 'd' rombo, 'o' punto lleno; sin estilo, el punto */
  const sprite = (col, estilo, rad) => {
    /* el radio, redondeado a medio píxel: cada radio distinto era un lienzo nuevo guardado para siempre y, con miles de
       puntos de tamaño al azar, el celular se quedaba sin memoria (Chrome se cerraba, 02/12) */
    rad = Math.max(.5, Math.round(rad * 2) / 2);
    const k = col + (estilo || '') + rad + (ESC.claro ? 'c' : ''); if (SPR[k]) return SPR[k];
    const c = document.createElement('canvas'), z = Math.max(4, Math.ceil(rad * (estilo === 'p' ? 3.8 : estilo ? 4.4 : 5.4))); c.width = c.height = z; const g = c.getContext('2d');
    const gr = g.createRadialGradient(z / 2, z / 2, 0, z / 2, z / 2, z / 2), rgb = col.match(/\w\w/g).map((h) => parseInt(h, 16)).join(',');
    if (estilo !== 'o') { gr.addColorStop(0, `rgba(${rgb},${ESC.claro ? .1 : .22})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(0, 0, z, z); }
    g.fillStyle = col; g.strokeStyle = col;
    if (estilo === 'p') {
      g.beginPath(); g.arc(z / 2, z * .33, z * .13, 0, 7); g.fill();
      g.beginPath(); g.moveTo(z * .28, z * .78); g.quadraticCurveTo(z * .28, z * .5, z / 2, z * .5); g.quadraticCurveTo(z * .72, z * .5, z * .72, z * .78); g.closePath(); g.fill();
    } else if (estilo === 'c') { const l = z * .44; g.beginPath(); g.roundRect ? g.roundRect(z / 2 - l / 2, z / 2 - l / 2, l, l, l * .18) : g.rect(z / 2 - l / 2, z / 2 - l / 2, l, l); g.fill(); }
    else if (estilo === 'a') { g.lineWidth = Math.max(1, z * .07); g.beginPath(); g.arc(z / 2, z / 2, z * .2, 0, 7); g.stroke(); }
    else if (estilo === 'o') { g.beginPath(); g.arc(z / 2, z / 2, z * .227, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(z * .44, z * .42, z * .09, 0, 7); g.fill(); }   // el punto lleno, sin brillo (la cortina)
    else if (estilo === 'd') { const l = z * .26; g.beginPath(); g.moveTo(z / 2, z / 2 - l); g.lineTo(z / 2 + l, z / 2); g.lineTo(z / 2, z / 2 + l); g.lineTo(z / 2 - l, z / 2); g.closePath(); g.fill(); }
    else { g.beginPath(); g.arc(z / 2, z / 2, z * .18, 0, 7); g.fill(); }
    return (SPR[k] = c);
  };
  const rz = () => zona.getBoundingClientRect();
  function grilla(n, r, cols) {   // n lugares en el rectángulo r, lo más grandes que entren
    let paso = Math.sqrt((r.width * r.height) / Math.max(1, n)), c = cols || Math.max(1, Math.floor(r.width / paso));
    for (let v = 0; v < 400 && Math.ceil(n / c) * paso > r.height; v++) { paso *= .97; c = cols || Math.max(1, Math.floor(r.width / paso)); }
    if (cols) paso = Math.min(paso, r.width / cols);
    const filas = Math.ceil(n / c), ox = r.left + (r.width - c * paso) / 2 + paso / 2, oy = r.top + (r.height - filas * paso) / 2 + paso / 2;
    return { paso, pos: Array.from({ length: n }, (_, k) => [ox + (k % c) * paso, oy + Math.floor(k / c) * paso]) };
  }
  /* una figura (un path SVG en un cuadro de 100) convertida en n lugares */
  const FIG = {};
  function figura(d, n, r) {
    const k = d + n; let pts = FIG[k];
    if (!pts) {
      const z = 220, c = document.createElement('canvas'); c.width = c.height = z; const g = c.getContext('2d');
      g.scale(z / 100, z / 100); g.fill(new Path2D(d), 'evenodd');
      const px = g.getImageData(0, 0, z, z).data, lleno = (x, y) => px[(Math.floor(y) * z + Math.floor(x)) * 4 + 3] > 128;
      let area = 0; for (let y = 0; y < z; y++) for (let x = 0; x < z; x++) if (lleno(x, y)) area++;
      const paso = Math.max(1, Math.sqrt(area / n)); pts = [];
      for (let y = paso / 2; y < z; y += paso) for (let x = paso / 2 + ((Math.round(y / paso) % 2) * paso / 2); x < z; x += paso) if (lleno(x, y)) pts.push([x / z, y / z]);
      FIG[k] = pts;
    }
    const lado = Math.min(r.width, r.height), ox = r.left + (r.width - lado) / 2, oy = r.top + (r.height - lado) / 2;
    return { paso: lado / Math.sqrt(pts.length * 2.2), pos: pts.map(([x, y]) => [ox + x * lado, oy + y * lado]) };
  }
  const azar = (r) => ({ x: r.left + Math.random() * r.width, y: r.top + Math.random() * r.height });

  /* cada forma devuelve los lugares (dest) y las etiquetas (etq) */
  const FORMAS = {
    nube(f, r) { return { dest: Array.from({ length: Math.min(f.n || 1600, document.body.classList.contains('liviano') ? 500 : 1e9) }, () => ({ ...azar(r), r: 1 + Math.random() * 2.2, a: .25 + Math.random() * .55, c: 'medio', flota: 1 })) }; },
    fondo() { const t = { left: 0, top: 0, width: W, height: H }; return { dest: Array.from({ length: document.body.classList.contains('liviano') ? 250 : 700 }, () => ({ ...azar(t), r: .8 + Math.random() * 1.4, a: .12 + Math.random() * .2, c: 'medio', flota: 1 })) }; },
    bloque(f, r) {
      const rr = f.aparte ? { left: r.left, top: r.top, width: r.width, height: r.height * .8 } : r;
      const g = grilla(f.n, rr), dest = [], seg = f.segmentos || [{ n: f.n, c: f.c || 'medio' }], etq = [];
      let j = 0; seg.forEach((s) => { for (let m = 0; m < s.n && j < f.n; m++, j++) dest.push({ x: g.pos[j][0], y: g.pos[j][1], r: g.paso * .33, a: 1, c: s.c || 'medio' }); });
      if (f.aparte) {   // un grupo que NO es parte del bloque (se muestra aparte, sin sumar)
        const a = f.aparte, cols = Math.min(a.n, Math.floor((r.width * .55) / g.paso)), y0 = r.top + r.height * .9;
        for (let m = 0; m < a.n; m++) dest.push({ x: r.left + g.paso / 2 + (m % cols) * g.paso, y: y0 + Math.floor(m / cols) * g.paso, r: g.paso * .33, a: 1, c: a.c || 'claro' });
        etq.push({ x: r.left + cols * g.paso + 24, y: y0 - 26, html: `<span class="en">${esc(a.num || a.n)}</span>${md(a.etq || '')}`, cls: 'izq' });
      }
      return { dest, etq, chorro: f.chorro, paso: g.paso };
    },
    espiral(f, r) {   // el girasol: n puntos en una espiral; los segmentos quedan como anillos, del centro hacia afuera
      const n = f.n, R = Math.min(r.width, r.height) / 2, cx0 = r.left + r.width / 2, cy0 = r.top + r.height / 2, oro = Math.PI * (3 - Math.sqrt(5));
      const paso = R / Math.sqrt(n) * 1.75, seg = f.segmentos || [{ n, c: f.c || 'medio' }], dest = [], etq = [];
      let j = 0;
      seg.forEach((sg) => { for (let m = 0; m < sg.n && j < n; m++, j++) { const rr = R * Math.sqrt((j + .5) / n), th = j * oro; dest.push({ x: cx0 + rr * Math.cos(th), y: cy0 + rr * Math.sin(th), r: paso * .3, a: 1, c: sg.c || 'medio' }); } });
      if (f.aparte) {   // un grupo aparte (no se suma): una órbita afuera
        const a = f.aparte, Ro = R * 1.06;
        for (let m = 0; m < a.n; m++) { const th = -Math.PI / 2 + (m / a.n) * Math.PI * 2; dest.push({ x: cx0 + Ro * Math.cos(th), y: cy0 + Ro * Math.sin(th), r: paso * .34, a: 1, c: a.c || 'claro' }); }
        etq.push({ x: Math.min(cx0 + Ro * .74 + 12, innerWidth - (innerHeight > innerWidth ? 110 : 190)), y: cy0 + Ro * .74 - 10, html: `<span class="en">${esc(a.num || a.n)}</span>${md(a.etq || '')}`, cls: 'izq' });
      }
      etq.forEach((e) => { if (!e.html) { e.html = `<span class="en">${esc(f.aparte.num || f.aparte.n)}</span>${md(f.aparte.etq || '')}`; e.cls = 'izq'; } });
      return { dest, etq, chorro: f.chorro };
    },
    cortina(f, r) {   // una ilustración real tapada por puntos que se van cayendo («¿Qué hay detrás de los puntos?»)
      const lado = Math.min(r.width, r.height), box = { left: r.left + (r.width - lado) / 2, top: r.top + (r.height - lado) / 2, width: lado, height: lado };
      const g = grilla(f.n || 900, box), cols = ['medio', 'azul', 'gris', 'medio'], dest = [];
      g.pos.forEach(([x, y], j) => dest.push({ x, y, r: g.paso * (.78 + ((j * 37) % 11) / 40), a: 1, c: cols[(j * 7) % 4], s: 'o', ola: (x - box.left) / box.width }));
      return { dest, cortina: true, imgBox: box };
    },
    galeria(f, r) {   // capturas reales (de los cursos) que entran como tarjetas sobre los puntos
      return { dest: FORMAS.fondo().dest, galeria: f.imagenes || [] };
    },
    columnas(f, r, persona) {
      const gr = f.grupos, ancho = r.width / gr.length, mx = Math.max(...gr.map((x) => x.n));
      let cols = f.cols || (persona ? 5 : 7), paso = Math.min((ancho * .78) / cols, (r.height * .66) / Math.ceil(mx / cols));
      if (persona) { while (paso < 22 && cols < 12) { cols++; paso = Math.min((ancho * .8) / cols, (r.height * .66) / Math.ceil(mx / cols)); } }
      const base = r.top + r.height * .8, dest = [], etq = [];
      gr.forEach((g, j) => {
        const cxj = r.left + ancho * (j + .5), x0 = cxj - (cols - 1) * paso / 2, c = g.c || (f.marca === j && f.marcar ? 'claro' : 'medio');
        for (let m = 0; m < g.n; m++) dest.push({ x: x0 + (m % cols) * paso, y: base - Math.floor(m / cols) * paso, r: paso * (persona ? .37 : .34), a: 1, c, s: persona ? 'p' : (f.estilo || 0) });
        const tope = base - Math.ceil(g.n / cols) * paso;
        etq.push({ x: cxj, y: tope - paso * .2 - 44, html: `<span class="en">${esc(g.num || g.n)}</span>` });
        etq.push({ x: cxj, y: base + paso * .7, html: md(g.etq || '').replace(/\|/g, '<br>') });
        if (g.marca && (f.marcar || g.siempre)) etq.push({ x: cxj, y: tope - paso * .2 - 82, html: esc(g.marca), cls: 'marca' });
      });
      return { dest, etq };
    },
    personas(f, r) { return FORMAS.columnas(f, r, true); },
    sucursales(f, r) {
      const arriba = { left: r.left, top: r.top, width: r.width, height: r.height * .68 }, g = grilla(f.n, arriba), dest = [];
      g.pos.forEach(([x, y]) => dest.push({ x, y, r: g.paso * .37, a: 1, c: f.c || 'medio', s: f.estilo || 'p' }));
      const abajo = { left: r.left, top: r.top + r.height * .76, width: r.width, height: r.height * .2 }, g2 = grilla(f.sitios, abajo, Math.min(f.sitios, 17));
      g2.pos.forEach(([x, y]) => dest.push({ x, y, r: g2.paso * .36, a: 1, c: 'claro', s: 'c' }));
      return { dest, etq: [{ x: r.left + r.width / 2, y: r.top + r.height * .97, html: md(f.etqSitios || '') }] };
    },
    figura(f, r) {
      const g = figura(f.d, f.n || 900, r);
      return { dest: g.pos.map(([x, y]) => ({ x, y, r: Math.max(1.6, g.paso * .36), a: 1, c: f.c || 'claro' })), lento: f.lento };
    },
    trama(f, r) {
      const t = C.trama || '', fw = Math.min(r.width, r.height * 4 / 3), fh = fw * 3 / 4, ox = r.left + (r.width - fw) / 2, oy = r.top + (r.height - fh) / 2, paso = fw / 64, dest = [];
      for (let m = 0; m < t.length; m++) { const v = +t[m]; dest.push({ x: ox + (m % 64 + .5) * paso, y: oy + (Math.floor(m / 64) + .5) * paso, r: paso * (.08 + v * .052), a: f.apagar ? 0 : .95, c: v > 6 ? 'claro' : 'medio' }); }
      return { dest, foto: { left: ox, top: oy, width: fw, height: fh } };
    },
    heroe(f, r) {
      const d = FORMAS.nube({ n: 1400 }, { left: 0, top: 0, width: W, height: H }).dest.map((q) => ({ ...q, a: q.a * .45 }));
      d.unshift({ x: r.left + r.width / 2, y: r.top + r.height * 1.02, r: 14, a: .5, c: 'claro' });
      return { dest: d, heroe: true };
    },
    publico(f, r) {   // cada persona conectada, un punto grande
      const n = Math.max(0, sala.personas), g = grilla(Math.max(1, n), r), dest = [];
      for (let m = 0; m < n; m++) dest.push({ x: g.pos[m][0], y: g.pos[m][1], r: Math.min(18, g.paso * .36), a: 1, c: 'claro' });
      return { dest: dest.concat(FORMAS.nube({ n: 700 }, r).dest.map((q) => ({ ...q, a: q.a * .35 }))) };
    }
  };

  let ultimaForma = null;
  function formar(f, inm, demora = 0) {
    document.body.classList.toggle('ancha', !!f.ancha);
    const r = rz(), res = (FORMAS[f.tipo] || FORMAS.nube)(f, r), dest = res.dest, t = performance.now();
    if (f.estilo) dest.forEach((d) => { if (!d.flota && !d.s) d.s = f.estilo; });
    const entrada = f.entrada || C.entrada, cxz = r.left + r.width / 2, cyz = r.top + r.height / 2, diag = Math.hypot(r.width, r.height) || 1;
    if (res.cortina) {   // la cortina: tapa al instante y se cae de a poco (o de golpe al revelar)
      ultimaForma = f;
      P.forEach((q, n) => {
        const d = dest[n];
        if (!d) { q.de = { x: q.x, y: q.y, r: q.r, a: 0, c: q.c, s: 0 }; q.f = { ...q.de }; q.t0 = t - 1e5; q.d = 1; return; }
        const caido = { x: d.x + (Math.random() - .5) * 40, y: d.y + 80 + Math.random() * 160, r: d.r * .3, a: 0, c: d.c, s: 'c' };
        if (f.revelado) { q.de = { ...d }; q.f = caido; q.t0 = inm ? t - 1e5 : t + Math.random() * 500; q.d = 700; }
        else if (inm || !f.lento) { q.de = { ...d }; q.f = { ...d }; q.t0 = t - 1e5; q.d = 1; }
        else { q.de = { ...d }; q.f = caido; q.t0 = t + 1200 + (d.ola * .8 + Math.random() * .2) * f.lento * 1000; q.d = 800; }
        q.x = d.x; q.y = d.y;
      });
      halo.style.left = (r.left + r.width / 2) + 'px'; halo.style.top = (r.top + r.height / 2) + 'px'; sucio = true;
      return res;
    }
    const chorro = res.chorro && !inm && ultimaForma !== f;
    ultimaForma = f;
    P.forEach((q, n) => {
      const d = dest[n] || { x: q.x + (Math.random() - .5) * 80, y: q.y + 60 + Math.random() * 90, r: q.r, a: 0, c: q.c, s: q.s };
      if (chorro && dest[n]) { q.x = r.left - 30; q.y = r.top + r.height * .5 + (Math.random() - .5) * 30; q.a = .9; q.r = d.r; }
      q.de = { x: q.x, y: q.y, r: q.r, a: q.a, c: q.c, s: q.s }; q.f = d;
      if (inm) { q.t0 = t - 1e5; q.d = 1; return; }
      if (res.lento) {   /* la figura se arma de a poco: primero se desarma lo de antes (nada queda de la ronda anterior) */
        const z = azar(r); q.de = { x: z.x, y: z.y, r: 1.2, a: dest[n] ? .3 : 0, c: 'gris', s: 0 }; q.x = z.x; q.y = z.y;
        if (!dest[n]) { q.f = { ...q.de, a: 0 }; q.t0 = t - 1e5; q.d = 1; return; }
        q.t0 = t + Math.random() * res.lento * 1000; q.d = 1400 + Math.random() * 800; return;
      }
      let espera = (n % 97) * 4 + Math.random() * 260;
      if (entrada === 'ola' && dest[n]) espera = ((d.x - r.left) / r.width) * 900 + Math.random() * 120;
      if (entrada === 'centro' && dest[n]) espera = (Math.hypot(d.x - cxz, d.y - cyz) / diag) * 1600 + Math.random() * 100;
      q.t0 = t + demora + (chorro ? n * .5 : espera); q.d = chorro ? 700 + Math.random() * 300 : 900 + Math.random() * 500;
    });
    sucio = true;
    halo.style.left = (r.left + r.width / 2) + 'px'; halo.style.top = (r.top + r.height / 2) + 'px';
    return res;
  }
  const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  let mx = 0, my = 0;
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; });
  let quietos = 0, sucio = true;
  const juegosAbiertos = document.getElementsByClassName('jg-cel');
  function dibujar(ahora) {
    requestAnimationFrame(dibujar);
    if (juegosAbiertos.length) return;   // un juego tapa toda la pantalla: los puntos de atrás no se dibujan (el celular descansa)
    /* si nada se mueve (todos llegaron y ninguno flota), no se redibuja: la computadora descansa */
    let mueve = false;
    for (const q of P) { if (q.f && (q.f.flota && q.f.a > .02 || ahora < q.t0 + q.d + 400)) { mueve = true; break; } }
    if (!mueve && !sucio && ++quietos > 30) return;
    if (mueve || sucio) quietos = 0;
    sucio = false;
    cx.globalAlpha = 1; cx.clearRect(0, 0, W, H);
    for (const q of P) {
      if (!q.f) continue;
      const t = Math.max(0, Math.min(1, (ahora - q.t0) / q.d)), e = ease(t);
      const x0 = q.de.x + (q.f.x - q.de.x) * e, y0 = q.de.y + (q.f.y - q.de.y) * e;
      q.x = x0; q.y = y0; q.r = q.de.r + ((q.f.r || 0) - q.de.r) * e; q.a = q.de.a + (q.f.a - q.de.a) * e;
      const col = t > .5 ? q.f.c : q.de.c, per = t > .5 ? q.f.s : q.de.s;
      if (q.a < .02 || q.r < .2) continue;
      let x = x0 + mx * 10, y = y0 + my * 8;
      if (q.f.flota && t >= 1) { x += Math.sin(ahora / 1300 + q.f.x) * 6; y += Math.cos(ahora / 1700 + q.f.y) * 6; }
      const rad = Math.max(.5, Math.round(q.r * 2) / 2), spr = sprite(colorDe(col), per, rad);
      cx.globalAlpha = Math.min(1, q.a);
      cx.drawImage(spr, (x - spr.width / 2) | 0, (y - spr.height / 2) | 0);
    }
  }

  /* ── el número: gira como un contador y después queda como texto (para exportar) ── */
  function odo(el, inm) {
    if (!el) return;
    const txt = el.textContent.trim();
    if (inm || document.body.classList.contains('captura')) return;
    el.classList.add('odo'); el.setAttribute('aria-label', txt);
    let n = 0;
    el.innerHTML = [...txt].map((ch) => (/\d/.test(ch) ? `<span class="c" aria-hidden="true"><span class="t" style="transition-delay:${(n++) * 90}ms">${'01234567890123456789'.split('').map((d) => `<span>${d}</span>`).join('')}</span></span>` : `<span aria-hidden="true">${ch}</span>`)).join('');
    const cols = [...el.querySelectorAll('.t')], dig = [...txt].filter((c) => /\d/.test(c));
    requestAnimationFrame(() => requestAnimationFrame(() => cols.forEach((c, k) => { c.style.transform = `translateY(-${10 + +dig[k]}em)`; })));
    setTimeout(() => { if (el.isConnected) { el.classList.remove('odo'); el.removeAttribute('aria-label'); el.textContent = txt; } }, 1900 + n * 90);
  }
  function pal(el, inm) {
    if (!el || inm) return;
    el.classList.add('pal');
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodos = []; let i = 0, ult = null;
    for (let t = tw.nextNode(); t; t = tw.nextNode()) nodos.push(t);
    nodos.forEach((t) => {
      const fr = document.createDocumentFragment();
      t.textContent.split(/(\s+)/).forEach((p) => {
        if (!p) return;
        if (/^\s+$/.test(p)) { fr.appendChild(document.createTextNode(p)); ult = null; return; }
        if (ult && /^[.,;:!?…»)]+$/.test(p)) { ult.textContent += p; return; }
        const w = document.createElement('span'); w.className = 'w'; const s = document.createElement('span'); s.textContent = p; s.style.transitionDelay = (250 + i++ * 40) + 'ms'; w.appendChild(s); fr.appendChild(w); ult = s;
      });
      t.replaceWith(fr);
    });
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
  }

  /* ── EL PANEL de cada pantalla ───────────────────────────────────────────── */
  const fuenteDe = (p) => p.fuente || C.fuente || '';
  const tieneNumero = (p) => !!(p.numero || (p.detalles || []).some((d) => d.n) || (p.mosaico || []).length);
  function htmlPanel(p, k) {
    let h = '';
    if (p.tipo === 'acto') return `<p class="acto-n" aria-hidden="true">${esc(p.acto)}</p><p class="tag">${esc(p.tag || 'Acto ' + p.acto)}</p><h1 class="titulo">${md(p.titulo)}</h1>${p.bajada ? `<p class="bajada">${md(p.bajada)}</p>` : ''}`;
    if (p.tag) h += `<p class="tag">${esc(p.tag)}</p>`;
    if (p.programa) h += `<p class="programa"><span>${md(p.programa)}</span></p>`;
    if (p.numero) h += `<div class="numero">${esc(p.numero)}</div>`;
    if (p.titulo) h += `<h1 class="titulo">${md(p.titulo)}</h1>`;
    if (p.frase) h += `<p class="frase">${md(p.frase)}</p>`;
    if (p.bajada) h += `<p class="bajada">${md(p.bajada)}</p>`;
    if (p.detalles) h += '<div class="detalles">' + p.detalles.map((d, j) => `<p class="det" data-en="${d.en || 0}" style="--j:${j}">${d.c ? `<i class="sw" style="background:${colorDe(d.c)}"></i>` : ''}${d.n ? `<span class="dn">${esc(d.n)}</span>` : ''}<span>${md(d.t)}${d.marca ? ` <span class="marca">${esc(d.marca)}</span>` : ''}</span></p>`).join('') + '</div>';
    /* `columnas: [{ titulo, c, texto }]` (02/12): el mosaico en columnas con encabezado, cada una con su color (las
       tarjetas van por filas: la 1.ª de cada columna, después la 2.ª…) */
    if (p.mosaico) {
      const cols = p.columnas || [], nc = cols.length;
      h += `<div class="mosaico${nc ? ' en-columnas' : ''}"${nc ? ` style="grid-template-columns:repeat(${nc},1fr)"` : ''}>`
        + cols.map((c, j) => `<p class="mos-cab" style="--tf:${colorDe(c.c || 'azul')};--tt:${c.texto || '#FFFFFF'};animation-delay:${j * 90}ms"><i>${j + 1}</i>${esc(c.titulo)}</p>`).join('')
        + p.mosaico.map((d, j) => { const c = nc ? cols[j % nc] : null; return `<div class="tile" data-en="${d.en || 0}" style="animation-delay:${(nc ? 200 + (j % nc) * 120 + Math.floor(j / nc) * 70 : (j % 6) * 90)}ms${c ? `;--tf:${colorDe(c.c || 'azul')};--tt:${c.texto || '#FFFFFF'}` : ''}">${d.n ? `<span class="tn">${esc(d.n)}</span>` : ''}<span class="tt">${md(d.t)}</span></div>`; }).join('') + '</div>';
    }
    if (p.ley) h += `<p class="ley"><i></i>${esc(p.ley)}</p>`;
    if (p.flujo) h += '<div class="flujo">' + p.flujo.map((f, j) => `<div class="fl" data-en="${f.en || 0}"><span class="fl-de">${md(f.de)}</span><i class="fl-flecha" aria-hidden="true"></i><span class="fl-a">${md(f.a)}</span></div>`).join('') + '</div>';
    if (p.cierre) h += `<p class="cierre-firma">${md(p.cierre)}</p>`;
    /* en el celular, un botón para bajar el PDF (no pueden escanear el QR de la pantalla con su propio celular) */
    if (p.descarga && PUBLICO) h += `<a class="btn-pdf" data-en="${p.descarga.en || 0}" href="${esc(p.descarga.archivo)}" download target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0l-5-5m5 5l5-5M5 21h14"/></svg>Descargar la presentación (PDF)</a>`;
    else if (p.descarga && C.sala && C.sala.publico) h += `<div class="qr chico descarga" data-en="${p.descarga.en || 0}"><div class="cod" id="qr-desc" role="img" aria-label="Código QR para descargar la presentación"></div><p>${esc(p.descarga.texto || 'Llevate la presentación en PDF.')}</p></div>`;
    if (p.tipo === 'juego') h += htmlJuego(p, k);
    if (p.tipo === 'sumate') h += htmlSumate(p);
    if (p.tipo === 'escenario') h += htmlEscenario(p, k);
    return h;
  }
  function htmlSumate(p) {
    const url = C.sala && C.sala.publico;
    const juego = C.paradas.find((x) => x.tipo === 'escenario'), gente = juego && juego.personajes ? Object.values(juego.personajes).flat() : [];
    if (!url && gente.length) return `<div class="fila-gente" aria-hidden="true">${[...new Set(gente)].map((g, j) => `<img src="${esc(g)}" alt="" style="animation-delay:${200 + j * 90}ms">`).join('')}</div><div class="contador" id="contador">0<span>personas conectadas</span></div>`;
    return (url ? `<div class="qr"><div class="cod" id="qr" role="img" aria-label="Código QR para sumarse"></div><p>Escaneá el código o entrá a<b>${esc(url.replace(/^https?:\/\//, ''))}</b></p></div>` : '') + '<div class="contador" id="contador">0<span>personas conectadas</span></div>';
  }
  /* ── EL MURO: capturas reales que pasan despacio, a pantalla completa (E-learning) ── */
  function montarMuro(p) {
    const m = document.createElement('div'); m.className = 'muro'; m.setAttribute('aria-hidden', 'true');
    const fil = 3, imgs = p.muro;
    for (let f = 0; f < fil; f++) {
      const row = document.createElement('div'); row.className = 'muro-fila' + (f % 2 ? ' inv' : '');
      const sel = imgs.filter((_, j) => j % fil === f), lista = sel.concat(sel, sel);
      row.innerHTML = lista.map((src) => `<img src="${esc(src)}" alt="">`).join('');
      m.appendChild(row);
    }
    slide.prepend(m);
  }
  /* ── EL PORTAL: un esquema de Aprendizaje COTO (no es una captura) ──────── */
  function montarPortal(p) {
    const P = p.portal, d = document.createElement('div'); d.className = 'portal';
    d.innerHTML = `<div class="pt-barra"><i></i><i></i><i></i><span>${esc(P.nombre)}${P.antes ? ` <s>${esc(P.antes)}</s>` : ''}</span></div>
      <div class="pt-cuerpo">${P.bloques.map((b, j) => `<div class="pt-b${b.destacado ? ' dest' : ''}" style="animation-delay:${400 + j * 140}ms"><b>${esc(b.t)}</b>${b.s ? `<span>${esc(b.s)}</span>` : ''}</div>`).join('')}</div>
      ${P.base ? `<div class="pt-base" data-en="${P.base.en || 1}"><b>${esc(P.base.t)}</b><span>${esc(P.base.s || '')}</span></div>` : ''}`;
    const r = rz(), sr = slide.getBoundingClientRect();
    Object.assign(d.style, { left: r.left + 'px', top: (r.top - sr.top) + 'px', width: r.width + 'px', height: (r.height * .78) + 'px' });
    slide.appendChild(d);
  }
  /* ── LAS PIEZAS DE LA ZONA DE LA DERECHA (02/12): capturas reales, sectores y etiquetas ──
     · capturas: [{ src, url, en }]: pantallas reales en una ventana de navegador; la que entra después se apoya encima;
     · sectores: [{ icono, nombre, n, color }]: una baldosa por sector, en su color, con su ícono y su número;
     · etiquetas: { grupos: [{ nombre, c, en }], items: [{ t, g }] }: un nombre por cosa, en su color;
     · linea: [{ m, items: ['nombre' | { t, marca }], en, aparte }]: el año, período por período, con sus nombres (los cursos). */
  function montarZona(p) {
    const d = document.createElement('div'); d.className = 'zona-pieza';
    if (p.capturas) d.innerHTML = '<div class="caps">' + p.capturas.map((c, j) => `<figure class="cap" data-en="${c.en || 0}" style="--j:${j}"><div class="cap-barra"><i></i><i></i><i></i><span>${esc(c.url || '')}</span></div><img src="${esc(c.src)}" alt="${esc(c.alt || c.url || '')}"></figure>`).join('') + '</div>';
    if (p.sectores) d.innerHTML = '<div class="secs">' + p.sectores.map((s, j) => `<div class="ep-sec" style="--col:${esc(s.color)};animation-delay:${200 + j * 55}ms">${s.icono ? `<img src="${esc(s.icono)}" alt="">` : ''}<b>${esc(s.nombre)}</b>${s.n != null ? `<span>${esc(s.n)}</span>` : ''}</div>`).join('') + '</div>';
    if (p.etiquetas) {
      const E = p.etiquetas, col = (g) => colorDe((E.grupos[g] || {}).c || 'medio');
      d.innerHTML = '<div class="etqs">' + E.items.map((it, j) => `<span class="etqc g${it.g || 0}" data-en="${(E.grupos[it.g || 0] || {}).en || 0}" style="--col:${col(it.g || 0)};--txt:${(E.grupos[it.g || 0] || {}).texto || '#FFFFFF'};--borde:${(E.grupos[it.g || 0] || {}).borde || 'transparent'};--j:${j}">${esc(it.t)}</span>`).join('') + '</div>'
        + '<div class="etqs-ley">' + E.grupos.map((g, j) => `<span class="g${j}" data-en="${g.en || 0}" style="--col:${col(j)};--borde:${g.borde || 'transparent'}"><i></i>${esc(g.nombre)}</span>`).join('') + '</div>';
    }
    if (p.linea) d.innerHTML = '<ol class="linea">' + p.linea.map((f, j) => `<li class="ln${f.aparte ? ' aparte' : ''}" data-en="${f.en || 0}" data-n="${f.items.length} ${f.items.length === 1 ? (f.unidad || 'curso') : (f.unidades || 'cursos')}" style="--j:${j}"><b class="ln-m">${esc(f.m)}</b><span class="ln-items">${f.items.map((it) => typeof it === 'string' ? `<span>${esc(it)}</span>` : `<span>${esc(it.t)}${it.marca ? ` <em>${esc(it.marca)}</em>` : ''}</span>`).join('')}</span></li>`).join('') + '</ol>';
    const r = rz(), sr = slide.getBoundingClientRect();
    Object.assign(d.style, { left: r.left + 'px', top: (r.top - sr.top) + 'px', width: r.width + 'px', height: r.height + 'px' });
    slide.appendChild(d);
  }
  /* ── «Un día en la sucursal» en la pantalla grande ─────────────────────── */
  const enVivo = () => !!(C.sala && C.sala.firebase);
  function htmlEscenario(p, k) {
    if (k === 0) return `<p class="bajada">${md(p.instrucciones || '')}</p>${C.sala && C.sala.publico ? '<div class="qr chico"><div class="cod" id="qr" role="img" aria-label="Código QR para jugar"></div><p>Escaneá para jugar desde tu celular.</p></div>' : ''}`;
    if (k === 1 && enVivo() && !sala.vivo) return '<p class="planb">Sin conexión con los celulares: jugamos en esta pantalla, a mano alzada.</p><button type="button" class="probar" id="probar">Jugar acá</button>';
    if (k === 1) return `<ul class="feed" id="feed"></ul><div class="vivo-juego"><div class="contador" id="jugando">0<span>jugando</span></div><div class="contador" id="terminaron">0<span>terminaron</span></div></div><button type="button" class="probar" id="probar">${enVivo() ? 'Jugar yo también, en esta pantalla' : 'Probar el juego acá'}</button>`;
    return `<p class="frase">Quiénes encendieron la sucursal</p><ol class="ranking podio" id="ranking-suc"></ol><p class="bajada" id="sin-suc">${enVivo() ? 'Todavía no terminó nadie.' : 'Así quedó la sucursal: encendida entre todos.'}</p>`;
  }
  let sucTodos = null, juegoLocal = null, pararRecorrido = null;
  const feedVisto = {}, feedLista = [];
  function montarEscenario(p, k) {
    const caja = document.createElement('div'); caja.className = 'suc-caja'; slide.appendChild(caja);
    if (pararRecorrido) { pararRecorrido(); pararRecorrido = null; }
    if (k === 1 || k === 0) { sucTodos = Escenario.sucursalDeTodos(caja, p); sucTodos.pintar(sala.juegos, false); if (k === 0 && !document.body.classList.contains('captura') && !slide.classList.contains('quieto')) pararRecorrido = sucTodos.recorrer(); }
    else { sucTodos = Escenario.sucursalDeTodos(caja, p); sucTodos.pintar(sala.juegos, true); }
    const b = $('#probar', slide);
    if (b) b.onclick = () => {
      const o = document.createElement('div'); o.className = 'jg-cel'; document.body.appendChild(o);
      const cerrar = () => { if (juegoLocal) juegoLocal.parar(); juegoLocal = null; o.remove(); };
      /* al terminar, «Continuar» cierra el juego y pasa al ranking (antes solo se cerraba con la cruz de arriba) */
      juegoLocal = Escenario.jugar(o, p, { final: 'Así lo juega cada persona en su celular.', salir: cerrar, continuar: () => { cerrar(); adelante(); } });
      const viejo = juegoLocal.parar; juegoLocal.parar = () => { viejo(); o.remove(); };
    };
  }
  function rankingEscenario() {
    return Object.entries(sala.juegos || {}).filter(([, r]) => r && r.fin).map(([id, r]) => { if (r.nombre && !sala.nombres[id]) sala.nombres[id] = String(r.nombre).slice(0, 24); return { id, a: +r.aciertos || 0, ms: +r.ms || 0 }; })
      .sort((x, y) => y.a - x.a || x.ms - y.ms).slice(0, 8);
  }
  function dibujarQR() {
    const el = $('#qr'), url = C.sala && C.sala.publico; if (!el || !url || typeof qrcode !== 'function') return;
    const q = qrcode(0, 'M'); q.addData(url); q.make(); el.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  }

  /* ── EL JUEGO: «¿Qué hay detrás de los puntos?» ───────────────────────────────────── */
  const LETRAS = 'ABCD';
  function htmlJuego(p, k) {
    const s = pasos(PARADAS.indexOf(p))[k - 1];
    const planb = C.sala && C.sala.firebase && !sala.vivo ? '<p class="planb">Sin conexión con los celulares: respondan a mano alzada.</p>' : '';
    if (!s) return planb + `<p class="frase">${md(p.intro || 'Detrás de los puntos hay algo del año. **Adiviná qué programa es antes de verlo entero.**')}</p>${C.sala && C.sala.publico ? '<p class="bajada">Respondé desde el celular: escaneá el QR de la pantalla anterior.</p>' : ''}`;
    const marcador = () => { const t = sumar(p, respLocal); return `<p class="marcador" id="marcador"><span>Puntos de la sala</span><b>${t.pts}</b><small>${t.ac} de ${p.rondas.length} aciertos</small></p>`; };
    if (s.fase === 'resultados' && !(C.sala && C.sala.firebase)) return `<p class="frase">Lo que había detrás de los puntos</p>${!PUBLICO && Object.keys(respLocal).length ? marcador() : ''}<div class="detras">${p.rondas.map((r, j) => `<figure style="animation-delay:${300 + j * 150}ms">${r.imagen ? `<img src="${esc(r.imagen)}" alt="">` : ''}<figcaption>${esc(r.opciones[r.correcta])}</figcaption></figure>`).join('')}</div>`;
    if (s.fase === 'resultados') return `<p class="frase">Quiénes acertaron primero</p><ol class="ranking" id="ranking"></ol><p class="bajada" id="sin-resp">${C.sala && C.sala.firebase ? 'Todavía no llegaron respuestas.' : '¿Quién lo dijo primero? ¡Un aplauso para quien acertó!'}</p>`;
    const r = p.rondas[s.ronda];
    return `<p class="reloj" id="reloj"><svg viewBox="0 0 36 36" aria-hidden="true"><circle class="fondo-r" cx="18" cy="18" r="15.9"/><circle class="arco" cx="18" cy="18" r="15.9" pathLength="100"/></svg><span>Ronda ${s.ronda + 1} de ${p.rondas.length} · <span id="seg">${r.segundos || 15}</span> s</span></p>
      <div class="opciones${s.fase === 'revelado' ? ' revelado' : ''}${!(C.sala && C.sala.firebase) && s.fase === 'armando' ? ' tocables' : ''}">${r.opciones.map((o, j) => `<div class="op${j === r.correcta ? ' bien' : ''}${respLocal[s.ronda] && +respLocal[s.ronda].op === j ? ' elegida' : ''}" data-op="${j}"><span class="l">${LETRAS[j]}</span><span>${esc(o)}</span><span class="c" data-op="${j}"></span></div>`).join('')}</div>
      ${r.pista ? `<p class="pista${s.fase === 'revelado' ? ' ya' : ''}"><b>Pista</b>${esc(r.pista)}</p>` : ''}
      ${s.fase === 'revelado' && r.dato ? `<p class="bajada">${md(r.dato)}</p>` : '<p class="bajada" id="respuestas"></p>'}
      ${!PUBLICO && !(C.sala && C.sala.firebase) && Object.keys(respLocal).length ? marcador() + (s.fase === 'revelado' && respLocal[s.ronda] ? `<span class="suma ${puntosDe(r, respLocal[s.ronda]) ? 'bien' : 'mal'}">${puntosDe(r, respLocal[s.ronda]) ? '+' + puntosDe(r, respLocal[s.ronda]) : 'Esta no'}</span>` : '') : ''}`;
  }
  let reloj = 0;
  function correrReloj(seg, inm) {
    clearInterval(reloj); const el = $('#seg'), arco = $('#reloj .arco'); if (!el) return;
    if (inm) { el.textContent = 0; if (arco) arco.style.setProperty('--resta', 100); return; }
    const t0 = Date.now();
    const f = () => { const q = Math.max(0, seg - Math.floor((Date.now() - t0) / 1000)); el.textContent = q; if (arco) arco.style.setProperty('--resta', (1 - q / seg) * 100); if (!q) clearInterval(reloj); };
    f(); reloj = setInterval(f, 250);
  }
  function rondaAbierta(i, k) { const s = PARADAS[i].tipo === 'juego' && pasos(i)[k - 1]; return s && s.fase === 'armando' ? s.ronda : null; }
  /* EL PUNTAJE (02/12): 100 por acertar y hasta 50 más por rapidez (lo que sobró del reloj de la ronda) */
  const puntosDe = (r, v) => (v && +v.op === r.correcta ? 100 + Math.round(50 * Math.max(0, 1 - (+v.dt || 0) / ((r.segundos || 15) * 1000))) : 0);
  const sumar = (p, resp) => { let pts = 0, ac = 0; Object.entries(resp).forEach(([j, v]) => { const x = puntosDe(p.rondas[j], v); pts += x; if (x) ac++; }); return { pts, ac }; };
  /* el ranking: puntos, y para desempatar, quién respondió antes */
  function ranking(p) {
    const tabla = {};
    p.rondas.forEach((r, j) => {
      const rs = sala.respuestas[j] || {};
      Object.entries(rs).forEach(([id, v]) => { const t = tabla[id] || (tabla[id] = { id, aciertos: 0, puntos: 0, tiempo: 0 }); if (v && v.nombre && !sala.nombres[id]) sala.nombres[id] = String(v.nombre).slice(0, 24); const x = puntosDe(r, v); if (x) { t.aciertos++; t.puntos += x; t.tiempo += +v.dt || 0; } });
    });
    return Object.values(tabla).filter((t) => t.aciertos).sort((a, b) => b.puntos - a.puntos || a.tiempo - b.tiempo).slice(0, 8);
  }
  /* sin celulares: quien presenta toca en la pantalla lo que dice la sala, y la sala suma sus puntos */
  const respLocal = {}, tLocal = {};
  function pintarJuego() {
    const { i, k } = actual, p = PARADAS[i]; if (!slide) return;
    const cont = $('#contador', slide); if (cont) { cont.firstChild.textContent = sala.personas; cont.lastChild.textContent = sala.personas === 1 ? 'persona conectada' : 'personas conectadas'; }
    if (p.tipo === 'escenario') {
      const js = Object.values(sala.juegos || {}), a = $('#jugando', slide), t = $('#terminaron', slide);
      if (a) a.firstChild.textContent = js.filter((r) => r && !r.fin).length;
      if (t) t.firstChild.textContent = js.filter((r) => r && r.fin).length;
      if (sucTodos && k === 1) sucTodos.pintar(sala.juegos, false);
      const fd = $('#feed', slide);
      if (fd) {
        Object.entries(sala.juegos || {}).forEach(([id, r]) => { const ant = feedVisto[id] || {}; Object.keys((r && r.sectores) || {}).forEach((sec) => { if (!ant[sec]) feedLista.unshift(`<b>${esc((sala.nombres[id] || 'Alguien').slice(0, 24))}</b> encendió ${esc((Escenario.SECTORES[sec] || {}).nombre || sec)}`); }); feedVisto[id] = { ...((r && r.sectores) || {}) }; });
        feedLista.length = Math.min(feedLista.length, 4); fd.innerHTML = feedLista.map((x) => `<li>${x}</li>`).join('');
      }
      const ol = $('#ranking-suc', slide);
      if (ol) { const r = rankingEscenario(); ol.innerHTML = r.map((x) => `<li>${esc((sala.nombres[x.id] || 'Alguien').slice(0, 24))}<b>${x.a} ${x.a === 1 ? 'acierto' : 'aciertos'} · ${Math.round(x.ms / 1000)} s</b></li>`).join(''); const v = $('#sin-suc', slide); if (v) v.hidden = !!r.length; }
      return;
    }
    if (p.tipo !== 'juego') return;
    const s = pasos(i)[k - 1];
    if (s && s.fase === 'armando' && !(C.sala && C.sala.firebase) && !PUBLICO) {
      if (tLocal[s.ronda] == null) tLocal[s.ronda] = Date.now();
      slide.querySelectorAll('.opciones.tocables .op').forEach((o) => { o.onclick = () => {
        respLocal[s.ronda] = { op: +o.dataset.op, dt: Date.now() - tLocal[s.ronda] };
        slide.querySelectorAll('.op').forEach((x) => x.classList.toggle('elegida', x === o)); };
      });
    }
    if (s && s.fase !== 'resultados') {
      const rs = Object.values(sala.respuestas[s.ronda] || {}), n = rs.length, res = $('#respuestas', slide);
      if (res) res.textContent = n ? `${n} ${n === 1 ? 'respuesta' : 'respuestas'}` : '';
      slide.querySelectorAll('.op .c').forEach((c) => { const m = rs.filter((x) => +x.op === +c.dataset.op).length; c.textContent = s.fase === 'revelado' && n ? m : ''; });
    }
    const ol = $('#ranking', slide);
    if (ol) { const r = ranking(p); ol.innerHTML = r.length ? r.map((t) => `<li>${esc((sala.nombres[t.id] || 'Alguien').slice(0, 24))}<b>${t.puntos} pts <small>· ${t.aciertos} ${t.aciertos === 1 ? 'acierto' : 'aciertos'}</small></b></li>`).join('') : ''; const vacio = $('#sin-resp', slide); if (vacio) vacio.hidden = !!r.length; }
  }

  /* ── EL ESTADO (parada, paso) ────────────────────────────────────────────── */
  function formaEn(i, k) {
    const p = PARADAS[i]; let f = p.forma || { tipo: 'nube' };
    pasos(i).slice(0, k).forEach((s) => { if (s.forma) f = s.forma; });
    if (p.tipo === 'escenario' || p.tipo === 'acto' || p.muro || p.portal || p.flujo || p.capturas || p.sectores || p.etiquetas || p.linea) return f.tipo === 'nube' && !p.forma ? { tipo: 'fondo' } : f;
    if (p.tipo === 'juego') {
      const s = pasos(i)[k - 1];
      if (s && s.fase !== 'resultados' && p.rondas[s.ronda].imagen) { const r = p.rondas[s.ronda]; f = { tipo: 'cortina', imagen: r.imagen, n: r.n || 900, lento: s.fase === 'armando' ? (r.segundos || 15) * .8 : 0, revelado: s.fase === 'revelado' }; }
      else if (s && s.fase !== 'resultados') { const r = p.rondas[s.ronda]; f = { tipo: 'figura', d: r.d, n: r.n || 1400, c: 'claro', lento: s.fase === 'armando' ? (r.segundos || 15) * .85 : 0 }; }
      else f = { tipo: 'nube' };
    }
    return f;
  }
  const esc_ = $('#escenario'), banda = $('#banda');
  let actual = { i: -1, k: 0 }, slide = null, actual0 = -1;
  const fondo = $('#fondo');
  let nTelon = 0, tClases = 0;
  const ESPERA_TELON = 640;   // ms: lo que tarda el telón en tapar la pantalla
  function ponerEscena(nombre, inm) {
    if (nombre === escActual) return;
    const e = ESCENAS[nombre] || ESCENAS.noche, primera = escActual == null;
    escActual = nombre; ESC = e;
    const clases = () => Object.keys(ESCENAS).forEach((k) => document.body.classList.toggle('esc-' + k, k === nombre));
    halo.style.background = `radial-gradient(circle,${e.luz},transparent 62%)`;
    if (inm || primera) { clearTimeout(tClases); clases(); fondo.style.background = e.fondo; return false; }
    /* los colores del texto cambian cuando el telón ya tapa la pantalla, no antes (si no, texto oscuro sobre el fondo
       oscuro que todavía no se fue: el otro «golpe» entre pantallas) */
    clearTimeout(tClases); tClases = setTimeout(clases, ESPERA_TELON);
    /* el telón: el color nuevo entra desde un rincón distinto cada vez */
    const t = document.createElement('div'), orig = ['100% 50%', '0% 100%', '100% 0%', '50% 100%', '0% 0%'][nTelon++ % 5];
    t.className = 'telon'; t.style.background = e.fondo; t.style.setProperty('--o', orig);
    /* al terminar, primero el fondo nuevo y recién dos cuadros después se saca el telón: si se sacaba en el mismo
       cuadro, se veía un destello del color viejo (el «golpe» entre pantallas, 02/12) */
    fondo.after(t); t.addEventListener('animationend', () => { fondo.style.background = e.fondo; requestAnimationFrame(() => requestAnimationFrame(() => t.remove())); });
    return true;
  }
  function ir(i, k, inm, desdeSala) {
    i = Math.max(0, Math.min(PARADAS.length - 1, i)); k = Math.max(0, Math.min(pasos(i).length, k));
    const p = PARADAS[i], cambia = i !== actual.i || p.tipo === 'juego';
    const conTelon = ponerEscena(p.escena || C.escena || 'noche', inm);
    if (inm) document.body.classList.add('ya');
    document.body.classList.toggle('sin-zona', !!p.sinZona);
    document.body.classList.toggle('juego-vivo', p.tipo === 'escenario' && k === 1 && !PUBLICO);
    document.body.classList.toggle('ronda-abierta', rondaAbierta(i, k) != null);
    ['partida', 'invertida', 'centro', 'manifiesto', 'sangre'].forEach((l) => document.body.classList.toggle('l-' + l, (p.layout || (p.tipo === 'acto' ? 'manifiesto' : 'partida')) === l));
    if (cambia) {
      const viejo = slide;
      if (viejo) { if (inm || i === actual.i) viejo.remove(); else { viejo.classList.add('sale'); setTimeout(() => viejo.remove(), 360); } }
      slide = document.createElement('section');
      slide.className = 'slide' + (inm || i === actual.i ? '' : conTelon ? ' espera' : ' entra');
      /* con cambio de fondo, la pantalla nueva entra cuando el telón ya tapó la vieja */
      if (conTelon && !inm) { const s0 = slide; setTimeout(() => { if (s0.isConnected) { s0.classList.remove('espera'); s0.classList.add('entra'); } }, ESPERA_TELON); }
      slide.innerHTML = `<div class="panel">${htmlPanel(p, k)}</div>` + (tieneNumero(p) && fuenteDe(p) ? `<p class="fuente">Fuente: ${esc(fuenteDe(p))}</p>` : '');
      esc_.appendChild(slide);
      if (i !== actual.i) { odo($('.numero', slide), inm); slide.querySelectorAll('.titulo,.frase').forEach((e) => pal(e, inm)); }
      if (p.tipo === 'sumate' || p.tipo === 'escenario') dibujarQR();
      if (p.descarga && C.sala && C.sala.publico && typeof qrcode === 'function' && $('#qr-desc', slide)) { const u = new URL(p.descarga.archivo, C.sala.publico.split('#')[0]).href, q = qrcode(0, 'M'); q.addData(u); q.make(); $('#qr-desc', slide).innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
      if (p.muro) montarMuro(p);
    }
    if (juegoLocal && (p.tipo !== 'escenario' || cambia)) { juegoLocal.parar(); juegoLocal = null; }
    if (pararRecorrido && (p.tipo !== 'escenario' || k !== 0)) { pararRecorrido(); pararRecorrido = null; }
    if (p.tipo === 'escenario') { if (!cambia) { slide.querySelectorAll('.suc-caja').forEach((e) => e.remove()); $('.panel', slide).innerHTML = htmlPanel(p, k); if (k === 0) dibujarQR(); } if (!PUBLICO) montarEscenario(p, k); }
    slide.classList.toggle('quieto', !!inm);
    slide.querySelectorAll('[data-en]').forEach((e) => e.classList.toggle('on', +e.dataset.en <= k));
    const f = formaEn(i, k), res = formar(f, inm);
    document.body.classList.toggle('con-cortina', !!res.cortina);
    if (res.cortina) { imgJuego.hidden = false; if (imgJuego.dataset.src !== f.imagen) { imgJuego.src = f.imagen; imgJuego.dataset.src = f.imagen; } Object.assign(imgJuego.style, { left: res.imgBox.left + 'px', top: res.imgBox.top + 'px', width: res.imgBox.width + 'px', height: res.imgBox.height + 'px' }); }
    else imgJuego.hidden = true;
    if (p.portal && cambia) montarPortal(p);
    if ((p.capturas || p.sectores || p.etiquetas || p.linea) && cambia) montarZona(p);
    slide.querySelectorAll('.zona-pieza [data-en]').forEach((e) => e.classList.toggle('on', +e.dataset.en <= k));
    if (p.portal) slide.querySelectorAll('.portal [data-en]').forEach((e) => e.classList.toggle('on', +e.dataset.en <= k));
    slide.querySelectorAll('.etq,.heroe,.foto,.tarjeta').forEach((e) => e.remove());
    const sr = slide.getBoundingClientRect();
    (res.etq || []).forEach((e) => { const d = document.createElement('div'); d.className = 'etq' + (e.cls ? ' ' + e.cls : ''); d.innerHTML = e.html; d.style.left = e.x + 'px'; d.style.top = (e.y - sr.top) + 'px'; slide.appendChild(d); });
    if (res.heroe && C.ilustraciones && C.ilustraciones.colaborador) {
      const r = rz(), im = document.createElement('img'); im.className = 'heroe'; im.src = C.ilustraciones.colaborador; im.alt = 'Un colaborador de COTO';
      const alto = r.height * .94; im.style.height = alto + 'px'; im.style.top = (r.top + r.height * .97 - alto - sr.top) + 'px';
      slide.appendChild(im); const centrar = () => { im.style.left = (r.left + r.width / 2 - im.offsetWidth / 2) + 'px'; }; im.onload = centrar; centrar();
    }
    if (res.galeria && res.galeria.length) {
      const r = rz(), n = res.galeria.length, cols = Math.min(3, n), filas = Math.ceil(n / cols), w = r.width / cols, h = r.height / filas;
      res.galeria.forEach((g, j) => {
        const im = document.createElement('img'); im.className = 'tarjeta'; im.src = g.src; im.alt = g.alt || ''; im.loading = 'eager';
        const giro = ((j * 37) % 7) - 3;
        Object.assign(im.style, { left: (r.left + (j % cols) * w + w * .06) + 'px', top: (r.top + Math.floor(j / cols) * h + h * .08 - sr.top) + 'px', width: (w * .88) + 'px', height: (h * .84) + 'px', '--giro': giro + 'deg', animationDelay: (300 + j * 120) + 'ms' });
        slide.appendChild(im);
      });
    }
    if (res.foto && C.foto) {
      const fo = document.createElement('div'); fo.className = 'foto'; Object.assign(fo.style, { left: res.foto.left + 'px', top: (res.foto.top - sr.top) + 'px', width: res.foto.width + 'px', height: res.foto.height + 'px' });
      fo.innerHTML = `<img class="duo" src="${esc(C.foto)}" alt=""><img class="col" src="${esc(C.foto)}" alt="El equipo del Área de Aprendizaje">`;
      slide.appendChild(fo); if (f.apagar) { if (inm) fo.classList.add('on'); else requestAnimationFrame(() => requestAnimationFrame(() => fo.classList.add('on'))); }
    }
    const s = p.tipo === 'juego' && pasos(i)[k - 1];
    if (s && s.fase === 'armando') correrReloj(p.rondas[s.ronda].segundos || 15, inm); else clearInterval(reloj);
    /* la banda: lo que viene */
    const sig = PARADAS[i + 1];
    banda.querySelector('.sig').innerHTML = sig ? `Sigue: ${esc(sig.nombre || sig.tag || '')}${sig.numero ? `<b>${esc(sig.numero)}</b>` : ''}` : 'Gracias';
    banda.querySelector('.fo').textContent = `${pad(i + 1)}/${pad(PARADAS.length)}`;
    banda.querySelector('.barra').style.width = ((i + (k / (pasos(i).length + 1))) / (PARADAS.length - 1) * 100) + '%';
    actual = { i, k };
    if (!PUBLICO) { try { history.replaceState(null, '', `#${i + 1}${k ? '.' + k : ''}`); } catch (e) { /* sin historial */ } }
    if (!PUBLICO && !desdeSala) sala.publicarEstado({ i, k, ronda: rondaAbierta(i, k) });
    if (PUBLICO) { pintarResponder(); pintarJuegoCelular(i, k); }
    pintarJuego(); notas(); if (!inm) programarAuto(); else clearTimeout(tAuto);
    reloj0.paso(i);
    qrFijo(p);
    if (!inm) sonar(p.tipo === 'acto' ? 'acto' : conTelon ? 'telon' : 'pasa', i !== actual0);
    actual0 = i;
    if (window.__menuPintar) window.__menuPintar();
    if (window.__partesPintar) window.__partesPintar(i);
    if (inm) requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('ya')));
  }
  let tAuto = 0;
  function programarAuto() {
    clearTimeout(tAuto);
    if (PUBLICO || document.body.classList.contains('captura') || document.body.classList.contains('grabando')) return;
    const { i, k } = actual, sig = pasos(i)[k];
    if (sig && sig.auto) tAuto = setTimeout(() => { if (actual.i === i && actual.k === k) ir(i, k + 1); }, sig.auto);
  }
  const adelante = () => { const { i, k } = actual; if (k < pasos(i).length) ir(i, k + 1); else if (i < PARADAS.length - 1) ir(i + 1, 0); };
  const atras = () => { const { i, k } = actual; if (k > 0) ir(i, k - 1); else if (i > 0) ir(i - 1, pasos(i - 1).length); };

  /* ── EL RELOJ DE ENSAYO: cuánto va y cuánto lleva cada pantalla (en las notas) ── */
  const reloj0 = { t0: 0, en: 0, por: {}, ult: -1,
    paso(i) { const a = Date.now(); if (!this.t0 && i > 0) this.t0 = a; if (this.ult >= 0) this.por[this.ult] = (this.por[this.ult] || 0) + (a - this.en); this.ult = i; this.en = a; },
    texto() { if (!this.t0) return 'el reloj arranca al pasar de la portada'; const m = (x) => `${Math.floor(x / 60000)}:${String(Math.floor(x / 1000) % 60).padStart(2, '0')}`;
      return `van ${m(Date.now() - this.t0)}${C.duracion ? ` de ${C.duracion}:00` : ''} · en esta pantalla ${m(Date.now() - this.en)}`; } };
  setInterval(() => notas(), 1000);
  /* ── EL QR FIJO: chico, en un rincón, para quien llega tarde ───────────────── */
  const qrf = document.createElement('div'); qrf.id = 'qrfijo'; qrf.hidden = true; qrf.setAttribute('aria-hidden', 'true');
  document.body.appendChild(qrf);
  function qrFijo(p) {
    const url = C.sala && C.sala.publico, idx = PARADAS.findIndex((q) => q.tipo === 'sumate');
    const ver = !!url && !PUBLICO && idx >= 0 && actual.i > idx && !['juego', 'escenario', 'sumate'].includes(p.tipo) && p.layout !== 'sangre';
    if (ver && !qrf.firstChild && typeof qrcode === 'function') { const q = qrcode(0, 'M'); q.addData(url); q.make(); qrf.innerHTML = q.createSvgTag({ cellSize: 3, margin: 2, scalable: true }) + '<span>Sumate</span>'; }
    qrf.hidden = !ver;
  }
  /* ── EL SONIDO: sutil, apagado por defecto (tecla S) ───────────────────────── */
  let conSonido = false, ac = null;
  /* EL SONIDO DE PASAR (02/12): variado, para que no se repita siempre el mismo.
     · 'telon' (cambia el fondo): un soplido suave, con dirección, largo y tono al azar;
     · 'acto' (empieza una parte): una campanita de tres notas;
     · 'pasa' (otra pantalla con el mismo fondo): una nota suave de una escala agradable, nunca la misma dos veces. */
  const ESCALA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
  let ultNota = -1, ultSoplo = 0, familia = -1;
  const entre = (a, b) => a + Math.random() * (b - a);
  function nota(f, t0, dur, vol, tipo = 'sine') {
    const t = ac.currentTime + t0, o = ac.createOscillator(), g = ac.createGain(), pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
    o.type = tipo; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    if (pan) { pan.pan.value = entre(-.35, .35); o.connect(g).connect(pan).connect(ac.destination); } else o.connect(g).connect(ac.destination);
    o.start(t); o.stop(t + dur + .05);
  }
  function soplo() {
    const dur = entre(.35, .6), t = ac.currentTime, n = ac.createBufferSource(), b = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate), d = b.getChannelData(0);
    for (let j = 0; j < d.length; j++) d[j] = (Math.random() * 2 - 1) * Math.sin(Math.PI * j / d.length);
    ultSoplo = (ultSoplo + 1 + Math.floor(Math.random() * 2)) % 3;   // sube, baja o pasa: nunca dos veces igual
    const [de, a] = [[entre(300, 600), entre(1800, 3000)], [entre(2200, 3200), entre(350, 700)], [entre(700, 1000), entre(1100, 1500)]][ultSoplo];
    const f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'bandpass'; f.Q.value = entre(.6, 1.2);
    f.frequency.setValueAtTime(de, t); f.frequency.exponentialRampToValueAtTime(a, t + dur);
    g.gain.value = entre(.06, .09); n.buffer = b; n.connect(f).connect(g).connect(ac.destination); n.start(t);
  }
  function sonar(que, cambioDePantalla) {
    if (!conSonido || !cambioDePantalla) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (que === 'acto') { const base = [0, 1, 2][Math.floor(Math.random() * 3)]; [0, 2, 4].forEach((k, j) => nota(ESCALA[base + k] || ESCALA[k], j * .09, 1.1, .035)); return; }
      if (que === 'telon') {   // tres familias que se turnan (y cada una, con su variación al azar)
        familia = (familia + 1) % 3;
        if (familia === 0) soplo();
        else if (familia === 1) { const j = Math.floor(Math.random() * 3); nota(ESCALA[j], 0, .45, .03); nota(ESCALA[j + 2], .11, .6, .028); }
        else { nota(entre(170, 230), 0, .35, .05, 'sine'); nota(ESCALA[3 + Math.floor(Math.random() * 3)], .06, .7, .018, 'triangle'); }
        return;
      }
      let j; do { j = Math.floor(Math.random() * ESCALA.length); } while (j === ultNota); ultNota = j;
      nota(ESCALA[j], 0, .5, .03, Math.random() < .5 ? 'sine' : 'triangle'); nota(ESCALA[j] * 2, .02, .25, .008);
    } catch (e) { /* sin sonido */ }
  }
  function aviso(txt) { let a = $('#aviso'); if (!a) { a = document.createElement('div'); a.id = 'aviso'; document.body.appendChild(a); } a.textContent = txt; a.classList.add('on'); clearTimeout(a._t); a._t = setTimeout(() => a.classList.remove('on'), 1600); }
  /* ── EL MODO LIVIANO: si la computadora no llega, menos efectos (o ?liviano) ── */
  (function () {
    if (/liviano/.test(location.search)) { document.body.classList.add('liviano'); return; }
    /* el celular del público y las pantallas táctiles chicas, livianos desde el principio (menos puntos y efectos) */
    if (PUBLICO || (matchMedia('(pointer:coarse)').matches && Math.min(innerWidth, innerHeight) < 600)) { document.body.classList.add('liviano'); return; }
    let n = 0; const t0 = performance.now();
    const f = (a) => { n++; if (a - t0 < 3000) requestAnimationFrame(f); else if (n / ((a - t0) / 1000) < 32) { document.body.classList.add('liviano'); } };
    requestAnimationFrame(f);
  })();

  /* ── LAS NOTAS de quien presenta (N) ─────────────────────────────────────── */
  let vNotas = null;
  function notas() {
    if (!vNotas || vNotas.closed) return;
    const p = PARADAS[actual.i], sig = PARADAS[actual.i + 1];
    vNotas.document.body.innerHTML = `<p style="color:#96A5BE;letter-spacing:.12em;text-transform:uppercase;font-size:13px">${pad(actual.i + 1)} / ${pad(PARADAS.length)} · paso ${actual.k} de ${pasos(actual.i).length}${sala.vivo ? ' · ' + sala.personas + ' conectadas' : ''}</p>
      <p style="font-size:30px;font-weight:700;margin:6px 0 0;font-variant-numeric:tabular-nums">${reloj0.texto()}</p>
      <h1 style="font-size:28px;margin:8px 0 16px">${esc(p.nombre || p.tag || '')}</h1><p style="font-size:22px;line-height:1.45">${md(p.nota || '(sin notas)')}</p>
      <p style="margin-top:28px;color:#96A5BE">Sigue: ${esc(actual.k < pasos(actual.i).length ? 'un paso más en esta pantalla' : sig ? sig.nombre || sig.tag || '' : 'fin')}</p>`;
  }

  /* ── LAS PARTES: dónde estamos en la historia (abajo a la izquierda) y las marcas en la barra de avance ──
     Sale desde el primer acto; una pantalla con `parte: false` (el cierre, el equipo) no la muestra. */
  const ACTOS = PARADAS.map((p, i) => (p.tipo === 'acto' ? i : -1)).filter((i) => i >= 0);
  const partes = document.createElement('div'); partes.id = 'partes'; partes.setAttribute('aria-hidden', 'true');
  partes.innerHTML = ACTOS.map((i, n) => `<span class="pt" data-n="${n}"><b>${esc(PARADAS[i].acto || n + 1)}</b>${esc((PARADAS[i].tag || PARADAS[i].nombre || '').replace(/^Parte \d+ de \d+ · /, ''))}</span>`).join('<i></i>');
  if (ACTOS.length && !PUBLICO) document.body.appendChild(partes);
  ACTOS.forEach((i) => { const m = document.createElement('span'); m.className = 'marca-parte'; m.style.left = (i / (PARADAS.length - 1) * 100) + '%'; banda.appendChild(m); });
  window.__partesPintar = (i) => {
    const p = PARADAS[i], n = ACTOS.filter((a) => a <= i).length - 1;
    partes.classList.toggle('on', n >= 0 && p.parte !== false && !['escenario', 'sumate', 'juego'].includes(p.tipo));
    partes.querySelectorAll('.pt').forEach((e, j) => { e.classList.toggle('ya', j < n); e.classList.toggle('aqui', j === n); });
  };

  /* ── LA MÚSICA: un loop de fondo (C.musica) que suena con el sonido prendido; baja durante el juego ── */
  let musica = null;
  function volMusica() {
    if (!musica) return;
    /* en las pantallas de juego suena solo la música del juego: la de la presentación se apaga del todo */
    const juego = document.body.classList.contains('juego-vivo') || !!$('.jg-cel') || !!$('.jg') || ['juego', 'escenario'].includes((PARADAS[actual.i] || {}).tipo);
    const objetivo = !conSonido || juego ? 0 : (C.volumenMusica || .35);
    clearInterval(musica._f);
    if (objetivo > 0 && musica.paused) { musica.volume = 0; const r = musica.play(); if (r && r.catch) r.catch(() => {}); }
    musica._f = setInterval(() => {
      const v = musica.volume, d = objetivo - v;
      if (Math.abs(d) < .02) { musica.volume = objetivo; clearInterval(musica._f); if (!objetivo) musica.pause(); return; }
      musica.volume = Math.max(0, Math.min(1, v + Math.sign(d) * .02));
    }, 40);
  }
  function alternarSonido() {
    conSonido = !conSonido;
    if (conSonido && C.musica && !musica) { musica = new Audio(C.musica); musica.loop = true; musica.preload = 'auto'; }
    volMusica(); aviso(conSonido ? (C.musica ? 'Música y sonido encendidos' : 'Sonido encendido') : 'Sonido apagado');
    if (window.__menuPintar) window.__menuPintar();
  }

  /* ── EL MENÚ: anterior, siguiente, dónde estamos, el índice, el sonido y la pantalla completa ──
     Abajo a la derecha; se esconde solo si no se mueve el mouse (presentando con control remoto no molesta).
     No sale en el celular del público con sala, en las capturas de exportar ni durante el juego. */
  const IC = {
    menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg>',
    ant: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    sig: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    son: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/></svg>',
    mudo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/><path d="M3 3l18 18"/></svg>',
    full: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>'
  };
  const menu = document.createElement('nav'); menu.id = 'menu'; menu.setAttribute('aria-label', 'Navegación de la presentación');
  menu.innerHTML = `<button type="button" class="m-ind" aria-label="Índice (I)" title="Índice (I)">${IC.menu}<span>Índice</span></button>
    <button type="button" class="m-ant" aria-label="Anterior" title="Anterior (←)">${IC.ant}</button>
    <span class="m-cont" aria-live="polite"></span>
    <button type="button" class="m-sig" aria-label="Siguiente" title="Siguiente (→)">${IC.sig}</button>
    <button type="button" class="m-son" aria-label="Música y sonido (S)" title="Música y sonido (S)"></button>
    <button type="button" class="m-full" aria-label="Pantalla completa (F)" title="Pantalla completa (F)">${IC.full}</button>`;
  const indice = document.createElement('div'); indice.id = 'indice'; indice.setAttribute('role', 'dialog'); indice.setAttribute('aria-label', 'Índice'); indice.hidden = true;
  if (!PUBLICO || !(C.sala && C.sala.firebase)) { document.body.appendChild(menu); document.body.appendChild(indice); }
  function pintarIndice() {
    let h = `<div class="ix-panel"><div class="ix-cab"><p class="tag">${esc(C.marca || 'Índice')}</p><button type="button" class="ix-x" aria-label="Cerrar el índice">×</button></div><ol class="ix-lista">`;
    PARADAS.forEach((p, i) => {
      if (p.tipo === 'acto') { h += `<li class="ix-acto"><button type="button" data-i="${i}"><span class="ix-n">${esc(p.acto)}</span>${esc((p.tag || '').replace(/^Parte \d+ de \d+ · /, '')) || esc(p.nombre)}</button></li>`; return; }
      h += `<li class="${i === actual.i ? 'ya-aqui' : ''}"><button type="button" data-i="${i}"><span class="ix-n">${pad(i + 1)}</span>${esc(p.nombre || p.tag || '')}${['juego', 'escenario'].includes(p.tipo) ? ' <em>juego</em>' : ''}</button></li>`;
    });
    indice.innerHTML = h + '</ol></div>';
    indice.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => { cerrarIndice(); ir(+b.dataset.i, 0); }));
    indice.querySelector('.ix-x').addEventListener('click', cerrarIndice);
  }
  function abrirIndice() { if (!indice.isConnected) return; pintarIndice(); indice.hidden = false; requestAnimationFrame(() => indice.classList.add('on')); const a = indice.querySelector('.ya-aqui button') || indice.querySelector('button'); if (a) { a.focus(); a.scrollIntoView({ block: 'center' }); } }
  function cerrarIndice() { indice.classList.remove('on'); setTimeout(() => { if (!indice.classList.contains('on')) indice.hidden = true; }, 260); }
  menu.querySelector('.m-ind').addEventListener('click', () => (indice.classList.contains('on') ? cerrarIndice() : abrirIndice()));
  menu.querySelector('.m-ant').addEventListener('click', () => atras());
  menu.querySelector('.m-sig').addEventListener('click', () => adelante());
  menu.querySelector('.m-son').addEventListener('click', () => alternarSonido());
  menu.querySelector('.m-full').addEventListener('click', () => { const r = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); if (r && r.catch) r.catch(() => {}); });
  indice.addEventListener('click', (e) => { if (e.target === indice) cerrarIndice(); });
  /* con el mouse, el botón no se queda con el foco (si no, el menú no se escondía); con el teclado, sí */
  menu.addEventListener('pointerup', () => setTimeout(() => { if (document.activeElement && menu.contains(document.activeElement)) document.activeElement.blur(); }, 0));
  window.__menuPintar = () => {
    const { i, k } = actual, n = pasos(i).length;
    menu.querySelector('.m-cont').textContent = `${pad(i + 1)} / ${pad(PARADAS.length)}`;
    menu.querySelector('.m-ant').disabled = i === 0 && k === 0;
    menu.querySelector('.m-sig').disabled = i === PARADAS.length - 1 && k >= n;
    const b = menu.querySelector('.m-son'); b.innerHTML = conSonido ? IC.son : IC.mudo; b.classList.toggle('on', conSonido); b.setAttribute('aria-pressed', conSonido ? 'true' : 'false');
    volMusica();
  };
  let tMenu = 0;
  const despertar = () => { document.body.classList.add('menu-ve'); clearTimeout(tMenu); tMenu = setTimeout(() => { if (!menu.matches(':hover') && !menu.contains(document.activeElement)) document.body.classList.remove('menu-ve'); }, 2600); };
  addEventListener('mousemove', despertar, { passive: true }); addEventListener('touchstart', despertar, { passive: true });
  menu.addEventListener('focusin', despertar);
  despertar();

  /* ── LOS MANDOS: teclado, control remoto y dedo ──────────────────────────── */
  const negro = $('#negro');
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || PUBLICO || (e.target.closest && e.target.closest('input'))) return;
    if ($('.jg-cel')) { if (e.key === 'Escape' && juegoLocal) juegoLocal.parar(); return; }
    if (indice.classList.contains('on')) {   // con el índice abierto, las flechas recorren el índice y Enter elige
      const bs = [...indice.querySelectorAll('.ix-lista button')], j = bs.indexOf(document.activeElement);
      if (e.key === 'Escape' || e.key === 'i' || e.key === 'I' || e.key === 'm' || e.key === 'M') { cerrarIndice(); e.preventDefault(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { (bs[Math.min(bs.length - 1, j + 1)] || bs[0]).focus(); e.preventDefault(); }
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { (bs[Math.max(0, j - 1)] || bs[0]).focus(); e.preventDefault(); }
      else if (e.key === 'Home') { bs[0].focus(); e.preventDefault(); } else if (e.key === 'End') { bs[bs.length - 1].focus(); e.preventDefault(); }
      return;
    }
    const k = e.key;
    if (!negro.hidden && k !== 'b' && k !== 'B' && k !== '.') { negro.hidden = true; e.preventDefault(); return; }
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(k)) { adelante(); e.preventDefault(); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) { atras(); e.preventDefault(); }
    else if (k === 'Home') ir(0, 0); else if (k === 'End') ir(PARADAS.length - 1, 0);
    else if (k === 'f' || k === 'F') { const r = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); if (r && r.catch) r.catch(() => {}); }
    else if (k === 'b' || k === 'B' || k === '.') negro.hidden = !negro.hidden;
    else if (k === 'n' || k === 'N') { vNotas = window.open('', 'puntos-notas', 'width=720,height=520'); if (vNotas) { vNotas.document.body.style.cssText = 'font-family:Roboto,system-ui,sans-serif;background:#1E2D46;color:#EBF0FF;padding:32px;margin:0'; notas(); } }
    else if (k === 'u' || k === 'U') sala.mostrarId && sala.mostrarId();
    else if (k === 's' || k === 'S') alternarSonido();
    else if (k === 'i' || k === 'I' || k === 'm' || k === 'M') abrirIndice();
    else if (k === 'Escape' && indice.classList.contains('on')) cerrarIndice();
  });
  let x0 = null, y0 = 0;
  addEventListener('pointerdown', (e) => { if (e.target.closest('button,a,input,#unirse,#id-compu,.responder,.suc-caja,.jg-cel,#menu,#indice,.tocables')) return; x0 = e.clientX; y0 = e.clientY; });
  /* DESLIZAR CON EL DEDO (02/12): con el dedo, el navegador del celular toma el deslizar de costado como un gesto suyo y
     cancela los eventos de puntero; por eso el deslizar se escucha en los eventos táctiles. Izquierda: avanza; derecha: vuelve. */
  const NO_GESTO = 'button,a,input,#unirse,#id-compu,.responder,.suc-caja,.jg-cel,#menu,#indice,.tocables';
  let dedo = null, porDedo = 0;
  addEventListener('touchstart', (e) => { dedo = e.touches.length === 1 && !e.target.closest(NO_GESTO) ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() } : null; }, { passive: true });
  addEventListener('touchend', (e) => {
    if (!dedo) return; const t = e.changedTouches[0], dx = t.clientX - dedo.x, dy = t.clientY - dedo.y, rapido = Date.now() - dedo.t < 900; dedo = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3 && rapido) {
      porDedo = Date.now(); x0 = null;
      if (!negro.hidden) { negro.hidden = true; return; }
      if (PUBLICO && sala.vivo) return;   // con sala, el celular sigue a la pantalla grande
      if (dx < 0) adelante(); else atras();
    }
  }, { passive: true });
  addEventListener('pointerup', (e) => {
    if (x0 == null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
    if (Date.now() - porDedo < 500 || (e.pointerType === 'touch' && Math.abs(dx) > 45)) return;   // ese gesto ya lo tomó el dedo
    if (!negro.hidden) { negro.hidden = true; return; }
    if (PUBLICO && sala.vivo) return;   // en el celular, con sala, se sigue a la pantalla grande
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { if (dx < 0) adelante(); else atras(); }
    else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) { if (e.clientX < innerWidth * .2) atras(); else adelante(); }
  });
  addEventListener('resize', () => { tam(); const { i, k } = actual; actual.i = -2; ir(i, k, true, true); });

  /* ── EL PÚBLICO: unirse y responder desde el celular ─────────────────────── */
  const sala = { vivo: false, personas: 0, respuestas: {}, nombres: {}, juegos: {}, publicarEstado() {}, responder() {}, enviarJuego() {} };
  let juegoCel = null, juegoCelDe = null;
  function pintarJuegoCelular(i, k) {
    const p = PARADAS[i];
    if (p.tipo === 'escenario' && k === 1 && juegoCelDe !== i) {
      juegoCelDe = i;
      const caja = document.createElement('div'); caja.className = 'jg-cel'; document.body.appendChild(caja);
      juegoCel = Escenario.jugar(caja, p, { alAvanzar: (r) => sala.enviarJuego(r), alTerminar: (r) => sala.enviarJuego(r) });
      return;
    }
    if (p.tipo !== 'escenario' && juegoCelDe != null) { juegoCelDe = null; if (juegoCel) juegoCel.parar(); juegoCel = null; document.querySelectorAll('.jg-cel').forEach((e) => e.remove()); }
  }
  let miRespuesta = {};
  /* EL JUEGO 1 EN EL CELULAR (02/12): el mismo lenguaje que «Un día en la sucursal» (cabecera de cajas, la
     ilustración que se destapa, la tarjeta con la pista y las opciones en píldora, la banda con la devolución y el
     final con las cifras). Se redibuja solo si cambió algo (la sala avisa seguido: si no, el toque se perdía). */
  const tMiRonda = {};
  let j1Reloj = 0;
  const TROFEO = '<svg class="trofeo" viewBox="0 0 24 24" aria-hidden="true"><path fill="#F0AA0A" d="M7 3h10v2h3v3a4 4 0 0 1-4 4h-.3A5 5 0 0 1 13 14.9V17h3v3H8v-3h3v-2.1A5 5 0 0 1 7.3 12H7a4 4 0 0 1-4-4V5h3V3z"/></svg>';
  function pintarResponder() {
    const p = PARADAS[actual.i], s = p.tipo === 'juego' && pasos(actual.i)[actual.k - 1];
    let o = $('.jg-cel.j1');
    if (!s) { if (o) o.remove(); clearInterval(j1Reloj); return; }
    const clave = [actual.i, actual.k, JSON.stringify(miRespuesta)].join('|');
    if (o && o.dataset.clave === clave) return;
    if (!o) { o = document.createElement('div'); o.className = 'jg-cel j1'; document.body.appendChild(o); }
    o.dataset.clave = clave; clearInterval(j1Reloj);
    const N = p.rondas.length, t = sumar(p, miRespuesta), fin = s.fase === 'resultados';
    const ronda = fin ? N - 1 : s.ronda, r = p.rondas[ronda], seg = r.segundos || 15, mia = fin ? null : miRespuesta[ronda];
    if (s.fase === 'armando' && tMiRonda[ronda] == null) tMiRonda[ronda] = Date.now();
    const pasado = s.fase === 'armando' ? (Date.now() - tMiRonda[ronda]) / 1000 : seg;
    const hecho = fin ? N : ronda + (s.fase === 'revelado' ? 1 : 0);
    let carta;
    if (fin) {
      const tit = t.ac === N ? ['¡Ojo de águila!', 'Descubriste todo lo que había detrás.'] : t.ac >= N - 1 ? ['¡Muy bien!', 'Casi todo, a la primera.'] : t.ac ? ['Buen intento', 'Ya conocés una parte del Área.'] : ['¡A repasar!', 'Mirá en la pantalla grande qué había detrás.'];
      carta = `<div class="mj-tarjeta"><div class="mj-tarjeta-hd${t.ac ? '' : ' oscuro'}"><small>Terminó el juego</small><h2>${tit[0]}</h2></div>
        <div class="mj-tarjeta-bd"><p>${tit[1]}</p><div class="cifras"><div class="cifra"><b>${t.pts}</b><span>puntos</span></div><div class="cifra"><b>${t.ac}/${N}</b><span>aciertos</span></div></div>
        <p class="jg-mira">Mirá el ranking en la pantalla grande.</p></div></div>`;
    } else {
      /* la devolución, al instante: apenas toca, el celular marca la correcta y, si erró, la suya (02/12) */
      const ops = r.opciones.map((op, j) => { let c = ''; if (s.fase === 'revelado' || mia) { if (j === r.correcta) c = ' bien'; else if (mia && mia.op === j) c = ' mal'; }
        return `<button type="button" class="op${c}" data-op="${j}"${mia || s.fase === 'revelado' ? ' disabled' : ''}><i>${LETRAS[j]}</i><span>${esc(op)}</span></button>`; }).join('');
      const pie = s.fase === 'revelado' || mia ? (r.dato ? `<p class="j1-dato">${md(r.dato)}</p>` : '') : '';
      carta = `<div class="mj-tarjeta dice"><div class="mj-tarjeta-hd"><small>Ronda ${ronda + 1} de ${N} · ¿Qué hay detrás de los puntos?</small>${r.pista ? `<h2><span class="j1-lampara" aria-hidden="true"></span>${esc(r.pista)}</h2>` : '<h2>¿Qué programa es?</h2>'}</div>
        <div class="mj-tarjeta-bd"><div class="jg-ops">${ops}</div>${pie}</div></div>`;
    }
    const v = mia ? puntosDe(r, mia) : 0, ve = s.fase === 'revelado' || !!mia;
    o.innerHTML = `<div class="jg mj j1-jg">
      <div class="mj-hud">
        <div class="caja"><b>Ronda</b><span class="valor">${Math.min(ronda + 1, N)}<small>/${N}</small></span><span class="barra"><i style="width:${hecho / N * 100}%"></i></span></div>
        <div class="caja"><b>Puntos</b><span class="valor">${TROFEO}${t.pts}</span></div>
        <div class="caja caja-t"><b>Tiempo</b><span class="valor"><span id="j1-seg">${Math.max(0, Math.ceil(seg - pasado))}</span><small>s</small></span><span class="barra"><i id="j1-barra" style="width:${Math.max(0, 1 - pasado / seg) * 100}%"></i></span></div>
      </div>
      <div class="j1-escena ${mia ? 'revelado' : s.fase}">${r.imagen ? `<img src="${esc(r.imagen)}" alt="">` : ''}<div class="j1-tapa" style="--seg:${seg}s;animation-delay:-${Math.min(pasado, seg).toFixed(2)}s"></div>
        <div class="mj-banda${ve ? ' ve' : ''}"><b>${ve ? (mia ? (v ? `¡Bien! +${v}` : 'Esta no') : 'Sin respuesta') : ''}</b><span>${ve ? (v ? `Llevás ${t.pts} puntos` : `Era ${esc(r.opciones[r.correcta])}`) : ''}</span></div></div>
      <div class="jg-carta">${carta}</div></div>`;
    if (mia) setTimeout(() => { const bd = o.querySelector('.mj-banda'); if (bd) bd.classList.remove('ve'); }, 2600);
    if (s.fase === 'armando') j1Reloj = setInterval(() => { const q = Math.max(0, seg - (Date.now() - tMiRonda[ronda]) / 1000), e1 = o.querySelector('#j1-seg'), e2 = o.querySelector('#j1-barra'); if (e1) e1.textContent = Math.ceil(q); if (e2) e2.style.width = (q / seg * 100) + '%'; if (!q) clearInterval(j1Reloj); }, 250);
    o.querySelectorAll('.jg-ops button:not([disabled])').forEach((bt) => bt.addEventListener('click', () => {
      miRespuesta[ronda] = { op: +bt.dataset.op, dt: Date.now() - tMiRonda[ronda] }; sala.responder(ronda, +bt.dataset.op); pintarResponder(); }));
  }
  function unirse() {
    if (!PUBLICO) return;
    const d = document.createElement('div'); d.id = 'unirse';
    d.innerHTML = `<p class="tag">${esc(C.marca || 'Área de Aprendizaje')}</p><h2>Sumate a la presentación</h2><p>Vas a ver en tu celular lo mismo que la pantalla grande, y vas a poder jugar.</p>
      <label for="apodo" style="font-size:14px;color:var(--gris)">¿Cómo te mostramos si ganás? (opcional)</label><input id="apodo" maxlength="24" autocomplete="nickname" placeholder="Tu nombre o apodo"><button type="button" id="entrar">Entrar</button>`;
    document.body.appendChild(d);
    try { const n0 = localStorage.getItem('puntos-nombre'); if (n0) $('#apodo').value = n0; } catch (e) { /* sin almacenamiento */ }
    $('#entrar').addEventListener('click', () => {
      /* el nombre se guarda: si la sala todavía no terminó de conectarse, lo manda apenas esté (antes se perdía y el ranking decía «Alguien») */
      const v = $('#apodo').value.trim().slice(0, 24); sala.miNombre = v; try { localStorage.setItem('puntos-nombre', v); } catch (e) { /* sin almacenamiento */ }
      if (sala.unirse) sala.unirse(v); d.remove(); });
  }

  /* ── PARA LAS HERRAMIENTAS DEL KIT ───────────────────────────────────────── */
  window.PRESENTACION = C;
  window.CAPITULOS = PARADAS.map((p, i) => ({ n: p.nombre || p.tag || 'Pantalla ' + (i + 1) }));
  window.flujo = (ci) => Array.from({ length: pasos(ci).length + 1 }, (_, k) => k);
  window.LINEAL = PARADAS.flatMap((p, cap) => flujo(cap).map((k) => ({ cap, k })));
  window.E = { guia: false };
  window.NOMBRE_ARCHIVO = C.archivo || 'presentacion';
  window.irA = (d, inm) => { if (typeof d === 'string') d = { v: d }; if (d.v === 'portada' || d.v === 'mapa') ir(0, 0, inm); else if (d.v === 'cierre') ir(PARADAS.length - 1, 0, inm); else ir(d.cap || 0, d.k || 0, inm); };
  window.sinFuente = () => PARADAS.flatMap((p, cap) => (tieneNumero(p) && !fuenteDe(p) ? [{ cap, nombre: p.numero || p.nombre }] : []));
  window.autoIniciar = async (desde = 0, op = {}) => {
    const vel = op.velocidad || 1;
    for (let n = desde; n < LINEAL.length; n++) {
      const d = LINEAL[n]; ir(d.cap, d.k);
      await new Promise((ok) => setTimeout(ok, 2200 / vel));
      if (typeof window.__captura === 'function') await window.__captura(n, { cap: d.cap, k: d.k, nombre: CAPITULOS[d.cap].n });
      await new Promise((ok) => setTimeout(ok, (PARADAS[d.cap].dur || 4) * 1000 / vel));
    }
    if (typeof window.__fin === 'function') window.__fin();
  };
  /* la sala (sala.js) se engancha acá */
  window.__puntos = { sala, rondaAbierta, ir: (i, k) => ir(i, k, false, true), actual: () => actual, pintarJuego, PUBLICO, formar: () => { const { i, k } = actual; formar(formaEn(i, k), false); }, banda,
    musica: () => (musica ? { volumen: +musica.volume.toFixed(2), pausada: musica.paused } : null) };

  /* ── ARRANQUE ────────────────────────────────────────────────────────────── */
  tam(); requestAnimationFrame(dibujar);
  const h = /^#(\d+)(?:\.(\d+))?$/.exec(location.hash);
  const listo = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  listo.then(() => {
    if (h) ir(+h[1] - 1, +(h[2] || 0), true); else ir(0, 0);
    unirse();
  });
  /* la sala, cuando ya cargó sala.js (va después de este archivo) */
  const arrancarSala = () => { if (window.SalaPuntos) window.SalaPuntos(C, window.__puntos).catch(() => {}); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancarSala); else setTimeout(arrancarSala, 0);
})();

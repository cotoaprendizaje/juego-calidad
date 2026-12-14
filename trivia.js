/* trivia.js — la trivia del juego de Control de Calidad (módulo PROPIO de esta presentación; el motor del kit no se toca).
   Qué hace: dibuja, encima del motor, la pregunta (con cuenta regresiva), la respuesta, el ranking parcial y el podio,
   en la pantalla grande y en el celular (#publico). Qué reutiliza del motor: el avance de pantallas y su sincronización
   (window.__puntos.ir / actual), y la SALA (window.__puntos.sala: conectados, nombres, respuestas, Firebase o pestañas).
   Qué NO hace por su cuenta: no habla con Firebase; todo pasa por sala.responder / sala.respuestas del motor.
   El puntaje es el del juego del molde: 100 por acertar y hasta 50 más por rapidez. */
(function () {
  'use strict';
  const M = window.__puntos, C = window.PUNTOS, T = C && C.trivia;
  if (!M || !T) return;
  const sala = M.sala, PUBLICO = M.PUBLICO, P = T.preguntas, N = P.length, SEG = T.segundos || 20, paradas = C.paradas;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const md = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const LETRAS = 'ABCD';
  const ID = (C.sala && C.sala.id) || 'juego';
  const guardar = (k, v) => { try { sessionStorage.setItem(`tv-${ID}-${k}`, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } };
  const leer = (k, d) => { try { const v = sessionStorage.getItem(`tv-${ID}-${k}`); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };

  /* ── la ronda abierta viaja en el estado de la sala (las reglas de Firebase solo aceptan respuestas con ronda abierta) ── */
  const infoDe = (i) => (paradas[i] && paradas[i].trivia) || null;
  const abierta = (i, k) => { const t = infoDe(i); return t && t.tipo === 'pregunta' && k === 0 ? t.n : null; };
  (function () {
    let real = sala.publicarEstado;
    Object.defineProperty(sala, 'publicarEstado', { configurable: true, enumerable: true,
      get() { return (e) => { if (real) real({ ...e, ronda: abierta(e.i, e.k) }); }; }, set(f) { real = f; } });
    /* por si la sala ya publicó antes de cargar este módulo: la pantalla grande vuelve a publicar su lugar */
    if (!PUBLICO) { const a = M.actual(); if (a.i >= 0) sala.publicarEstado({ i: a.i, k: a.k }); }
  })();

  /* ── quién soy (para encontrar mis respuestas en la sala, también después de recargar) ── */
  function yo() {
    try { if (C.sala && C.sala.firebase && window.firebase) { const u = firebase.app('puntos').auth().currentUser; if (u) return u.uid; } } catch (e) { /* todavía no entró */ }
    try { return localStorage.getItem('puntos-yo'); } catch (e) { return null; }
  }
  const mias = leer('mias', {});         // lo que respondí en este celular (hasta que la sala lo devuelva)
  const local = leer('local', {});       // lo que se juega en la pantalla grande («Probar el juego acá»)
  const LOCAL = '__pantalla';

  /* ── puntaje y tabla (la misma cuenta del juego del molde) ── */
  const valida = (v) => v && typeof v.op === 'number' && +v.dt <= SEG * 1000 + 3000;
  const puntosDe = (q, v) => (valida(v) && +v.op === P[q].c ? 100 + Math.round(50 * Math.max(0, 1 - Math.min(+v.dt || 0, SEG * 1000) / (SEG * 1000))) : 0);
  function respDe(q) {
    const r = { ...(sala.respuestas && sala.respuestas[q] || {}) };
    if (local[q]) r[LOCAL] = local[q];
    const m = yo(); if (m && mias[q] && !r[m]) r[m] = mias[q];
    return r;
  }
  function tabla(hasta) {
    const t = {};
    for (let q = 0; q <= hasta && q < N; q++) {
      Object.entries(respDe(q)).forEach(([id, v]) => {
        const x = t[id] || (t[id] = { id, nombre: '', puntos: 0, aciertos: 0, tiempo: 0 });
        if (v && v.nombre && !x.nombre) x.nombre = String(v.nombre).slice(0, 24);
        const p = puntosDe(q, v); if (p) { x.puntos += p; x.aciertos++; x.tiempo += +v.dt || 0; }
      });
    }
    return Object.values(t).map((x) => ({ ...x, nombre: x.id === LOCAL ? 'Esta pantalla' : (sala.nombres && sala.nombres[x.id]) || x.nombre || 'Alguien' }))
      .sort((a, b) => b.puntos - a.puntos || a.tiempo - b.tiempo || a.nombre.localeCompare(b.nombre));
  }

  /* ── el reloj de cada pregunta ── */
  let clave = '', t0 = 0, entro = false;
  function arrancar(i, k) {
    const c = i + '.' + k; if (c === clave) return; clave = c; entro = true;
    const q = abierta(i, k);
    if (q != null && PUBLICO) { const g = leer('t0', {}); if (!g[q]) { g[q] = Date.now(); guardar('t0', g); } t0 = g[q]; } else t0 = Date.now();
  }
  const resta = () => Math.max(0, SEG - (Date.now() - t0) / 1000);

  /* ── el DOM ── */
  const raiz = document.createElement('div'); raiz.id = 'tv'; raiz.hidden = true;
  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-op]'); if (!b) return;
    e.stopPropagation(); responder(+b.dataset.op);
  });
  ['pointerdown', 'pointerup', 'touchstart', 'touchend'].forEach((t) => raiz.addEventListener(t, (e) => { if (e.target.closest('[data-op]')) e.stopPropagation(); }));
  document.body.appendChild(raiz);
  document.body.classList.toggle('tv-cel', PUBLICO);

  function responder(op) {
    const { i, k } = M.actual(), q = abierta(i, k); if (q == null || resta() <= 0) return;
    if (PUBLICO) { if (mias[q] || respDe(q)[yo()]) return; mias[q] = { op, dt: Date.now() - t0 }; guardar('mias', mias); sala.responder(q, op); }
    else { if (!tocable() || local[q]) return; local[q] = { op, dt: Date.now() - t0 }; guardar('local', local); }
    sig = ''; dibujar();
  }
  /* la pantalla grande se toca solo si no hay celulares de verdad conectados (red caída o prueba): «Probar el juego acá» */
  const tocable = () => !PUBLICO && !(C.sala && C.sala.firebase && sala.vivo);

  const reloj = (r) => `<div class="tv-reloj" id="tv-reloj"><svg viewBox="0 0 36 36" aria-hidden="true"><circle class="f" cx="18" cy="18" r="15.9"/><circle class="a" cx="18" cy="18" r="15.9" pathLength="100"/></svg><b id="tv-seg">${Math.ceil(r)}</b></div>`;
  const medalla = (n) => `<span class="tv-pos p${n}">${n}</span>`;

  /* LA PREGUNTA (pantalla grande) */
  function vistaPregunta(i, k, q, rev) {
    const p = P[q], r = respDe(q), votos = p.o.map((_, j) => Object.values(r).filter((v) => v && +v.op === j).length), total = Object.keys(r).length;
    const acert = Object.values(r).filter((v) => puntosDe(q, v)).length;
    const toc = tocable() && !rev;
    const nota = !rev && !(C.sala && C.sala.firebase && sala.vivo)
      ? `<p class="tv-nota">${C.sala && C.sala.firebase ? 'Sin conexión con los celulares.' : 'Sin sala en vivo.'} <b>Probar el juego acá:</b> tocá la opción que elige la sala.</p>` : '';
    const ops = p.o.map((o, j) => `<li class="tv-op${rev ? (j === p.c ? ' bien' : ' mal') : ''}${local[q] && local[q].op === j ? ' mia' : ''}"${toc ? ` data-op="${j}" role="button" tabindex="0"` : ''}>
      <span class="l">${LETRAS[j]}</span><span class="t">${esc(o)}</span>${rev ? `<span class="v" style="--w:${total ? Math.round(votos[j] / total * 100) : 0}%"><i></i><b>${votos[j]}</b></span>` : ''}</li>`).join('');
    return `<div class="tv-g tv-preg${rev ? ' rev' : ''}">
      <div class="tv-cab"><p class="tv-n">Pregunta <b>${q + 1}</b><small> de ${N}</small></p>${rev ? `<p class="tv-res"><b>${acert}</b> ${acert === 1 ? 'persona acertó' : 'personas acertaron'}${total ? ` de ${total}` : ''}</p>` : reloj(resta())}</div>
      <h1 class="tv-q">${esc(p.q)}</h1>
      <ol class="tv-ops n${p.o.length}">${ops}</ol>
      ${rev ? `<p class="tv-dato"><span>${md(p.dato)}</span></p>` : `<p class="tv-resp" id="tv-resp">${total ? `${total} ${total === 1 ? 'respondió' : 'respondieron'}` : ' '}</p>${nota}`}
      ${nota ? "" : miniQr()}</div>`;
  }
  /* LA PREGUNTA (celular) */
  function vistaCel(i, k, q, rev) {
    const p = P[q], m = yo(), v = (m && respDe(q)[m]) || mias[q], pts = v ? puntosDe(q, v) : 0;
    const tab = tabla(q), lugar = m ? tab.findIndex((x) => x.id === m) + 1 : 0, mi = tab.find((x) => x.id === m);
    const cerrada = rev || resta() <= 0;
    const ops = p.o.map((o, j) => {
      let c = ''; if (rev || (v && cerrada)) c = j === p.c ? ' bien' : (v && +v.op === j ? ' mal' : ' off'); else if (v) c = +v.op === j ? ' mia' : ' off';
      return `<button type="button" class="tv-b${c}" data-op="${j}"${v || cerrada ? ' disabled' : ''}><i>${LETRAS[j]}</i><span>${esc(o)}</span></button>`; }).join('');
    let msg;
    if (!rev && !v && !cerrada) msg = '<p class="tv-msg">Elegí una opción. Cuanto antes, más puntos.</p>';
    else if (!rev && v && !cerrada) msg = '<p class="tv-msg ok">¡Respuesta enviada! Esperá la revelación.</p>';
    else if (!rev) msg = `<p class="tv-msg">${v ? 'Se acabó el tiempo.' : 'Se acabó el tiempo: esta no llegó.'}</p>`;
    else msg = `<div class="tv-cel-res ${pts ? 'bien' : 'mal'}"><b>${pts ? `¡Bien! +${pts}` : v ? 'Esta no' : 'Sin respuesta'}</b><span>${pts ? 'Acertaste' : `Era ${LETRAS[p.c]}: ${esc(p.o[p.c])}`}</span></div><p class="tv-dato"><span>${md(p.dato)}</span></p>`;
    return `<div class="tv-g tv-preg tv-c${rev ? ' rev' : ''}">
      <div class="tv-hud"><div><small>Pregunta</small><b>${q + 1}<em>/${N}</em></b></div><div><small>Puntos</small><b>${mi ? mi.puntos : 0}</b></div>${rev ? `<div><small>Lugar</small><b>${lugar ? lugar + '°' : '–'}</b></div>` : `<div class="tv-t"><small>Tiempo</small><b id="tv-seg">${Math.ceil(resta())}</b></div>`}</div>
      ${rev ? '' : `<div class="tv-barra"><i id="tv-barra" style="width:${resta() / SEG * 100}%"></i></div>`}
      <h1 class="tv-q">${esc(p.q)}</h1>
      <div class="tv-bs">${ops}</div>${msg}</div>`;
  }


  /* LA PORTADA y SUMATE (pantalla grande) y la espera (celular): sin puntos, con el diseño de la PPT */
  const qrSvg = (() => { let h = null; return () => { if (h != null) return h; const u = C.sala && C.sala.publico; h = ''; try { if (u && typeof qrcode === 'function') { const q = qrcode(0, 'M'); q.addData(u); q.make(); h = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } } catch (e) { h = ''; } return h; }; })();
  const urlCorta = () => ((C.sala && C.sala.publico) || '').replace(/^https?:\/\//, '').replace(/#publico$/, '');
  function vistaPortada() {
    return `<div class="tv-g tv-portada"><div class="tv-izq">
      <p class="tv-n">Juego · Control de Calidad</p>
      <h1 class="tv-tit">¿Cuánto sabés<br>de Calidad?</h1>
      <div class="tv-anio">2026</div>
      <p class="tv-sub">Capacitaciones · Auditorías · Inspecciones</p>
      <div class="tv-datos"><div><b>${N}</b><span>preguntas</span></div><div><b>${SEG} s</b><span>para responder</span></div><div><b>3</b><span>puestos en el podio</span></div></div></div>
      <div class="tv-der" aria-hidden="true">
        <div class="tv-tile t1"><b>?</b><span>Respondé desde tu celular</span></div>
        <div class="tv-tile t2"><i>A</i><i>B</i><i class="ok">C</i></div>
        <div class="tv-tile t3"><u class="s2"></u><u class="s1"></u><u class="s3"></u></div></div></div>`;
  }
  function nombresConectados() { return Object.values(sala.nombres || {}).filter(Boolean).slice(-18); }
  function vistaSumate() {
    const n = sala.personas || 0, qr = qrSvg();
    return `<div class="tv-g tv-sumate"><div class="tv-izq">
      <p class="tv-n">Entrá al juego</p>
      <h1 class="tv-tit">Escaneá<br>y sumate</h1>
      <ol class="tv-pasos"><li><b>1</b>Escaneá el código con la cámara del celular</li><li><b>2</b>Elegí un apodo</li><li><b>3</b>Esperá la primera pregunta</li></ol>
      <div class="tv-cont"><b>${n}</b><span>${n === 1 ? 'persona conectada' : 'personas conectadas'}</span></div>
      <ul class="tv-chips">${nombresConectados().map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
      <div class="tv-der"><div class="tv-qrbox">${qr ? `<div class="tv-qr-g">${qr}</div>` : '<p class="tv-vacio">Falta la dirección pública (sala.publico)</p>'}<p>${esc(urlCorta())}</p></div></div></div>`;
  }
  function vistaEspera() {
    const m = yo(); let nom = (m && sala.nombres && sala.nombres[m]) || ''; if (!nom) { try { nom = localStorage.getItem('puntos-nombre') || ''; } catch (e) { /* */ } }
    const n = sala.personas || 0;
    return `<div class="tv-g tv-c tv-espera"><p class="tv-n">Calidad 2026</p><h1 class="tv-q">¡Ya estás adentro${nom ? ', ' + esc(nom) : ''}!</h1>
      <div class="tv-cel-res bien"><b>${n}</b><span>${n === 1 ? 'persona conectada' : 'personas conectadas'}</span></div>
      <p class="tv-msg">Mirá la pantalla grande. En cuanto empiece el juego, las preguntas aparecen acá.</p></div>`;
  }
  const miniQr = () => { const q = qrSvg(); return q ? `<div class="tv-miniqr" aria-hidden="true"><div>${q}</div><span>Sumate</span></div>` : ''; };

  /* EL RANKING */
  function vistaRanking(hasta, final) {
    const tab = tabla(hasta), top = tab.slice(0, 5), max = Math.max(1, top[0] ? top[0].puntos : 1);
    if (!top.length) return `<div class="tv-g tv-rank"><p class="tv-n">Ranking <small>después de la pregunta ${hasta + 1}</small></p><p class="tv-vacio">Todavía no hay puntos. ¡La próxima es la que cuenta!</p></div>`;
    return `<div class="tv-g tv-rank"><p class="tv-n">Ranking <small>después de la pregunta ${hasta + 1} de ${N}</small></p>
      <ol class="tv-lista">${top.map((x, j) => `<li style="--d:${j * 110}ms;--w:${Math.round(x.puntos / max * 100)}%">${medalla(j + 1)}<span class="nom">${esc(x.nombre)}</span><span class="bar"><i></i></span><b>${x.puntos}<small> pts</small></b></li>`).join('')}</ol>
      <p class="tv-pie">${tab.length} ${tab.length === 1 ? 'persona juega' : 'personas juegan'} · quedan ${N - hasta - 1} preguntas</p>${miniQr()}</div>`;
  }
  function vistaRankingCel(hasta) {
    const tab = tabla(hasta), m = yo(), j = m ? tab.findIndex((x) => x.id === m) : -1, top = tab.slice(0, 5);
    return `<div class="tv-g tv-c tv-rank"><div class="tv-hud"><div><small>Tu lugar</small><b>${j >= 0 ? j + 1 + '°' : '–'}</b></div><div><small>Puntos</small><b>${j >= 0 ? tab[j].puntos : 0}</b></div></div>
      <p class="tv-n">Ranking <small>tras la pregunta ${hasta + 1}</small></p>
      <ol class="tv-lista">${top.map((x, n) => `<li class="${x.id === m ? 'yo' : ''}">${medalla(n + 1)}<span class="nom">${esc(x.nombre)}</span><b>${x.puntos}</b></li>`).join('')}</ol>
      ${j >= 5 ? `<p class="tv-tu">Vos: <b>${j + 1}°</b> · ${tab[j].puntos} pts</p>` : ''}<p class="tv-msg">Mirá la pantalla grande. Sigue el juego.</p></div>`;
  }
  /* EL PODIO */
  function vistaPodio() {
    const tab = tabla(N - 1), top = tab.slice(0, 3);
    if (!top.length) return '<div class="tv-g tv-podio"><h1 class="tv-q">¡Gracias por jugar!</h1><p class="tv-vacio">Esta vez nadie sumó puntos.</p></div>';
    const orden = [1, 0, 2].filter((n) => top[n]);   // 2.º, 1.º, 3.º
    return `<div class="tv-g tv-podio"><p class="tv-n">Podio final</p>
      <ol class="tv-cols">${orden.map((n) => `<li class="c${n + 1}" style="--d:${[2, 1, 0][n] * 650 + 200}ms"><span class="nom">${esc(top[n].nombre)}</span><b class="pts">${top[n].puntos}<small> pts</small></b><span class="pie">${medalla(n + 1)}</span></li>`).join('')}</ol>
      <p class="tv-pie">${top[0].aciertos} de ${N} aciertos para ${esc(top[0].nombre)} · ¡Gracias por jugar!</p></div>`;
  }
  function vistaPodioCel() {
    const tab = tabla(N - 1), m = yo(), j = m ? tab.findIndex((x) => x.id === m) : -1, top = tab.slice(0, 3);
    return `<div class="tv-g tv-c tv-podio"><p class="tv-n">Terminó el juego</p>
      <div class="tv-cel-res ${j >= 0 && j < 3 ? 'bien' : ''}"><b>${j >= 0 ? `Quedaste ${j + 1}°` : 'Gracias por jugar'}</b><span>${j >= 0 ? `${tab[j].puntos} puntos · ${tab[j].aciertos} de ${N} aciertos` : 'No llegaste a responder.'}</span></div>
      <ol class="tv-lista">${top.map((x, n) => `<li class="${x.id === m ? 'yo' : ''}">${medalla(n + 1)}<span class="nom">${esc(x.nombre)}</span><b>${x.puntos}</b></li>`).join('')}</ol>
      <p class="tv-msg">Mirá la pantalla grande: ya sigue la presentación.</p></div>`;
  }

  /* ── el ciclo: se redibuja solo si cambió algo; el reloj se mueve aparte ── */
  let sig = '', ult = null;
  function firma(i, k, t) {
    const q = t.tipo === 'pregunta' ? t.n : t.tipo === 'ranking' ? t.hasta : N - 1, m = yo();
    const r = t.tipo === 'pregunta' ? Object.keys(respDe(q)).length + ':' + JSON.stringify(Object.values(respDe(q)).map((v) => v && v.op)) : JSON.stringify(tabla(q).slice(0, 8).map((x) => [x.id, x.puntos]));
    return [i, k, r, m, !!sala.vivo, tocable(), sala.personas, Object.keys(sala.nombres || {}).length, !!(mias[q] || local[q]), t.tipo === 'pregunta' && k === 0 ? resta() > 0 : 1].join('|');
  }
  function dibujar() {
    const { i, k } = M.actual(), t = infoDe(i);
    if (i < 0 || !t) { if (!raiz.hidden) { raiz.hidden = true; raiz.innerHTML = ''; } document.body.classList.remove('tv-on', 'tv-fin'); sig = ''; clave = ''; return; }
    arrancar(i, k);
    const f = firma(i, k, t); if (f === sig) return; sig = f;
    let h;
    if (t.tipo === 'portada') h = PUBLICO ? vistaEspera() : vistaPortada();
    else if (t.tipo === 'sumate') h = PUBLICO ? vistaEspera() : vistaSumate();
    else if (t.tipo === 'pregunta') h = PUBLICO ? vistaCel(i, k, t.n, k >= 1) : vistaPregunta(i, k, t.n, k >= 1);
    else if (t.tipo === 'ranking') h = PUBLICO ? vistaRankingCel(t.hasta) : vistaRanking(t.hasta);
    else h = PUBLICO ? vistaPodioCel() : vistaPodio();
    raiz.innerHTML = h; raiz.hidden = false; raiz.className = entro ? 'nuevo' : ''; entro = false;
    document.body.classList.add('tv-on'); document.body.classList.toggle('tv-fin', t.tipo === 'podio');
    reloj0();
  }
  function reloj0() {
    const { i, k } = M.actual(); if (abierta(i, k) == null) return;
    const r = resta(), s = $('#tv-seg'), a = $('#tv-reloj .a'), b = $('#tv-barra');
    if (s) s.textContent = Math.ceil(r); if (a) a.style.setProperty('--resta', (1 - r / SEG) * 100);
    if (b) b.style.width = (r / SEG * 100) + '%';
    raiz.classList.toggle('urge', r <= 5 && r > 0);
  }
  setInterval(() => { dibujar(); reloj0(); }, 120);
  window.__tv = { tabla, respDe, yo, SEG, N };
  dibujar();
})();

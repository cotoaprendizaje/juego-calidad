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


  /* ── piezas comunes: avatar con iniciales, números que suben, sonido (tecla S, junto con el del motor) y confeti ── */
  const COLORES = ['#D7261E', '#2EA05A', '#F2A900', '#6B7A99', '#17171B', '#B01E17', '#1F8A4C', '#8E5BD0'];
  const av = (n, cls = '') => { let h = 0; for (const c of String(n)) h = (h * 31 + c.charCodeAt(0)) >>> 0; const p = String(n).trim().split(/\s+/); const ini = ((p[0] || '?')[0] + (p[1] ? p[1][0] : '')).toUpperCase();
    return `<span class="av ${cls}" style="--c:${COLORES[h % COLORES.length]}">${esc(ini)}</span>`; };
  function contar(root) {
    root.querySelectorAll('[data-n]').forEach((el) => { const fin = +el.dataset.n, t0 = performance.now(), dur = 900;
      const f = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(fin * e); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  }
  try { if (localStorage.getItem('tv-liviano') === '1') document.body.classList.add('liviano'); } catch (e) { /* */ }
  addEventListener('keydown', (e) => { if ((e.key === 'l' || e.key === 'L') && !e.ctrlKey && !e.metaKey && !/input|textarea/i.test((e.target && e.target.tagName) || '')) {
    const on = document.body.classList.toggle('liviano'); try { localStorage.setItem('tv-liviano', on ? '1' : '0'); } catch (x) { /* */ } } });
  let snd = false, ac = null;
  addEventListener('keydown', (e) => { if (e.key === 's' || e.key === 'S') { snd = !snd; if (snd && !ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (x) { ac = null; } } if (ac && ac.resume) ac.resume(); } });
  function tono(f, t0, dur, vol, tipo) { if (!snd || !ac) return; const t = ac.currentTime + t0, o = ac.createOscillator(), g = ac.createGain(); o.type = tipo || 'sine'; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol || .07, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + .05); }
  const sonar = { tick: () => tono(990, 0, .07, .05, 'square'), ok: () => { tono(659, 0, .16); tono(880, .12, .3); }, fin: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tono(f, i * .13, .5, .08)) };
  const vibrar = (p) => { try { if (PUBLICO && navigator.vibrate) navigator.vibrate(p); } catch (e) { /* sin vibración */ } };
  const confeti = (() => { let el = null; return () => { if (el) return el; el = document.createElement('div'); el.id = 'tv-confeti'; el.setAttribute('aria-hidden', 'true');
    const col = ['#D7261E', '#FFFFFF', '#2EA05A', '#F2A900', '#FFFFFF', '#D7261E']; let h = '';
    for (let n = 0; n < 90; n++) h += `<i style="left:${Math.random() * 100}%;--d:${(Math.random() * 3.5).toFixed(2)}s;--s:${(3.2 + Math.random() * 3).toFixed(2)}s;--r:${Math.round(Math.random() * 360)}deg;--w:${(.7 + Math.random() * .9).toFixed(2)}vh;background:${col[n % col.length]}"></i>`;
    el.innerHTML = h; document.body.appendChild(el); return el; }; })();

  const PREMIOS = T.premios || 7;
  /* ── el reloj de cada pregunta ── */
  let clave = '', t0 = 0, entro = false, apertura = 0, autoListo = true, autoEn = 0;
  /* «respondieron todos»: tantas respuestas como personas conectadas (la pantalla grande, con sala en vivo) */
  const completa = (q) => {
    const r = respDe(q); if (conectados) { const ids = Object.keys(conectados); return ids.length > 0 && ids.every((id) => r[id]); }
    const n = sala.personas || 0; return n > 0 && Object.keys(r).length >= n; };
  function pasarSiCompleta() {
    const { i, k } = M.actual(), q = abierta(i, k); if (PUBLICO || q == null || autoListo || !sala.vivo || !completa(q)) return;
    autoListo = true; const ap = apertura;
    setTimeout(() => { const a = M.actual(); if (ap === apertura && a.i === i && a.k === k) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight', bubbles: true })); }, 1500);
  }
  function arrancar(i, k) {
    const c = i + '.' + k; if (c === clave) return; clave = c; entro = true;
    const q = abierta(i, k);
    apertura++; autoListo = q == null || completa(q);   /* si ya estaba completa al abrirla (se volvió atrás), no pasa sola */
    /* en el celular, el reloj sobrevive a una recarga (misma pantalla), pero si la presentadora se fue a otra diapositiva y volvió, la pregunta se reabre con tiempo nuevo */
    const antes = leer('clave', ''); guardar('clave', c);
    if (q != null && PUBLICO) { const g = leer('t0', {}); if (!g[q] || (antes && antes !== c)) { g[q] = Date.now(); guardar('t0', g); } t0 = g[q]; } else t0 = Date.now();
  }
  const resta = () => Math.max(0, SEG - (Date.now() - t0) / 1000);

  /* ── el DOM ── */
  const raiz = document.createElement('div'); raiz.id = 'tv'; raiz.hidden = true;
  raiz.addEventListener('click', (e) => {
    if (e.target.closest('[data-empezar]')) { e.stopPropagation(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight', bubbles: true })); return; }   /* como la flecha: el motor avanza y avisa a los celulares */
    const b = e.target.closest('[data-op]'); if (!b) return;
    e.stopPropagation(); responder(+b.dataset.op);
  });
  ['pointerdown', 'pointerup', 'touchstart', 'touchend'].forEach((t) => raiz.addEventListener(t, (e) => { if (e.target.closest('[data-op],[data-empezar]')) e.stopPropagation(); }));
  document.body.appendChild(raiz);
  document.body.classList.toggle('tv-cel', PUBLICO);

  /* con Firebase la respuesta viaja con el tiempo de este módulo (el del motor no se reinicia si la presentadora reabre la pregunta) */
  function enviar(q, op, dt) {
    try {
      if (C.sala && C.sala.firebase) {
        const app = firebase.app('puntos'), u = app.auth().currentUser;
        if (u) { let nom = (sala.nombres && sala.nombres[u.uid]) || ''; if (!nom) { try { nom = localStorage.getItem('puntos-nombre') || ''; } catch (e) { /* */ } }
          app.database().ref('salas/' + (C.sala.id || window.PUNTOS.archivo).replace(/[^a-z0-9-]/gi, '-') + '/respuestas/r' + q + '/' + u.uid).set({ op, dt, nombre: nom }).catch(() => {}); return; }
      }
    } catch (e) { /* cae al envío del motor */ }
    sala.responder(q, op);
  }
  function responder(op) {
    const { i, k } = M.actual(), q = abierta(i, k); if (q == null || resta() <= 0) return;
    if (PUBLICO) { if (mias[q] || respDe(q)[yo()]) return; mias[q] = { op, dt: Date.now() - t0 }; guardar('mias', mias); enviar(q, op, mias[q].dt); vibrar(25); }
    else { if (!tocable() || local[q]) return; local[q] = { op, dt: Date.now() - t0 }; guardar('local', local); }
    sig = ''; dibujar();
  }
  /* la pantalla grande se toca solo si no hay celulares de verdad conectados (red caída o prueba): «Probar el juego acá» */
  const tocable = () => !PUBLICO && !(C.sala && C.sala.firebase && sala.vivo);

  const reloj = (r) => `<div class="tv-reloj" id="tv-reloj"><svg viewBox="0 0 36 36" aria-hidden="true"><circle class="f" cx="18" cy="18" r="15.9"/><circle class="a" cx="18" cy="18" r="15.9" pathLength="100"/></svg><b id="tv-seg">${Math.ceil(r)}</b></div>`;
  const medalla = (n) => `<span class="tv-pos p${n}">${n}</span>`;

  /* ── las vistas ── */
  const CHECK = '<svg class="chk" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>';
  const puntos = (q) => { const m = yo(); return (m && respDe(q)[m]) || (PUBLICO ? mias[q] : local[q]) || null; };
  const punto = (cls, n) => `<i class="${cls}">${n || ''}</i>`;
  const dots = (q) => `<div class="tv-dots" aria-hidden="true">${P.map((_, j) => `<i class="${j < q ? 'h' : j === q ? 'a' : ''}"></i>`).join('')}</div>`;
  const racha = (q) => { const m = yo(); if (!m) return 0; let n = 0; for (let x = q; x >= 0; x--) { const v = respDe(x)[m]; if (v && puntosDe(x, v)) n++; else break; } return n; };

  /* LA PREGUNTA (pantalla grande) */
  function vistaPregunta(i, k, q, rev) {
    const p = P[q], r = respDe(q), votos = p.o.map((_, j) => Object.values(r).filter((v) => v && +v.op === j).length), total = Object.keys(r).length;
    const acert = Object.values(r).filter((v) => puntosDe(q, v)).length;
    const toc = tocable() && !rev;
    const nota = !rev && !(C.sala && C.sala.firebase && sala.vivo)
      ? `<p class="tv-nota">${C.sala && C.sala.firebase ? 'Sin conexión con los celulares.' : 'Sin sala en vivo.'} <b>Probar el juego acá:</b> tocá la opción que elige la sala.</p>` : '';
    const ops = p.o.map((o, j) => { const pc = total ? Math.round(votos[j] / total * 100) : 0;
      return `<li class="tv-op${rev ? (j === p.c ? ' bien' : ' mal') : ''}${local[q] && local[q].op === j ? ' mia' : ''}" style="--i:${j}"${toc ? ` data-op="${j}" role="button" tabindex="0"` : ''}>
      <span class="l">${LETRAS[j]}</span><span class="t">${esc(o)}</span>${rev ? `${j === p.c ? CHECK : ''}<span class="pc"><b>${pc}%</b><small>${votos[j]}</small></span><span class="v" style="--w:${pc}%"><i></i></span>` : ''}</li>`; }).join('');
    return `<div class="tv-g tv-preg${rev ? ' rev' : ''}"><div class="tv-bg"></div><div class="tv-wm" aria-hidden="true">${String(q + 1).padStart(2, '0')}</div>
      ${rev ? '' : `<div class="tv-timebar"><i id="tv-barra-g" style="width:${resta() / SEG * 100}%"></i></div>`}
      <div class="tv-cab"><div class="tv-etq"><p class="tv-n">Pregunta <b>${q + 1}</b><small> de ${N}</small></p>${dots(q)}</div>
        ${rev ? `<p class="tv-res"><b data-n="${acert}">${acert}</b> ${acert === 1 ? 'persona acertó' : 'personas acertaron'}${total ? ` de ${total}` : ''}</p>` : reloj(resta())}</div>
      <h1 class="tv-q">${esc(p.q)}</h1>
      <ol class="tv-ops n${p.o.length}">${ops}</ol>
      ${rev ? `<p class="tv-dato"><em>Dato</em><span>${md(p.dato)}</span></p>` : `<p class="tv-resp" id="tv-resp">${total ? `<b>${total}</b> ${total === 1 ? 'respondió' : 'respondieron'}` : ' '}</p>${nota}`}
      ${nota ? '' : miniQr()}</div>`;
  }
  /* LA PREGUNTA (celular) */
  function vistaCel(i, k, q, rev) {
    const p = P[q], m = yo(), v = (m && respDe(q)[m]) || mias[q], pts = v ? puntosDe(q, v) : 0;
    const tab = tabla(q), lugar = m ? tab.findIndex((x) => x.id === m) + 1 : 0, mi = tab.find((x) => x.id === m), rc = racha(q);
    const cerrada = rev || resta() <= 0;
    const ops = p.o.map((o, j) => {
      let c = ''; if (rev || (v && cerrada)) c = j === p.c ? ' bien' : (v && +v.op === j ? ' mal' : ' off'); else if (v) c = +v.op === j ? ' mia' : ' off';
      return `<button type="button" class="tv-b${c}" style="--i:${j}" data-op="${j}"${v || cerrada ? ' disabled' : ''}><i>${LETRAS[j]}</i><span>${esc(o)}</span>${c === ' bien' ? CHECK : ''}</button>`; }).join('');
    let msg;
    if (!rev && !v && !cerrada) msg = '<p class="tv-msg">Elegí una opción. Cuanto antes, más puntos.</p>';
    else if (!rev && v && !cerrada) msg = '<p class="tv-msg ok">¡Respuesta enviada! Esperá la revelación.</p>';
    else if (!rev) msg = `<p class="tv-msg">${v ? 'Se acabó el tiempo.' : 'Se acabó el tiempo: esta no llegó.'}</p>`;
    else msg = `<div class="tv-cel-res ${pts ? 'bien' : 'mal'}"><b>${pts ? `¡Bien! +${pts}` : v ? 'Esta no' : 'Sin respuesta'}</b><span>${pts ? (rc >= 2 ? `Racha de ${rc} aciertos` : 'Acertaste') : `Era ${LETRAS[p.c]}: ${esc(p.o[p.c])}`}</span></div><p class="tv-dato"><em>Dato</em><span>${md(p.dato)}</span></p>`;
    return `<div class="tv-g tv-preg tv-c${rev ? ' rev' : ''}">
      <div class="tv-hud"><div><small>Pregunta</small><b>${q + 1}<em>/${N}</em></b></div><div><small>Puntos</small><b>${mi ? mi.puntos : 0}</b></div>${rev ? `<div><small>Lugar</small><b>${lugar ? lugar + '°' : '–'}</b></div>` : `<div class="tv-t"><small>Tiempo</small><b id="tv-seg">${Math.ceil(resta())}</b></div>`}</div>
      ${rev ? dots(q) : `<div class="tv-barra"><i id="tv-barra" style="width:${resta() / SEG * 100}%"></i></div>`}
      <h1 class="tv-q">${esc(p.q)}</h1>
      <div class="tv-bs">${ops}</div>${msg}</div>`;
  }

  /* LA PORTADA y SUMATE (pantalla grande) y la espera (celular) */
  const qrSvg = (() => { let h = null; return () => { if (h != null) return h; const u = C.sala && C.sala.publico; h = ''; try { if (u && typeof qrcode === 'function') { const q = qrcode(0, 'M'); q.addData(u); q.make(); h = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } } catch (e) { h = ''; } return h; }; })();
  const urlCorta = () => ((C.sala && C.sala.publico) || '').replace(/^https?:\/\//, '').replace(/#publico$/, '');
  function vistaPortada() {
    const tema = ['Capacitaciones', 'Auditorías', 'Certificaciones', 'Inspecciones'], cinta = tema.concat(tema).concat(tema).concat(tema).map((t) => `<span>${t}</span><i></i>`).join('');
    return `<div class="tv-g tv-portada"><div class="tv-bg"><u class="g1"></u><u class="g2"></u></div><div class="tv-izq">
      <p class="tv-n">Juego · Control de Calidad</p>
      <h1 class="tv-tit">¿Cuánto sabés<br>de Calidad?</h1>
      <div class="tv-anio">2026</div>
      <div class="tv-datos"><div><b>${N}</b><span>preguntas</span></div><div><b>${SEG} s</b><span>para responder</span></div><div><b>${PREMIOS}</b><span>premios</span></div></div></div>
      <div class="tv-der" aria-hidden="true">
        <div class="tv-tile t1"><img src="img/calidad.webp" alt=""><span>Respondé desde tu celular</span></div>
        <div class="tv-tile t2"><i>A</i><i>B</i><i class="ok">C</i></div>
        <div class="tv-tile t3"><u class="s2"></u><u class="s1"></u><u class="s3"></u></div></div>
      <div class="tv-cinta" aria-hidden="true"><div>${cinta}</div></div></div>`;
  }
  /* quiénes están conectados AHORA (la lista en vivo de Firebase): sala.nombres acumula a propósito, para que el ranking no pierda a quien se fue */
  const SALA_ID = ((C.sala && C.sala.id) || C.archivo || 'presentacion').replace(/[^a-z0-9-]/gi, '-');
  let conectados = null;
  (function vigilar() {
    if (!(C.sala && C.sala.firebase)) return;
    try { firebase.app('puntos').database().ref('salas/' + SALA_ID + '/publico').on('value', (s) => {
      const v = s.val() || {}; conectados = {}; Object.entries(v).forEach(([k, x]) => { conectados[k] = String((x && x.nombre) || '').slice(0, 24); }); sig = ''; });
    } catch (e) { setTimeout(vigilar, 1000); }
  })();
  function nombresConectados() { return Object.values(conectados || sala.nombres || {}).filter(Boolean).slice(-16); }
  function vistaSumate() {
    const n = sala.personas || 0, qr = qrSvg();
    return `<div class="tv-g tv-sumate"><div class="tv-bg"><u class="g1"></u></div><div class="tv-izq">
      <p class="tv-n">Entrá al juego</p>
      <h1 class="tv-tit">Escaneá<br>y sumate</h1>
      <ol class="tv-pasos"><li><b>1</b>Escaneá el código con la cámara del celular</li><li><b>2</b>Elegí un apodo</li><li><b>3</b>Esperá la primera pregunta</li></ol>
      <div class="tv-cont"><b>${n}</b><span>${n === 1 ? 'persona conectada' : 'personas conectadas'}</span></div>
      <ul class="tv-chips">${nombresConectados().map((x) => `<li>${av(x, 'xs')}${esc(x)}</li>`).join('')}</ul></div>
      <div class="tv-der"><div class="tv-qrbox">${qr ? `<div class="tv-qr-g">${qr}</div>` : '<p class="tv-vacio">Falta la dirección pública (sala.publico)</p>'}<p>${esc(urlCorta())}</p></div></div></div>`;
  }
  /* diagnóstico del celular: si la base no acepta el apodo, lo dice en pantalla (el motor falla en silencio) */
  let diag = '', diagT = 0;
  function chequear(nom) {
    const t = Date.now(); if (t - diagT < 4000 || !nom) return; diagT = t;
    try {
      const app = firebase.app('puntos'), u = app.auth().currentUser; if (!u) { diag = 'no hay sesión anónima'; return; }
      const r = app.database().ref('salas/' + (window.PUNTOS.sala.id) + '/publico/' + u.uid);
      r.once('value').then((s) => { if (s.exists()) { diag = ''; return; }
        return r.set({ nombre: nom, t: firebase.database.ServerValue.TIMESTAMP }).then(() => { diag = ''; try { r.onDisconnect().remove(); } catch (e) { /* */ } }); })
        .catch((e) => { diag = 'la base rechazó el apodo (' + ((e && e.code) || (e && e.message) || 'error') + ')'; });
    } catch (e) { /* sin Firebase: no hay nada que chequear */ }
  }
  function vistaEspera(yaCasi) {
    const m = yo(); let nom = (m && sala.nombres && sala.nombres[m]) || ''; if (!nom) { try { nom = localStorage.getItem('puntos-nombre') || ''; } catch (e) { /* */ } }
    const n = sala.personas || 0; chequear(nom);
    return `<div class="tv-g tv-c tv-espera"><p class="tv-n">Calidad 2026</p>${nom ? av(nom, 'xl') : ''}<h1 class="tv-q">¡Ya estás adentro${nom ? ', ' + esc(nom) : ''}!</h1>
      <div class="tv-cel-res bien"><b>${n}</b><span>${n === 1 ? 'persona conectada' : 'personas conectadas'}</span></div>
      ${diag ? `<p class="tv-aviso">⚠ ${esc(diag)}</p>` : ''}<p class="tv-msg${yaCasi ? ' ok' : ''}">${yaCasi ? '¡Ya empieza! Tené el celular a mano: la primera pregunta aparece acá.' : 'Mirá la pantalla grande. En cuanto empiece el juego, las preguntas aparecen acá.'}</p></div>`;
  }
  const miniQr = () => { const q = qrSvg(); return q ? `<div class="tv-miniqr" aria-hidden="true"><div>${q}</div><span>Sumate<br><small>${esc(urlCorta())}</small></span></div>` : ''; };

  /* EL RANKING */
  const PREMIO = '<svg class="trofeo" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v3a5 5 0 0 1-10 0zM7 5H4v1.5A3.5 3.5 0 0 0 7.5 10M17 5h3v1.5A3.5 3.5 0 0 1 16.5 10M12 12v4M8.5 20h7M9.5 16h5v4h-5z"/></svg>';
  function vistaRanking(hasta, fin) {
    const tab = tabla(hasta), top = tab.slice(0, PREMIOS), resto = tab.slice(PREMIOS), max = Math.max(1, top[0] ? top[0].puntos : 1);
    const antes = !fin && hasta - (T.rankingCada || 3) >= 0 ? tabla(hasta - (T.rankingCada || 3)) : null;
    const tit = fin ? `<p class="tv-n">Resultado final <small>· ${tab.length} ${tab.length === 1 ? 'persona' : 'personas'}</small></p>`
      : `<p class="tv-n">Ranking <small>después de la pregunta ${hasta + 1} de ${N}</small></p>`;
    if (!top.length) return `<div class="tv-g tv-rank"><div class="tv-bg"></div>${tit}<p class="tv-vacio">Todavía no hay puntos. ¡La próxima es la que cuenta!</p></div>`;
    const delta = (x, j) => { if (!antes) return ''; const a = antes.findIndex((y) => y.id === x.id); if (a < 0) return '<span class="dl nuevo">nuevo</span>'; const d = a - j; return d > 0 ? `<span class="dl up">▲ ${d}</span>` : d < 0 ? `<span class="dl dn">▼ ${-d}</span>` : '<span class="dl">=</span>'; };
    /* el resto, en columnas que se achican según cuántos son, para que entren todos sin scroll */
    const n = resto.length, cols = n <= 10 ? 1 : n <= 24 ? 2 : n <= 45 ? 3 : 4, filas = Math.ceil(n / cols) || 1, rh = Math.min(5.6, 60 / filas);
    return `<div class="tv-g tv-rank${fin ? ' fin' : ''}"><div class="tv-bg"></div><div class="tv-cab"><div>${tit}<h1 class="tv-q">${fin ? 'Tabla <em>final</em>' : 'Así va la <em>tabla</em>'}</h1></div>
        <p class="tv-premio-tag">${PREMIO}<span>${fin ? 'Ganan premio' : 'Zona de premio'}<b>los ${PREMIOS} primeros</b></span></p></div>
      <div class="tv-rk${n ? '' : ' solo'}">
        <ol class="tv-lista p7">${top.map((x, j) => `<li style="--d:${j * 90}ms;--w:${Math.round(x.puntos / max * 100)}%">${medalla(j + 1)}${av(x.nombre)}<span class="nom">${esc(x.nombre)}</span><span class="bar"><i></i></span><b><span data-n="${x.puntos}">${x.puntos}</span><small> pts</small></b>${delta(x, j)}</li>`).join('')}</ol>
        ${n ? `<ol class="tv-todos" start="${PREMIOS + 1}" style="--cols:${cols};--rh:${rh.toFixed(2)}vh">${resto.map((x, j) => `<li><span class="p">${PREMIOS + j + 1}</span><span class="nom">${esc(x.nombre)}</span><b>${x.puntos}</b></li>`).join('')}</ol>` : ''}
      </div>
      <p class="tv-pie">${tab.length} ${tab.length === 1 ? 'persona juega' : 'personas juegan'}${fin ? ' · ¡Gracias por jugar!' : ` · quedan ${N - hasta - 1} preguntas`}</p>${fin ? '' : miniQr()}</div>`;
  }
  function vistaRankingCel(hasta, fin) {
    const tab = tabla(hasta), m = yo(), j = m ? tab.findIndex((x) => x.id === m) : -1, top = tab.slice(0, PREMIOS);
    const falta = j >= PREMIOS && tab[PREMIOS - 1] ? tab[PREMIOS - 1].puntos - tab[j].puntos + 1 : 0;
    const msg = j < 0 ? '' : j < PREMIOS ? `<p class="tv-zona">${PREMIO}${fin ? '¡Ganaste un premio!' : '¡Estás en zona de premio!'}</p>`
      : fin ? '' : `<p class="tv-tu">Te faltan <b>${falta} pts</b> para entrar en los ${PREMIOS} primeros</p>`;
    return `<div class="tv-g tv-c tv-rank"><div class="tv-hud"><div><small>Tu lugar</small><b>${j >= 0 ? j + 1 + '°' : '–'}</b><em> de ${tab.length}</em></div><div><small>Puntos</small><b>${j >= 0 ? tab[j].puntos : 0}</b></div></div>
      ${msg}<p class="tv-n">${fin ? 'Tabla final' : `Ranking <small>tras la pregunta ${hasta + 1}</small>`}</p>
      <ol class="tv-lista">${top.map((x, n) => `<li class="premio${x.id === m ? ' yo' : ''}">${medalla(n + 1)}<span class="nom">${esc(x.nombre)}</span><b>${x.puntos}</b></li>`).join('')}${j >= PREMIOS ? `<li class="yo">${medalla(j + 1)}<span class="nom">${esc(tab[j].nombre)}</span><b>${tab[j].puntos}</b></li>` : ''}</ol>
      <p class="tv-msg">${fin ? 'Gracias por jugar. Ya sigue la presentación.' : 'Mirá la pantalla grande. Sigue el juego.'}</p></div>`;
  }
  /* ¿LISTOS? en el celular: lo mismo que la pantalla grande, sin el botón */
  function vistaListoCel() {
    const m = yo(); let nom = (m && sala.nombres && sala.nombres[m]) || ''; if (!nom) { try { nom = localStorage.getItem('puntos-nombre') || ''; } catch (e) { /* */ } }
    const n = sala.personas || 0; chequear(nom);
    return `<div class="tv-g tv-c tv-listo-cel"><p class="tv-n">Todo listo${nom ? ` · ${esc(nom)}` : ''}</p>
      <h1 class="tv-q">¿Listos para jugar?</h1>
      <ul class="tv-reglas"><li><b>${N}</b><span>preguntas</span></li><li><b>${SEG}s</b><span>para cada una</span></li><li><b>+</b><span>rápido, más puntos</span></li><li><b>${PREMIOS}</b><span>premios</span></li></ul>
      ${diag ? `<p class="tv-aviso">⚠ ${esc(diag)}</p>` : ''}<p class="tv-ya"><i></i>¡Ya empieza! La primera pregunta aparece acá.</p>
      <p class="tv-msg">${n} ${n === 1 ? 'persona conectada' : 'personas conectadas'}</p></div>`;
  }
  /* ¿LISTOS? (entre el QR y la primera pregunta: el juego no arranca de golpe) */
  function vistaListo() {
    const n = sala.personas || 0;
    return `<div class="tv-g tv-listo"><div class="tv-bg"><u class="g1"></u><u class="g2"></u></div>
      <p class="tv-n">Todo listo</p>
      <h1 class="tv-tit">¿Listos para<br>jugar?</h1>
      <ul class="tv-reglas"><li><b>${N}</b><span>preguntas</span></li><li><b>${SEG}s</b><span>para cada una</span></li><li><b>+</b><span>rápido, más puntos</span></li><li><b>${PREMIOS}</b><span>premios</span></li></ul>
      <button type="button" class="tv-empezar" data-empezar>Empezar</button>
      <p class="tv-cuantos"><b>${n}</b> ${n === 1 ? 'persona conectada' : 'personas conectadas'}</p></div>`;
  }
  /* EL PODIO */
  const CORONA = '<svg class="corona" viewBox="0 0 48 32" aria-hidden="true"><path d="M3 28V8l11 9 10-14 10 14 11-9v20z"/></svg>';
  function vistaPodio() {
    const tab = tabla(N - 1), top = tab.slice(0, 3), resto = tab.slice(3, PREMIOS);
    if (!top.length) return '<div class="tv-g tv-podio"><div class="tv-bg"></div><h1 class="tv-q">¡Gracias por jugar!</h1><p class="tv-vacio">Esta vez nadie sumó puntos.</p></div>';
    const orden = [1, 0, 2].filter((n) => top[n]);   // 2.º, 1.º, 3.º
    return `<div class="tv-g tv-podio"><div class="tv-bg"><u class="g1"></u></div><p class="tv-n">Podio final</p>
      <ol class="tv-cols">${orden.map((n) => `<li class="c${n + 1}" style="--d:${[2, 1, 0][n] * 900 + 300}ms">${n === 0 ? CORONA : ''}${av(top[n].nombre, n === 0 ? 'xl' : 'lg')}<span class="nom">${esc(top[n].nombre)}</span><b class="pts"><span data-n="${top[n].puntos}">${top[n].puntos}</span><small> pts</small></b><span class="pie">${medalla(n + 1)}</span></li>`).join('')}</ol>
      ${resto.length ? `<ol class="tv-resto">${resto.map((x, n) => `<li style="--d:${3300 + n * 250}ms">${medalla(n + 4)}${av(x.nombre)}<span class="nom">${esc(x.nombre)}</span><b>${x.puntos}<small> pts</small></b></li>`).join('')}</ol>` : ''}
      <p class="tv-pie">${top[0].aciertos} de ${N} aciertos para ${esc(top[0].nombre)} · ¡Gracias por jugar!</p></div>`;
  }
  function vistaPodioCel() {
    const tab = tabla(N - 1), m = yo(), j = m ? tab.findIndex((x) => x.id === m) : -1, top = tab.slice(0, PREMIOS);
    const rep = P.map((_, q) => { const v = m && respDe(q)[m]; return `<i class="${v && puntosDe(q, v) ? 'ok' : 'no'}">${q + 1}</i>`; }).join('');
    return `<div class="tv-g tv-c tv-podio"><p class="tv-n">Terminó el juego</p>
      <div class="tv-cel-res ${j >= 0 && j < PREMIOS ? 'bien' : ''}"><b>${j >= 0 ? `Quedaste ${j + 1}°` : 'Gracias por jugar'}</b><span>${j >= 0 ? `${tab[j].puntos} puntos · ${tab[j].aciertos} de ${N} aciertos` : 'No llegaste a responder.'}</span></div>
      <div class="tv-rep" aria-label="Tus respuestas">${rep}</div>
      <ol class="tv-lista">${top.map((x, n) => `<li class="${x.id === m ? 'yo' : ''}">${medalla(n + 1)}<span class="nom">${esc(x.nombre)}</span><b>${x.puntos}</b></li>`).join('')}${j >= PREMIOS ? `<li class="yo">${medalla(j + 1)}<span class="nom">${esc(tab[j].nombre)}</span><b>${tab[j].puntos}</b></li>` : ''}</ol>
      <p class="tv-msg">Mirá la pantalla grande: sigue la tabla final con los premios.</p></div>`;
  }

  /* ── el ciclo: se redibuja solo si cambió algo; el reloj se mueve aparte ── */
  let sig = '', ult = null, ultAnim = '', ultTick = -1;
  function firma(i, k, t) {
    const q = t.tipo === 'pregunta' ? t.n : t.tipo === 'ranking' ? t.hasta : N - 1, m = yo();
    const r = t.tipo === 'pregunta' ? Object.keys(respDe(q)).length + ':' + JSON.stringify(Object.values(respDe(q)).map((v) => v && v.op)) : JSON.stringify(tabla(q).map((x) => [x.id, x.puntos]));
    return [i, k, r, m, !!sala.vivo, tocable(), sala.personas, Object.keys(sala.nombres || {}).length, !!(mias[q] || local[q]), diag, t.tipo === 'pregunta' && k === 0 ? resta() > 0 : 1].join('|');
  }
  function dibujar() {
    const { i, k } = M.actual(), t = infoDe(i);
    if (i < 0 || !t) { if (!raiz.hidden) { raiz.hidden = true; raiz.innerHTML = ''; } document.body.classList.remove('tv-on', 'tv-fin'); sig = ''; clave = ''; return; }
    arrancar(i, k);
    const f = firma(i, k, t); if (f === sig) return; sig = f;
    let h;
    if (t.tipo === 'portada') h = PUBLICO ? vistaEspera() : vistaPortada();
    else if (t.tipo === 'sumate') h = PUBLICO ? vistaEspera() : vistaSumate();
    else if (t.tipo === 'listo') h = PUBLICO ? vistaListoCel() : vistaListo();
    else if (t.tipo === 'pregunta') h = PUBLICO ? vistaCel(i, k, t.n, k >= 1) : vistaPregunta(i, k, t.n, k >= 1);
    else if (t.tipo === 'ranking') h = PUBLICO ? vistaRankingCel(t.hasta, t.fin) : vistaRanking(t.hasta, t.fin);
    else h = PUBLICO ? vistaPodioCel() : vistaPodio();
    const nuevo = entro; raiz.innerHTML = h; raiz.hidden = false; raiz.className = nuevo ? 'nuevo' : ''; entro = false;
    document.body.classList.add('tv-on'); document.body.classList.toggle('tv-fin', t.tipo === 'podio');
    if (t.tipo === 'podio') confeti();
    if (nuevo || ultAnim !== i + '.' + k) { ultAnim = i + '.' + k; contar(raiz);
      if (!PUBLICO) { if (t.tipo === 'pregunta' && k >= 1 && Object.values(respDe(t.n)).some((v) => puntosDe(t.n, v))) sonar.ok(); if (t.tipo === 'podio') sonar.fin(); }
      if (PUBLICO && t.tipo === 'pregunta' && k >= 1) { const v = puntos(t.n); vibrar(v && puntosDe(t.n, v) ? [30, 40, 30] : [140]); } }
    reloj0();
  }
  function reloj0() {
    const { i, k } = M.actual(); if (abierta(i, k) == null) return;
    const r = resta(), s = $('#tv-seg'), a = $('#tv-reloj .a'), b = $('#tv-barra');
    if (s) s.textContent = Math.ceil(r); if (a) a.style.setProperty('--resta', (1 - r / SEG) * 100);
    if (b) b.style.width = (r / SEG * 100) + '%';
    const bg = $('#tv-barra-g'); if (bg) bg.style.width = (r / SEG * 100) + '%';
    raiz.classList.toggle('urge', r <= 5 && r > 0);
    const c = Math.ceil(r); if (!PUBLICO && c !== ultTick) { if (c <= 5 && c > 0 && ultTick > c) sonar.tick(); ultTick = c; }
  }
  setInterval(() => { dibujar(); reloj0(); pasarSiCompleta(); }, 120);
  window.__tv = { tabla, respDe, yo, SEG, N };
  dibujar();
})();

/* sala.js — la sala en vivo del molde «Los puntos»: la pantalla grande manda dónde está la presentación y el
   público (los celulares que entraron por el QR, #publico) la sigue, se suma y responde el juego.
   ------------------------------------------------------------
   Dos maneras, y la presentación anda igual sin ninguna:
   · FIREBASE (Realtime Database + acceso anónimo): si contenido.js trae `sala.firebase` (la configuración del
     proyecto). Es lo que sirve para un público sin cuenta, desde cualquier celular. Ver GUIA-SALA.md.
   · ENTRE PESTAÑAS del mismo navegador (BroadcastChannel): sin configuración, para probar en una computadora
     (una pestaña es la pantalla grande y otra, con #publico, hace de celular).
   Seguridad (Firebase): solo la computadora de quien presenta puede mover la presentación (su id va en
   /config/presentadoras/<id> = true, una o varias computadoras; ver las reglas en GUIA-SALA.md); cada persona del público
   escribe solo lo suyo. */
window.SalaPuntos = async function (C, M) {
  'use strict';
  const S = M.sala, cfg = C.sala || {}, id = (cfg.id || C.archivo || 'presentacion').replace(/[^a-z0-9-]/gi, '-');
  const yo = (() => { try { let v = localStorage.getItem('puntos-yo'); if (!v) { v = Math.random().toString(36).slice(2, 12); localStorage.setItem('puntos-yo', v); } return v; } catch (e) { return Math.random().toString(36).slice(2, 12); } })();
  let tInicioRonda = {}, conectada = false, hayEstado = false;
  const aplicarEstado = (e) => {
    if (!e) return;
    if (!hayEstado) { hayEstado = true; marcarVivo(conectada); }
    if (!M.PUBLICO) return;
    const a = M.actual();
    if (e.ronda != null && tInicioRonda[e.ronda] == null) tInicioRonda[e.ronda] = Date.now();
    if (a.i !== e.i || a.k !== e.k) M.ir(e.i, e.k);
  };
  const ponerRespuestas = (r) => { S.respuestas = r || {}; M.pintarJuego(); };
  const ponerPublico = (pub) => {
    /* los nombres se acumulan: si alguien se desconecta, su nombre queda para el ranking */
    S.nombres = S.nombres || {}; Object.entries(pub || {}).forEach(([k, v]) => { const n = String((v && v.nombre) || '').slice(0, 24); if (n) S.nombres[k] = n; });
    S.personas = Object.keys(pub || {}).length; M.pintarJuego();
    if (!M.PUBLICO && C.paradas[M.actual().i] && C.paradas[M.actual().i].tipo === 'sumate') M.formar();
  };
  const marcarVivo = (con) => { conectada = con; const ok = con && (hayEstado || !M.PUBLICO); S.vivo = ok; document.body.classList.toggle('en-vivo', ok && !M.PUBLICO && !!cfg.firebase); if (M.PUBLICO) { let e = document.querySelector('.estado-sala'); if (!e) { e = document.createElement('p'); e.className = 'estado-sala'; document.body.appendChild(e); } e.className = 'estado-sala' + (ok ? ' ok' : ''); e.innerHTML = `<i></i>${ok ? 'En vivo' : con ? 'Esperando a la presentadora' : 'Sin conexión' + (S.motivo ? ` · ${S.motivo}` : '')}`; } };

  /* ── FIREBASE ─────────────────────────────────────────────────────────────── */
  if (cfg.firebase) {
    const cargar = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
    const V = cfg.versionFirebase || '10.12.2', base = `https://www.gstatic.com/firebasejs/${V}/`;
    try {
      await cargar(base + 'firebase-app-compat.js');
      await Promise.all([cargar(base + 'firebase-auth-compat.js'), cargar(base + 'firebase-database-compat.js')]);
    } catch (e) { S.motivo = 'no carga Firebase (¿la red bloquea gstatic.com?)'; marcarVivo(false); return; }
    const app = firebase.initializeApp(cfg.firebase, 'puntos');
    /* si falla la entrada anónima, el cartel dice por qué (p. ej. el dominio sin autorizar o el acceso anónimo apagado) */
    const cred = await app.auth().signInAnonymously().catch((e) => { S.motivo = 'no se pudo entrar: ' + ((e && e.code) || 'error').replace('auth/', ''); return null; });
    if (!cred) { marcarVivo(false); return; }
    S.motivo = 'sin respuesta de la base';
    const uid = cred.user.uid, db = app.database(), raiz = db.ref('salas/' + id);
    let miNombre = S.miNombre != null ? S.miNombre : null;
    db.ref('.info/connected').on('value', (s) => {
      const con = !!s.val(); marcarVivo(con);
      if (!con) return;
      if (miNombre != null) { const r = raiz.child('publico/' + uid); r.set({ nombre: miNombre, t: firebase.database.ServerValue.TIMESTAMP }).catch(() => {}); r.onDisconnect().remove(); }
      if (!M.PUBLICO) { const a = M.actual(); S.publicarEstado({ i: a.i, k: a.k, ronda: M.rondaAbierta ? M.rondaAbierta(a.i, a.k) : null }); }
    });
    raiz.child('publico').on('value', (s) => ponerPublico(s.val()));
    /* si esta computadora no está en config/presentadoras, Firebase rechaza el estado: la banda lo dice (y la tecla U da el id) */
    S.publicarEstado = (e) => { if (!M.PUBLICO) raiz.child('estado').set({ i: e.i, k: e.k, ronda: e.ronda == null ? null : 'r' + e.ronda, t: firebase.database.ServerValue.TIMESTAMP })
      .then(() => document.body.classList.remove('sin-permiso')).catch(() => document.body.classList.add('sin-permiso')); };
    const aplicarEstado0 = aplicarEstado;
    raiz.child('estado').on('value', (s) => { const v = s.val(); if (v && typeof v.ronda === 'string') v.ronda = +v.ronda.slice(1); aplicarEstado0(v); });
    S.unirse = (nombre) => { miNombre = nombre || ''; const r = raiz.child('publico/' + uid); r.set({ nombre: nombre || '', t: firebase.database.ServerValue.TIMESTAMP }); r.onDisconnect().remove(); };
    if (S.miNombre != null && M.PUBLICO) S.unirse(S.miNombre);
    raiz.child('juegos').on('value', (s) => { S.juegos = s.val() || {}; M.pintarJuego(); });
    /* el nombre viaja también con cada resultado y cada respuesta: el ranking no depende de la lista de conectados */
    S.enviarJuego = (r) => { raiz.child('juegos/' + uid).set({ aciertos: r.aciertos, ms: r.ms, fin: !!r.fin, sectores: r.sectores || {}, nombre: miNombre || '' }).catch(() => {}); };
    S.responder = (ronda, op) => { const dt = Date.now() - (tInicioRonda[ronda] || Date.now()); raiz.child(`respuestas/r${ronda}/${uid}`).set({ op, dt, nombre: miNombre || '' }).catch(() => {}); };
    /* las respuestas llegan como { r0: {...}, r1: {...} }: el motor las quiere por número de ronda */
    raiz.child('respuestas').on('value', (s) => { const v = s.val() || {}, out = {}; Object.keys(v).forEach((k) => { out[+k.slice(1)] = v[k]; }); ponerRespuestas(out); });
    /* la tecla U: el id de esta computadora, para ponerla en config/presentadoras. El cuadro no hace avanzar la
       presentación (antes, el clic para seleccionar el código pasaba de pantalla) y trae «Copiar el código». */
    S.mostrarId = () => {
      const viejo = document.getElementById('id-compu'); if (viejo) viejo.remove();
      const d = document.createElement('div'); d.id = 'id-compu';
      d.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:100;background:#EBF0FF;color:#1E2D46;padding:24px 28px;font:16px Roboto,sans-serif;max-width:92vw;border-radius:14px;box-shadow:0 2vh 6vh rgba(10,20,40,.35)';
      const btn = 'font:700 15px Roboto,sans-serif;padding:10px 14px;border:0;border-radius:8px;cursor:pointer;margin:6px 6px 0 0';
      d.innerHTML = '<b>Id de esta computadora</b><br><small>En Firebase va en config → presentadoras, como clave, con el valor true.</small><br>'
        + '<code style="display:block;margin:12px 0;padding:10px 12px;background:#FFFFFF;border-radius:8px;font-size:18px;user-select:all;word-break:break-all">' + uid + '</code>'
        + '<button type="button" id="copiar-id" style="' + btn + 'background:#006EA0;color:#FFFFFF">Copiar el código</button>'
        + '<button type="button" id="limpiar" style="' + btn + 'background:#DCE3EC;color:#1E2D46">Borrar las respuestas y el público del ensayo</button>'
        + '<button type="button" id="cerrar-id" style="' + btn + 'background:#1E2D46;color:#FFFFFF">Cerrar</button> <span id="limpio"></span>';
      ['pointerdown', 'pointerup', 'click', 'touchstart', 'touchend'].forEach((t) => d.addEventListener(t, (e) => e.stopPropagation()));
      document.body.appendChild(d);
      d.querySelector('#cerrar-id').onclick = () => d.remove();
      d.querySelector('#copiar-id').onclick = () => {
        const listo = () => { d.querySelector('#copiar-id').textContent = '¡Copiado!'; };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(uid).then(listo).catch(() => { const r = document.createRange(); r.selectNodeContents(d.querySelector('code')); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); document.execCommand('copy'); listo(); });
        else { const r = document.createRange(); r.selectNodeContents(d.querySelector('code')); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); document.execCommand('copy'); listo(); }
      };
      d.querySelector('#limpiar').onclick = () => Promise.all([raiz.child('respuestas').remove(), raiz.child('publico').remove(), raiz.child('estado').remove(), raiz.child('juegos').remove()]).then(() => { d.querySelector('#limpio').textContent = 'Listo.'; }).catch(() => { d.querySelector('#limpio').textContent = 'No se pudo: esta computadora no es la de quien presenta.'; });
    };
    return;
  }

  /* ── ENTRE PESTAÑAS (para probar sin servidor) ────────────────────────────── */
  if (!('BroadcastChannel' in window)) return;
  const bc = new BroadcastChannel('puntos-' + id), pub = {}, resp = {};
  let estado = null;
  bc.onmessage = (m) => {
    const d = m.data || {};
    if (d.tipo === 'estado') { estado = d.e; aplicarEstado(d.e); }
    if (d.tipo === 'hola' && !M.PUBLICO) { if (estado) bc.postMessage({ tipo: 'estado', e: estado }); }
    if (d.tipo === 'unirse' && !M.PUBLICO) { pub[d.id] = { nombre: d.nombre }; ponerPublico(pub); }
    if (d.tipo === 'juego' && !M.PUBLICO) { S.juegos = { ...S.juegos, [d.id]: d.r }; M.pintarJuego(); }
    if (d.tipo === 'responder' && !M.PUBLICO) { (resp[d.ronda] = resp[d.ronda] || {})[d.id] = { op: d.op, dt: d.dt }; ponerRespuestas(resp); }
  };
  S.publicarEstado = (e) => { estado = e; bc.postMessage({ tipo: 'estado', e }); };
  S.enviarJuego = (r) => { bc.postMessage({ tipo: 'juego', id: yo, r }); };
  S.unirse = (nombre) => { bc.postMessage({ tipo: 'unirse', id: yo, nombre }); };
  S.responder = (ronda, op) => { bc.postMessage({ tipo: 'responder', id: yo, ronda, op, dt: Date.now() - (tInicioRonda[ronda] || Date.now()) }); };
  marcarVivo(true);
  if (M.PUBLICO) bc.postMessage({ tipo: 'hola' });
};

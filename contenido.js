/* ── LAS PREGUNTAS ─────────────────────────────────────────────────────────── */
/* Salen de Preguntas_de_Calidad.docx (el texto y las opciones, en el mismo orden). El .docx NO marcaba la correcta ni traía
   el dato: la correcta y el dato se tomaron de «Destacados y relevantes 2026» (RESUMEN_2026_moderno.pdf). CONFIRMAR con el Área. */
const PREGUNTAS = [
  { q: 'Cantidad de capacitaciones por plan de capacitación 2026',
    o: ['563', '495', '526'], c: 0,
    dato: '**563 capacitaciones** por cronograma, repartidas entre Frescos I, Frescos II, Elaborados, Salón y Seguridad.' },
  { q: 'Cantidad de colaboradores capacitados por plan de capacitación 2026',
    o: ['2.850', '3.088', '3.122'], c: 1,
    dato: '**3.088 colaboradores** capacitados por el plan de capacitación.' },
  { q: 'Cantidad de capacitaciones realizadas en auditorías al 30/11/26',
    o: ['2.639', '2.788', '2.424'], c: 0,
    dato: '**2.639 capacitaciones** realizadas en el marco de las auditorías.' },
  { q: 'Cantidad de auditorías realizadas al 30/11/26',
    o: ['2.572', '3.020', '2.639'], c: 2,
    dato: '**2.639 auditorías** de calidad: el 95,7% salió bien.' },
  { q: 'Cantidad de auditorías de calidad calificadas «Mal» al 30/11/26',
    o: ['103', '114', '128'], c: 1,
    dato: '**114 auditorías** calificadas mal: el 4,3% del total.' },
  { q: 'Causa con mayor incidencia de desvíos',
    o: ['Vencimientos', 'Malas prácticas', 'Mal estado'], c: 0,
    dato: '**Mercadería vencida**, con 38 casos. Junto con el mal estado de refrigeración explica el 61% de los desvíos.' },
  { q: '¿Cuántas inspecciones de Bromatología, o de entes que tienen referencia al Dto. de Calidad, se recibieron hasta el 30/11/26?',
    o: ['410', '351', '310'], c: 1,
    dato: '**351 inspecciones**: 36 intimaciones a mejoras, 9 infracciones y 4 clausuras parciales.' }
];

const SEGUNDOS = 20;        // tiempo por pregunta
const RANKING_CADA = 3;     // ranking parcial después de cada tantas preguntas (y el podio al final)
const PREMIOS = 7;           // los primeros N de la tabla tienen premio: se resaltan en el ranking

/* ── LAS PANTALLAS ─────────────────────────────────────────────────────────── */
const pantallas = [
  { nombre: 'Portada', escena: 'noche', tag: 'Juego · Control de Calidad', forma: { tipo: 'fondo' }, trivia: { tipo: 'portada' },
    titulo: '¿Cuánto sabés de Calidad?',
    nota: 'Presentar el juego en 20 segundos: 7 preguntas, 20 segundos cada una, suma más quien responde rápido. Después, la pantalla «Sumate».' },
  { nombre: 'Sumate', escena: 'noche', tipo: 'sumate', tag: 'Entrá al juego', forma: { tipo: 'fondo' }, trivia: { tipo: 'sumate' },
    titulo: 'Escaneá y sumate',
    nota: 'Dar 30 a 45 segundos para que escaneen. Mirar el contador: cuando estén los que se esperan, avanzar.' },
  { nombre: '¿Listos?', escena: 'noche', tag: 'Por empezar', forma: { tipo: 'fondo' }, trivia: { tipo: 'listo' },
    titulo: '¿Listos?',
    nota: 'Una pausa antes de la primera pregunta: recordar las reglas y tocar «Empezar» (o la flecha) cuando la sala esté lista.' }
];
PREGUNTAS.forEach((p, j) => {
  pantallas.push({ nombre: `Pregunta ${j + 1}`, escena: 'papel', tag: `Pregunta ${j + 1} de ${PREGUNTAS.length}`, forma: { tipo: 'fondo' },
    trivia: { tipo: 'pregunta', n: j }, pasos: [{ auto: SEGUNDOS * 1000 }],
    nota: `Pregunta ${j + 1}: se muestra con la cuenta regresiva (${SEGUNDOS} s) y pasa sola a la respuesta; con una tecla se puede revelar antes. Correcta: ${'ABCD'[p.c]}.` });
  if ((j + 1) % RANKING_CADA === 0 && j + 1 < PREGUNTAS.length) {
    pantallas.push({ nombre: `Ranking después de la ${j + 1}`, escena: 'papel', tag: 'Ranking parcial', forma: { tipo: 'fondo' },
      trivia: { tipo: 'ranking', hasta: j }, nota: 'Ranking parcial: nombrar a los tres primeros y seguir.' });
  }
});
pantallas.push({ nombre: 'Podio', escena: 'noche', tag: 'Podio', forma: { tipo: 'fondo' }, parte: false,
  trivia: { tipo: 'podio' }, nota: 'Podio final. Aplauso, y después la tabla completa con los que tienen premio.' });
pantallas.push({ nombre: 'Tabla final', escena: 'papel', tag: 'Tabla final', forma: { tipo: 'fondo' }, parte: false,
  trivia: { tipo: 'ranking', hasta: PREGUNTAS.length - 1, fin: true },
  nota: `Todos los que jugaron; resaltados, los ${PREMIOS} primeros (premio). De acá se pasa a la PowerPoint (B pone la pantalla en negro).` });

window.PUNTOS = {
  titulo: 'Calidad 2026: ¿cuánto sabés?',
  archivo: 'juego-calidad',
  marca: 'Control de Calidad',
  fuente: 'Control de Calidad',
  duracion: 10,
  trivia: { preguntas: PREGUNTAS, segundos: SEGUNDOS, rankingCada: RANKING_CADA, premios: PREMIOS },
  /* LA SALA EN VIVO: falta el Firebase con un id de sala propio (ver GUIA-SALA.md). Sin eso el juego anda igual:
     la pantalla grande juega sola («Probar el juego acá») y, en una computadora, pestañas del mismo navegador hacen de celulares.
     `publico`: la dirección pública con #publico (GitHub Pages), recién cuando se publique; sin ella no sale el QR. */
  sala: {
    id: 'juego-calidad',
    firebase: {
      apiKey: 'AIzaSyBJSjXg_OlJwTOYCnuxvQSza1GZW6RUyPI',
      authDomain: 'calidad---juego.firebaseapp.com',
      databaseURL: 'https://calidad---juego-default-rtdb.firebaseio.com',
      projectId: 'calidad---juego',
      storageBucket: 'calidad---juego.firebasestorage.app',
      messagingSenderId: '308615441563',
      appId: '1:308615441563:web:12103de427817e56dc6a3e'
    },
    publico: 'https://cotoaprendizaje.github.io/juego-calidad/#publico'   // GitHub Pages del repo cotoaprendizaje/juego-calidad
  },
  paradas: pantallas
};

/* la trivia (módulo propio de esta carpeta): se carga después del motor */
(function () {
  const ok = () => {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'trivia.css?v=1797262924'; document.head.appendChild(l);
    const s = document.createElement('script'); s.src = 'trivia.js?v=1797262924'; document.body.appendChild(s);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ok); else ok();
})();

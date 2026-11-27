// Arranque: portada, selección de caso y conexión de la línea de comandos.
import { Juego } from './engine.js';
import { UI } from './ui.js';
import { IA } from './ia.js';
import { escaparHTML, almacen, enfocarComando } from './util.js';
import { Dictado } from './dictado.js';
import { Sonido } from './audio.js';
import { Voces } from './voces.js';

const $ = (s) => document.querySelector(s);
const ia = new IA();
const ui = new UI();
const sonido = new Sonido();
ui.sonido = sonido;

function pintarSonido() {
  $('#btn-sonido').textContent = sonido.activo ? '♪ Sonido' : '♪ Silencio';
  $('#volumen').value = sonido.volumen;
  $('#volumen').disabled = !sonido.activo;
}
$('#btn-sonido').addEventListener('click', () => {
  sonido.alternar();
  pintarSonido();
});
$('#volumen').addEventListener('input', (e) => sonido.fijarVolumen(Number(e.target.value)));
pintarSonido();

const voces = new Voces();
ui.voces = voces;
function pintarVoces() {
  const b = $('#btn-voces');
  b.disabled = !voces.disponible;
  b.textContent = voces.activa ? 'Voces: sí' : 'Voces: no';
  b.title = !voces.disponible
    ? 'Este navegador no tiene síntesis de voz'
    : voces.hayNaturales
      ? 'Voces naturales disponibles'
      : 'Para voces más humanas, abre el juego en Microsoft Edge (voces "Natural", gratis)';
}
$('#btn-voces').addEventListener('click', () => {
  voces.alternar();
  pintarVoces();
});
pintarVoces();
if (voces.disponible) speechSynthesis.addEventListener?.('voiceschanged', pintarVoces);
let juego = null;
const historial = [];
let posHistorial = 0;

ia.encendida = almacen.getItem('puertogris:ia') !== 'off';
let avisoFallo = false;
ia.onFallo = () => {
  if (avisoFallo) return;
  avisoFallo = true;
  ui.aviso('La IA no responde: sigo en modo clásico', 4500);
  setTimeout(() => (avisoFallo = false), 60_000);
};

function pintarBotonIA() {
  const b = $('#btn-ia');
  if (!ia.disponible) {
    b.textContent = 'IA: no configurada';
    b.disabled = true;
    b.title = 'Pon tu ANTHROPIC_API_KEY en el archivo .env y reinicia el servidor';
  } else {
    b.textContent = ia.encendida ? 'IA: activa' : 'IA: apagada';
    b.title = `Modelo: ${ia.modelo}. Clic para ${ia.encendida ? 'apagarla (modo clásico, gratis)' : 'encenderla'}.`;
  }
}

$('#btn-ia').addEventListener('click', () => {
  ia.encendida = !ia.encendida;
  almacen.setItem('puertogris:ia', ia.encendida ? 'on' : 'off');
  pintarBotonIA();
});

async function portada() {
  juego = null;
  $('#juego').classList.add('oculto');
  $('#pizarra').classList.add('oculto');
  $('#portada').classList.remove('oculto');
  const casos = await fetch('cases/index.json').then((r) => r.json());
  const lista = $('#lista-casos');
  lista.innerHTML = casos
    .map((c) => {
      const guardado = almacen.getItem(`puertogris:${c.id}`);
      return `<div class="caso-ficha">
        <h3>${escaparHTML(c.titulo)}</h3>
        <p>${escaparHTML(c.resumen)}</p>
        ${guardado ? `<button data-continuar="${c.id}">Continuar</button>` : ''}
        <button data-nuevo="${c.id}" class="${guardado ? 'pequeno' : 'rojo'}">${guardado ? 'Empezar de nuevo' : 'Aceptar el caso'}</button>
      </div>`;
    })
    .join('');
  const archivo = Object.fromEntries(casos.map((c) => [c.id, c.archivo]));
  lista.querySelectorAll('[data-continuar]').forEach((b) => b.addEventListener('click', () => abrir(archivo[b.dataset.continuar], false)));
  lista.querySelectorAll('[data-nuevo]').forEach((b) =>
    b.addEventListener('click', () => {
      const id = b.dataset.nuevo;
      // Confirmación dentro de la página (algunos navegadores integrados no muestran confirm()).
      if (almacen.getItem(`puertogris:${id}`) && !b.dataset.confirmado) {
        b.dataset.confirmado = '1';
        b.textContent = 'Se borrará la partida. Pulsa otra vez para confirmar';
        b.classList.replace('pequeno', 'rojo');
        setTimeout(() => {
          if (!b.isConnected) return;
          delete b.dataset.confirmado;
          b.textContent = 'Empezar de nuevo';
          b.classList.replace('rojo', 'pequeno');
        }, 5000);
        return;
      }
      almacen.removeItem(`puertogris:${id}`);
      abrir(archivo[id], true);
    }),
  );
  $('#portada-ia').textContent = ia.disponible
    ? `IA conectada (${ia.modelo}). Puedes escribir con total libertad.`
    : 'Modo clásico: sin clave de API el juego entiende órdenes sencillas ("examinar escritorio", "hablar con Vera").';
}

async function abrir(archivo) {
  if (sonido.activo) sonido.iniciar(); // tras el clic del jugador, el navegador permite el audio
  voces.desbloquear(); // en iPhone la voz solo funciona si se activa durante un toque
  const caso = await fetch(`cases/${archivo}`).then((r) => r.json());
  juego = new Juego(caso, ui, ia);
  ui.conectar(juego);
  $('#portada').classList.add('oculto');
  $('#juego').classList.remove('oculto');
  $('#cmd').disabled = Boolean(juego.estado.final);
  pintarBotonIA();
  juego.empezar();
  enfocarComando();
}

ui.alSalir = portada;
$('#cmd').addEventListener('input', () => ui.actividad());

// Menú de ajustes (en el móvil se pliega tras el botón ⚙).
$('#btn-ajustes').addEventListener('click', (e) => {
  e.stopPropagation();
  $('#ajustes').classList.toggle('abierto');
});
document.addEventListener('click', (e) => {
  if (!e.target.closest('#ajustes, #btn-ajustes')) $('#ajustes').classList.remove('abierto');
});

// Botones (destinos, objetos del despacho): ejecutan la acción como si la hubieras escrito.
// Mientras el juego procesa una orden la línea queda en solo lectura (no se desactiva:
// en el móvil eso cerraría el teclado a cada frase).
let ocupado = false;
ui.alAccion = async (accion, eco) => {
  const input = $('#cmd');
  if (!juego || ocupado || input.disabled) return;
  ocupado = input.readOnly = true;
  await juego.accionDirecta(accion, eco);
  ocupado = input.readOnly = false;
  input.disabled = Boolean(juego.estado.final);
  enfocarComando();
};

$('#form-cmd').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = $('#cmd');
  const texto = input.value.trim();
  if (!texto || !juego || ocupado) return;
  const conTeclado = document.activeElement === input;
  historial.push(texto);
  posHistorial = historial.length;
  input.value = '';
  ocupado = input.readOnly = true;
  $('#pensando').classList.toggle('oculto', !ia.activa);
  await juego.procesar(texto);
  $('#pensando').classList.add('oculto');
  ocupado = input.readOnly = false;
  input.disabled = Boolean(juego.estado.final);
  if (conTeclado && !input.disabled) input.focus();
  else enfocarComando();
});

$('#cmd').addEventListener('keydown', (e) => {
  if (e.key === 'ArrowUp' && posHistorial > 0) {
    e.target.value = historial[--posHistorial];
    e.preventDefault();
  } else if (e.key === 'ArrowDown') {
    posHistorial = Math.min(historial.length, posHistorial + 1);
    e.target.value = historial[posHistorial] ?? '';
    e.preventDefault();
  }
});

// ---------------------------------------------------------------- altura visible real
// En el móvil el teclado tapa media pantalla; ajustamos el juego al hueco que queda para no perder nada de vista.
const vv = window.visualViewport;
let altoMaximo = 0;
function ajustarAlto() {
  const alto = Math.round(vv ? vv.height : window.innerHeight);
  altoMaximo = Math.max(altoMaximo, alto);
  const raiz = document.documentElement.style;
  raiz.setProperty('--alto', `${alto}px`);
  raiz.setProperty('--arriba', `${Math.round(vv ? vv.offsetTop : 0)}px`);
  document.body.classList.toggle('teclado', alto < altoMaximo * 0.78);
  const log = $('#log');
  log.scrollTop = log.scrollHeight;
}
vv?.addEventListener('resize', ajustarAlto);
vv?.addEventListener('scroll', ajustarAlto);
window.addEventListener('resize', ajustarAlto);
window.addEventListener('orientationchange', () => { altoMaximo = 0; setTimeout(ajustarAlto, 300); });
ajustarAlto();

// ---------------------------------------------------------------- dictado por voz
const dictado = new Dictado();
if (dictado.disponible) {
  const boton = $('#btn-micro');
  const input = $('#cmd');
  boton.classList.remove('oculto');
  boton.addEventListener('click', () => {
    if (dictado.escuchando) return dictado.parar();
    if (!juego || ocupado || input.disabled) return;
    voces.callar();
    const antes = input.placeholder;
    boton.classList.add('escuchando');
    input.placeholder = 'Te escucho…';
    dictado.escuchar({
      alParcial: (t) => (input.value = t),
      alFinal: (t) => {
        input.value = t;
        if (t.trim()) $('#form-cmd').requestSubmit();
      },
      alTerminar: () => {
        boton.classList.remove('escuchando');
        input.placeholder = antes;
      },
      alError: (e) => ui.aviso(e === 'not-allowed' || e === 'service-not-allowed' ? 'El navegador no deja usar el micrófono' : 'No te he entendido. Prueba otra vez.'),
    });
  });
}

await ia.comprobar();
portada();

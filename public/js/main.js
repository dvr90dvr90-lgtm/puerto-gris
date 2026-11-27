// Arranque: portada, selección de caso y conexión de la línea de comandos.
import { Juego } from './engine.js';
import { UI } from './ui.js';
import { IA } from './ia.js';
import { escaparHTML, almacen } from './util.js';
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
  $('#cmd').focus();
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
ui.alAccion = async (accion, eco) => {
  const input = $('#cmd');
  if (!juego || input.disabled) return;
  input.disabled = true;
  await juego.accionDirecta(accion, eco);
  input.disabled = Boolean(juego.estado.final);
  input.focus();
};

$('#form-cmd').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = $('#cmd');
  const texto = input.value.trim();
  if (!texto || !juego) return;
  historial.push(texto);
  posHistorial = historial.length;
  input.value = '';
  input.disabled = true;
  $('#pensando').classList.toggle('oculto', !ia.activa);
  await juego.procesar(texto);
  $('#pensando').classList.add('oculto');
  input.disabled = Boolean(juego.estado.final);
  input.focus();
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

await ia.comprobar();
portada();

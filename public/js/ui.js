// Interfaz: consola de texto, libreta, avisos, ventanas y acusación final.
import { Pizarra } from './board.js';
import { retrato, ilustracion } from './art.js';
import { escena } from './escenas.js';
import { CATALOGO, fecha, aMinutos, duracion } from './herramientas.js';
import { silueta } from './escenas.js';
import { escaparHTML, formatear, enfocarComando } from './util.js';

const $ = (s) => document.querySelector(s);

export class UI {
  constructor() {
    this.juego = null;
    this.log = $('#log');
    this.pizarra = new Pizarra(this);
    this.pestana = 'pistas';
    this.alSalir = () => {};
    this.alAccion = () => {};

    $('#btn-libreta').addEventListener('click', () => this.alternarLibreta());
    $('#btn-cerrar-libreta').addEventListener('click', () => this.alternarLibreta());
    $('#btn-cerrar-pizarra').addEventListener('click', () => this.cerrarPizarra());
    $('#btn-acusar').addEventListener('click', () => this.abrirAcusacion());
    $('#btn-menu').addEventListener('click', () => this.alSalir());
    $('#modal').addEventListener('click', (e) => {
      if (e.target.id === 'modal') this.cerrarModal();
    });
    document.querySelectorAll('.pestanas button').forEach((b) =>
      b.addEventListener('click', () => {
        this.pestana = b.dataset.tab;
        document.querySelectorAll('.pestanas button').forEach((x) => x.classList.toggle('activa', x === b));
        this.dibujarLibreta();
      }),
    );
    $('#libreta-notas').addEventListener('input', (e) => {
      this.juego.estado.notas = e.target.value;
      this.juego.guardar();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!$('#modal').classList.contains('oculto')) this.cerrarModal();
        else if (!$('#pizarra').classList.contains('oculto')) this.cerrarPizarra();
      }
      if (e.altKey && e.key.toLowerCase() === 'l') this.alternarLibreta();
      if (e.altKey && e.key.toLowerCase() === 'p') this.abrirPizarra();
    });
  }

  conectar(juego) {
    this.juego = juego;
    this.log.innerHTML = '';
    $('#titulo-caso').textContent = juego.caso.titulo;
    this.pizarra.conectar(juego);
    this.lugarActual = null;
    this.planos = {};
    $('#primer-plano').innerHTML = '';
  }

  // ------------------------------------------------------------ escenario

  efecto(nombre) {
    this.sonido?.efecto(nombre);
  }

  mostrarLugar(id, lugar) {
    this.quitarPlano('persona');
    this.quitarPlano('objeto');
    if (this.lugarActual === id) return;
    this.lugarActual = id;
    this.callar();
    const cont = $('#escena');
    for (const vieja of cont.querySelectorAll('.capa')) {
      vieja.classList.add('saliendo');
      setTimeout(() => vieja.remove(), 1300);
    }
    const capa = document.createElement('div');
    capa.className = 'capa';
    capa.innerHTML = escena(lugar.escena);
    cont.appendChild(capa);
    $('#rotulo-lugar').textContent = lugar.nombre;
    this.sonido?.cambiarLugar(lugar.sonido);
  }

  quitarPlano(tipo) {
    const el = this.planos[tipo];
    if (!el) return;
    delete this.planos[tipo];
    el.classList.add('saliendo');
    setTimeout(() => el.remove(), 400);
  }

  mostrarPersona(id, emocion) {
    const actual = this.planos.persona;
    if (actual?.dataset.id === id) return this.cambiarEmocion(id, emocion);
    this.quitarPlano('persona');
    const p = this.juego.caso.personas[id];
    const el = document.createElement('div');
    el.className = 'plano plano-persona';
    el.dataset.id = id;
    el.innerHTML = `<div class="vivo emo-${emocion || 'neutral'}">${retrato(p.retrato)}</div><div class="pie">${escaparHTML(p.nombre)}</div>`;
    $('#primer-plano').appendChild(el);
    this.planos.persona = el;
  }

  cambiarEmocion(id, emocion) {
    const el = this.planos.persona;
    if (!el || el.dataset.id !== id) return;
    const vivo = el.querySelector('.vivo');
    vivo.className = vivo.className.replace(/\bemo-\S+/g, '').trim() + ` emo-${emocion || 'neutral'}`;
  }

  hablar(texto) {
    const plano = this.planos.persona;
    const vivo = plano?.querySelector('.vivo');
    const id = plano?.dataset.id;
    const empezar = () => vivo?.classList.add('hablando');
    const terminar = () => vivo?.classList.remove('hablando');
    clearTimeout(this.finHablar);
    const persona = id && this.juego.caso.personas[id];
    if (persona && this.voces?.decir(id, persona, texto, this.juego.emocionDe(id), { alEmpezar: empezar, alTerminar: terminar })) return;
    if (!vivo) return;
    empezar();
    this.finHablar = setTimeout(terminar, Math.min(7000, 500 + texto.length * 40));
  }

  callar() {
    this.voces?.callar();
  }

  mostrarObjeto(imagen, nombre) {
    this.quitarPlano('objeto');
    const el = document.createElement('div');
    el.className = 'plano plano-objeto';
    el.innerHTML = `${ilustracion(imagen)}<div class="pie">${escaparHTML(nombre)}</div>`;
    $('#primer-plano').appendChild(el);
    this.planos.objeto = el;
  }

  // ------------------------------------------------------------ consola

  escribir({ tipo, texto, quien }) {
    const p = document.createElement('p');
    p.className = tipo;
    if (tipo === 'dialogo') p.innerHTML = `<span class="quien">${escaparHTML(quien)}</span>${formatear(texto)}`;
    else p.innerHTML = formatear(texto);
    this.log.appendChild(p);
    this.log.scrollTop = this.log.scrollHeight;
  }

  redibujarLog(entradas) {
    this.log.innerHTML = '';
    for (const e of entradas) this.escribir(e);
  }

  pintarReloj() {
    const { estado, caso } = this.juego;
    const r = $('#reloj');
    r.textContent = fecha(estado.minuto);
    const limite = caso.reloj?.limite ? aMinutos(caso.reloj.limite) : null;
    r.classList.toggle('cerca', limite !== null && limite - estado.minuto < 12 * 60);
    r.title = limite !== null ? `Tiempo límite: ${fecha(limite)}` : 'Día y hora del caso';
    $('#dinero').textContent = `${estado.dinero} $`;
    const cuenta = $('#cuenta');
    if (limite !== null) {
      const pago = this.juego.pagoActual();
      cuenta.innerHTML = `Quedan <b>${duracion(limite - estado.minuto)}</b>${pago !== null ? ` · Cobras <b>${pago} $</b>` : ''}`;
      cuenta.classList.toggle('cerca', limite - estado.minuto < 12 * 60);
    } else cuenta.textContent = '';
    if (!this.juego.enDespacho() && !$('#pizarra').classList.contains('oculto')) this.cerrarPizarra();
  }

  // ------------------------------------------------------------ barra de destinos

  pintarDestinos() {
    const cont = $('#destinos');
    const lista = this.juego.destinos();
    cont.innerHTML =
      `<span class="etiqueta">Ir a</span>` +
      lista.map((d) => `<button data-id="${d.id}" class="${d.aqui ? 'aqui' : ''} ${d.casa ? 'casa' : ''}">${escaparHTML(d.nombre)}</button>`).join('');
    cont.querySelectorAll('button').forEach((b) => {
      const d = lista.find((x) => x.id === b.dataset.id);
      if (d.aqui && this.juego.estado.lugar === d.id) b.disabled = true;
      b.addEventListener('click', () => this.alAccion({ accion: 'ir', objetivo: d.id }, `ir a ${d.nombre}`));
    });
  }

  // ------------------------------------------------------------ el despacho: objetos con los que se interactúa

  pintarObjetosDespacho() {
    const svg = $('#interactivos');
    const botones = $('#botones-despacho');
    if (!this.juego.enDespacho() || !this.juego.caso.despacho) {
      botones.innerHTML = '';
      return (svg.innerHTML = '');
    }
    const objetos = [
      { id: 'pizarra', nombre: 'Pizarra', sub: 'pistas e hilos', x: 36, y: 36, w: 188, h: 128, abrir: () => this.abrirPizarra() },
      { id: 'archivador', nombre: 'Archivador', sub: 'informes recibidos', x: 246, y: 66, w: 78, h: 176, abrir: () => this.abrirArchivador() },
      { id: 'telefono', nombre: 'Teléfono', sub: 'contratar servicios', x: 470, y: 160, w: 54, h: 32, abrir: () => this.abrirServicios() },
      { id: 'sofa', nombre: 'Sofá', sub: 'descansar y esperar', x: 40, y: 196, w: 190, h: 56, abrir: () => this.abrirSofa() },
    ];
    svg.innerHTML = objetos
      .map((o) => `<g class="obj" data-id="${o.id}">
        <rect class="obj-area" x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" rx="6"/>
        <text class="obj-nombre" x="${o.x + o.w / 2}" y="${o.y + o.h + 15}" text-anchor="middle">${o.nombre}</text>
        <text class="obj-sub" x="${o.x + o.w / 2}" y="${o.y + o.h + 27}" text-anchor="middle">${o.sub}</text>
      </g>`)
      .join('');
    svg.querySelectorAll('.obj').forEach((g) => g.addEventListener('click', () => objetos.find((o) => o.id === g.dataset.id).abrir()));
    // En el móvil, los mismos objetos como botones bajo la imagen (la CSS decide cuándo se ven).
    const orden = ['telefono', 'archivador', 'pizarra', 'sofa'];
    botones.innerHTML = orden
      .map((id) => objetos.find((o) => o.id === id))
      .map((o) => `<button data-id="${o.id}">${o.nombre}<small>${o.sub}</small></button>`)
      .join('');
    botones.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => objetos.find((o) => o.id === b.dataset.id).abrir()));
  }

  abrirServicios() {
    const j = this.juego;
    const activas = j.estado.operaciones.filter((o) => !o.cerrada);
    const caja = this.modal(`
      <h2>El teléfono</h2>
      <p>Tu agenda de contactos. Te quedan <b>${j.estado.dinero} $</b> para gastos. (También puedes pedirlo escribiendo, por ejemplo: «vigilar a Lou».)</p>
      ${j.herramientasDisponibles().map((hid) => {
        const h = CATALOGO[hid];
        const objetivos = j.objetivosPara(hid);
        const coste = j.costeDe(hid);
        const plazo = h.demora ? `resultado en ${h.demora} h` : `cubre ${h.duracion} h`;
        const sinDinero = j.estado.dinero < coste;
        return `<div class="servicio">
          <h4>${escaparHTML(h.nombre)} · ${coste} $ · ${plazo}</h4>
          <p>${escaparHTML(h.descripcion)}</p>
          <div class="fila">
            <select data-hid="${hid}" ${objetivos.length ? '' : 'disabled'}>${objetivos.length ? objetivos.map((o) => `<option value="${o.id}">${escaparHTML(o.nombre)}</option>`).join('') : '<option>— nada a lo que aplicarlo todavía —</option>'}</select>
            <button class="rojo" data-contratar="${hid}" ${objetivos.length && !sinDinero ? '' : 'disabled'} title="${sinDinero ? 'No te llega el dinero' : ''}">Contratar</button>
          </div>
        </div>`;
      }).join('')}
      <h3>En marcha</h3>
      ${activas.length ? activas.map((o) => `<p>— ${escaparHTML(CATALOGO[o.herramienta].nombre)}: ${escaparHTML(j.nombreDe(o.objetivo))} · ${o.entrega ? `resultado hacia el ${fecha(o.entrega)}` : `del ${fecha(o.inicio)} al ${fecha(o.fin)}`}</p>`).join('') : '<p><em>Nada en marcha.</em></p>'}
      <div class="modal-botones"><button data-cerrar>Colgar</button></div>`);
    caja.querySelectorAll('[data-contratar]').forEach((b) =>
      b.addEventListener('click', () => {
        const hid = b.dataset.contratar;
        const objetivo = caja.querySelector(`select[data-hid="${hid}"]`).value;
        this.cerrarModal();
        this.alAccion({ accion: 'herramienta', objetivo2: hid, objetivo }, `contratar ${CATALOGO[hid].nombre.toLowerCase()}: ${j.nombreDe(objetivo)}`);
      }),
    );
  }

  abrirArchivador() {
    const { estado } = this.juego;
    const infs = [...(estado.informes || [])].reverse();
    this.modal(`
      <h2>El archivador</h2>
      <p>Los informes, fotos y transcripciones que te han ido llegando, del más reciente al más antiguo.</p>
      ${infs.length ? infs.map((i) => `<h3>${fecha(i.minuto)} · ${escaparHTML(i.titulo)}</h3><p>${formatear(i.texto)}</p>`).join('') : '<p><em>El cajón está vacío. Contrata algún servicio desde el teléfono.</em></p>'}
      <div class="modal-botones"><button data-cerrar>Cerrar el cajón</button></div>`);
  }

  abrirSofa() {
    const caja = this.modal(`
      <h2>El sofá</h2>
      <p>Un sofá de cuero cuarteado que ha visto más noches que tú. El reloj sigue corriendo mientras descansas: cuanto más tardes en cerrar el caso, menos cobrarás.</p>
      <div class="botones-columna">
        <button data-esperar="noticias">Esperar noticias (hasta que llegue el próximo informe)</button>
        <button data-esperar="1h">Esperar una hora</button>
        <button data-esperar="dormir">Dormir unas horas (6 h)</button>
        <button data-esperar="manana">Dormir hasta mañana a las 9:00</button>
      </div>
      <div class="modal-botones"><button data-cerrar>Levantarse</button></div>`);
    const acciones = {
      noticias: [{ accion: 'esperar', hasta: 'noticias' }, 'esperar noticias'],
      '1h': [{ accion: 'esperar', minutos: 60 }, 'esperar una hora'],
      dormir: [{ accion: 'esperar', hasta: 'dormir' }, 'dormir'],
      manana: [{ accion: 'esperar', hasta: 'manana' }, 'dormir hasta mañana'],
    };
    caja.querySelectorAll('[data-esperar]').forEach((b) =>
      b.addEventListener('click', () => {
        this.cerrarModal();
        this.alAccion(...acciones[b.dataset.esperar]);
      }),
    );
  }

  abrirMaletin() {
    if (!this.juego?.enDespacho()) return this.aviso('Los contactos y el teléfono están en tu despacho');
    const j = this.juego;
    const { estado } = j;
    const nombre = (id) => j.nombreDe(id);
    const filas = j.herramientasDisponibles().map((id) => {
      const h = CATALOGO[id];
      const plazo = h.demora ? `resultado en ${h.demora} h` : `cubre ${h.duracion} h`;
      return `<tr><td>${escaparHTML(h.nombre)}<small>${escaparHTML(h.descripcion)}</small></td><td>${j.costeDe(id)} $</td><td>${plazo}</td><td><em>«${escaparHTML(h.ejemplo)}»</em></td></tr>`;
    });
    const activas = estado.operaciones.filter((o) => !o.cerrada);
    this.modal(`
      <h2>El maletín</h2>
      <p>Te quedan <b>${estado.dinero} $</b> para gastos. Para encargar algo, escríbelo con tus palabras.</p>
      <table class="tabla-maletin"><tr><th>Herramienta</th><th>Coste</th><th>Plazo</th><th>Cómo pedirlo</th></tr>${filas.join('')}</table>
      <h3>En marcha</h3>
      ${activas.length ? activas.map((o) => `<p>— ${escaparHTML(CATALOGO[o.herramienta].nombre)}: ${escaparHTML(nombre(o.objetivo))} · ${o.entrega ? `resultado hacia el ${fecha(o.entrega)}` : `hasta el ${fecha(o.fin)}`}</p>`).join('') : '<p><em>Nada en marcha.</em></p>'}
      <div class="modal-botones"><button data-cerrar>Cerrar</button></div>`);
  }

  mostrarFotoPersona(id) {
    const p = this.juego.caso.personas[id];
    this.quitarPlano('objeto');
    const el = document.createElement('div');
    el.className = 'plano plano-objeto';
    el.innerHTML = `${retrato(p.retrato)}<div class="pie">${escaparHTML(p.nombre)}</div>`;
    $('#primer-plano').appendChild(el);
    this.planos.objeto = el;
  }

  // Si el jugador pasa un rato sin hacer nada, una pista clave sin examinar brilla levemente un momento.
  actividad() {
    clearTimeout(this.tInactivo);
    $('#zonas').innerHTML = '';
    this.tInactivo = setTimeout(() => this.brilloDeAyuda(), 40_000);
  }

  brilloDeAyuda() {
    if (!this.juego || this.juego.estado.final || !$('#modal').classList.contains('oculto')) return this.actividad();
    const zonas = this.juego.pistasVisuales();
    if (zonas.length) {
      this.indiceBrillo = (this.indiceBrillo ?? -1) + 1;
      const z = zonas[this.indiceBrillo % zonas.length];
      $('#zonas').innerHTML = `<defs><radialGradient id="zona-grad"><stop offset="0" stop-color="#ffe6b0" stop-opacity=".5"/><stop offset=".55" stop-color="#ffe6b0" stop-opacity=".12"/><stop offset="1" stop-color="#ffe6b0" stop-opacity="0"/></radialGradient></defs>
        <circle class="brillo" cx="${z.x}" cy="${z.y}" r="${z.r}" fill="url(#zona-grad)"/>`;
    }
    clearTimeout(this.tInactivo);
    this.tInactivo = setTimeout(() => this.brilloDeAyuda(), 45_000);
  }

  refrescar() {
    if (!this.juego) return;
    $('#lugar-actual').textContent = this.juego.lugar.nombre;
    $('#figuras').innerHTML = this.juego.figurasPresentes().map((f) => silueta(f)).join('');
    this.pintarDestinos();
    this.pintarObjetosDespacho();
    this.pintarReloj();
    this.actividad();
    if (!$('#libreta').classList.contains('oculto')) this.dibujarLibreta();
  }

  aviso(texto, ms = 3200) {
    const d = document.createElement('div');
    d.className = 'aviso';
    d.style.animationDuration = ms + 'ms';
    d.textContent = texto;
    $('#avisos').appendChild(d);
    setTimeout(() => d.remove(), ms);
  }

  // ------------------------------------------------------------ libreta

  alternarLibreta() {
    $('#libreta').classList.toggle('oculto');
    this.dibujarLibreta();
  }

  dibujarLibreta() {
    if (!this.juego) return;
    const { caso, estado } = this.juego;
    const cont = $('#libreta-contenido');
    const notas = $('#libreta-notas');
    const esNotas = this.pestana === 'notas';
    cont.classList.toggle('oculto', esNotas);
    notas.classList.toggle('oculto', !esNotas);
    if (esNotas) {
      if (notas.value !== estado.notas) notas.value = estado.notas;
      return;
    }
    const vacio = (t) => `<p class="vacio">${t}</p>`;
    let html = '';
    if (this.pestana === 'pistas') {
      html = estado.pistas.length
        ? estado.pistas.map((id) => `<p class="entrada"><b>${escaparHTML(caso.pistas[id].titulo)}.</b> ${formatear(caso.pistas[id].texto)}</p>`).join('')
        : vacio('Todavía no has encontrado nada. Examina los lugares y los objetos.');
    } else if (this.pestana === 'declaraciones') {
      html = estado.conocidos.length
        ? estado.conocidos
            .map((pid) => {
              const p = caso.personas[pid];
              const hechos = (p.hechos || []).filter((h) => estado.hechos.includes(h.id));
              return `<h4>${escaparHTML(p.nombre)}</h4><p class="entrada"><b>Versión inicial:</b> ${formatear(p.declaracion)}</p>` +
                hechos.map((h) => `<p class="entrada">— ${formatear(h.resumen || h.texto)}</p>`).join('');
            })
            .join('')
        : vacio('No has hablado con nadie todavía.');
    } else if (this.pestana === 'informes') {
      const infs = [...(estado.informes || [])].reverse();
      const pendientes = (estado.operaciones || []).filter((o) => !o.cerrada);
      html =
        (pendientes.length ? `<p class="entrada"><b>En marcha:</b> ${pendientes.map((o) => `${escaparHTML(CATALOGO[o.herramienta].nombre)} (${escaparHTML(this.juego.nombreDe(o.objetivo))})`).join(', ')}.</p>` : '') +
        (infs.length
          ? infs.map((i) => `<h4>${fecha(i.minuto)} · ${escaparHTML(i.titulo)}</h4><p class="entrada">${formatear(i.texto)}</p>`).join('')
          : vacio('Aún no ha llegado ningún informe. Encarga vigilancias, cámaras o fichas desde el maletín.'));
    } else if (this.pestana === 'deducciones') {
      const ds = (caso.deducciones || []).filter((d) => estado.deducciones.includes(d.id));
      html = ds.length
        ? ds.map((d) => `<p class="entrada"><b>${escaparHTML(d.titulo)}.</b> ${formatear(d.texto)}</p>`).join('')
        : vacio('Une pistas y personas con hilo rojo en la pizarra. Si la relación es real, aparecerá aquí.');
    }
    cont.innerHTML = html;
  }

  // ------------------------------------------------------------ pizarra

  abrirPizarra() {
    if (!this.juego?.enDespacho()) return this.aviso('La pizarra está en tu despacho');
    $('#pizarra').classList.remove('oculto');
    this.pizarra.alAbrir();
  }

  cerrarPizarra() {
    $('#pizarra').classList.add('oculto');
    this.pizarra.alternarModoHilo(false);
    enfocarComando();
  }

  detalleCarta(id) {
    const { caso, estado } = this.juego;
    const [tipo, clave] = id.split(':');
    if (tipo === 'persona') {
      const p = caso.personas[clave];
      const conocido = estado.conocidos.includes(clave);
      const hechos = (p.hechos || []).filter((h) => estado.hechos.includes(h.id));
      this.modal(`
        <div class="detalle-carta">
          <div class="foto">${retrato(p.retrato)}</div>
          <div>
            <h2>${escaparHTML(p.nombre)}</h2>
            <p><em>${escaparHTML(p.rol)}</em></p>
            <p>${formatear(p.descripcion)}</p>
            ${conocido ? `<h3>Su versión</h3><p>${formatear(p.declaracion)}</p>` : ''}
            ${hechos.length ? `<h3>Lo que ha contado después</h3>${hechos.map((h) => `<p>— ${formatear(h.resumen || h.texto)}</p>`).join('')}` : ''}
          </div>
        </div>
        <div class="modal-botones"><button data-cerrar>Cerrar</button></div>`);
    } else if (tipo === 'pista') {
      const p = caso.pistas[clave];
      this.modal(`
        <div class="detalle-carta">
          <div class="foto">${ilustracion(p.imagen)}</div>
          <div><h2>${escaparHTML(p.titulo)}</h2><p>${formatear(p.texto)}</p></div>
        </div>
        <div class="modal-botones"><button data-cerrar>Cerrar</button></div>`);
    }
  }

  // ------------------------------------------------------------ ventanas

  modal(html) {
    const caja = $('#modal .modal-caja');
    caja.innerHTML = html;
    $('#modal').classList.remove('oculto');
    caja.querySelectorAll('[data-cerrar]').forEach((b) => b.addEventListener('click', () => this.cerrarModal()));
    return caja;
  }

  cerrarModal() {
    $('#modal').classList.add('oculto');
    if ($('#pizarra').classList.contains('oculto')) enfocarComando();
  }

  // ------------------------------------------------------------ acusación

  abrirAcusacion() {
    const { caso, estado } = this.juego;
    if (estado.final) return this.mostrarFinal(estado.final);
    const ac = caso.acusacion;
    const caja = this.modal(`
      <h2>Informe para el fiscal</h2>
      <p>Vas a cerrar el caso. El fiscal no da segundas oportunidades: si te equivocas o no puedes probarlo, no habrá otra ocasión.</p>
      <h3>¿Quién lo hizo?</h3>
      <div class="sospechosos">
        ${ac.sospechosos.map((id) => `<div class="sospechoso" data-id="${id}">${retrato(caso.personas[id].retrato)}${escaparHTML(caso.personas[id].nombre)}</div>`).join('')}
      </div>
      <h3>¿Le ayudó alguien?</h3>
      <select id="ac-complice"><option value="">Nadie, actuó solo</option>${ac.sospechosos.map((id) => `<option value="${id}">${escaparHTML(caso.personas[id].nombre)}</option>`).join('')}</select>
      <h3>¿Por qué?</h3>
      <select id="ac-movil"><option value="">— Elige el móvil —</option>${ac.movil.opciones.map((o, i) => `<option value="${i}">${escaparHTML(o)}</option>`).join('')}</select>
      <h3>¿Cómo lo hizo?</h3>
      <select id="ac-metodo"><option value="">— Elige el método —</option>${ac.metodo.opciones.map((o, i) => `<option value="${i}">${escaparHTML(o)}</option>`).join('')}</select>
      <h3>Pruebas que presentas (máximo ${ac.max_pruebas})</h3>
      <div class="pruebas">
        ${estado.pistas.length ? estado.pistas.map((id) => `<label><input type="checkbox" value="${id}"> <span>${escaparHTML(caso.pistas[id].titulo)}<small>${formatear(caso.pistas[id].texto)}</small></span></label>`).join('') : '<p><em>No tienes ninguna prueba. Mal asunto.</em></p>'}
      </div>
      <p id="ac-error" class="error" style="color:var(--rojo-claro)"></p>
      <div class="modal-botones">
        <button data-cerrar>Seguir investigando</button>
        <button id="ac-enviar" class="rojo">Presentar la acusación</button>
      </div>`);

    let elegido = null;
    caja.querySelectorAll('.sospechoso').forEach((el) =>
      el.addEventListener('click', () => {
        elegido = el.dataset.id;
        caja.querySelectorAll('.sospechoso').forEach((x) => x.classList.toggle('elegido', x === el));
      }),
    );
    const casillas = [...caja.querySelectorAll('.pruebas input')];
    casillas.forEach((c) =>
      c.addEventListener('change', () => {
        const marcadas = casillas.filter((x) => x.checked);
        if (marcadas.length > ac.max_pruebas) c.checked = false;
      }),
    );
    let confirmando = false;
    caja.querySelector('#ac-enviar').addEventListener('click', (e) => {
      const movil = caja.querySelector('#ac-movil').value;
      const metodo = caja.querySelector('#ac-metodo').value;
      const pruebas = casillas.filter((x) => x.checked).map((x) => x.value);
      const error = caja.querySelector('#ac-error');
      const complice = caja.querySelector('#ac-complice').value || null;
      if (!elegido) return (error.textContent = 'Señala a alguien.');
      if (complice === elegido) return (error.textContent = 'Nadie es cómplice de sí mismo.');
      if (movil === '' || metodo === '') return (error.textContent = 'El fiscal querrá saber por qué y cómo.');
      if (!pruebas.length) return (error.textContent = 'Sin pruebas no hay juicio. Elige al menos una.');
      if (!confirmando) {
        confirmando = true;
        e.target.textContent = '¿Seguro? No hay vuelta atrás';
        return;
      }
      const res = this.juego.acusar({ culpable: elegido, complice, movil: Number(movil), metodo: Number(metodo), pruebas });
      $('#cmd').disabled = true;
      this.efecto('final');
      this.mostrarFinal(res);
    });
  }

  mostrarFinal(res) {
    const { caso } = this.juego;
    const ac = caso.acusacion;
    const sellos = { perfecto: 'CASO CERRADO', parcial: 'CASO A MEDIAS', sin_pruebas: 'CASO SOBRESEÍDO', equivocado: 'ERROR JUDICIAL', tarde: 'CASO ARCHIVADO' };
    $('#cmd').disabled = true;
    const fallos = [];
    if (res.tipo === 'sin_pruebas') {
      if (!res.aciertaMovil) fallos.push('El móvil que presentaste no se sostenía.');
      if (!res.aciertaMetodo) fallos.push('Tu explicación de cómo lo hizo no cuadraba con los hechos.');
      if (res.pruebasBuenas < res.pruebasMinimas) fallos.push('Las pruebas que llevaste no bastaban para convencer a un jurado.');
    }
    const parrafos = (t) => [].concat(t).map((x) => `<p>${formatear(x)}</p>`).join('');
    this.modal(`
      <div class="final-sello ${res.tipo}">${sellos[res.tipo]}</div>
      <h2>${res.culpable ? `${escaparHTML(caso.personas[res.culpable].nombre)}, acusado` : 'Se acabó el tiempo'}</h2>
      ${parrafos(ac.finales[res.tipo])}
      ${fallos.map((f) => `<p><em>${f}</em></p>`).join('')}
      ${res.pago !== undefined ? `<h3>Cuentas</h3><p>Honorarios: <b>${res.pago} $</b>${res.tipo === 'parcial' ? ' (la mitad: el caso quedó a medias)' : ''}. Te sobraron ${res.dineroRestante ?? 0} $ de gastos${res.minuto !== undefined ? `. Cerraste el caso el ${fecha(res.minuto)}` : ''}.</p>` : ''}
      <h3>Lo que pasó de verdad</h3>
      ${parrafos(caso.solucion)}
      <p class="final-stats">Pistas encontradas: ${res.pistasEncontradas}/${res.pistasTotales} · Deducciones: ${res.deducciones}/${res.deduccionesTotales} · Turnos: ${res.turnos}</p>
      <div class="modal-botones">
        <button data-cerrar>Ver el expediente</button>
        <button id="fin-menu" class="rojo">Volver a la portada</button>
      </div>`);
    $('#fin-menu').addEventListener('click', () => {
      this.cerrarModal();
      this.alSalir();
    });
  }
}

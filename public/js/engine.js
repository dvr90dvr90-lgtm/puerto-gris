// Motor del juego: la única fuente de verdad. La IA solo traduce y da voz; las reglas viven aquí.
import { interpretarClasico, buscarHecho } from './parser.js';
import { azar, normalizar, almacen } from './util.js';
import { CATALOGO, TIEMPOS, aMinutos, enFranja, fecha, hora } from './herramientas.js';

const MAX_LOG = 300;

const REACCIONES_BASE = {
  acusacion: ['¿Me está acusando? Tenga mucho cuidado con lo que dice, detective.', 'Si tiene pruebas, enséñelas. Si no, cállese.'],
  amenaza: ['No me asusta, detective.', 'Con amenazas no va a llegar muy lejos.'],
  saludo: ['Buenas.', '¿Usted otra vez?'],
  despedida: ['Que le vaya bien.'],
  halago: ['*Media sonrisa.* Qué amable.'],
};

const PATRONES_FRASE = [
  ['acusacion', /\b(fuiste tu|fue usted|lo robaste|lo robo usted|has sido tu|ha sido usted|ladron|ladrona|culpable|lo hiciste|lo hizo usted|te acuso|le acuso|confiesa|confiese|robaste)\b/],
  ['amenaza', /\b(policia|carcel|detener|detenerte|arrestar|arrestarte|te voy a|le voy a|pagaras|pagara|te vas a enterar|calabozo|habla ya)\b/],
  ['halago', /\b(guapa|guapo|preciosa|precioso|bonita|cantas muy bien|canta muy bien|buen trabajo|me cae bien|elegante)\b/],
  ['despedida', /\b(adios|hasta luego|nos vemos|me voy|gracias por todo|hasta pronto)\b/],
  ['saludo', /^\s*(hola|buenas|buenos dias|buenas noches|buenas tardes|que tal|como esta|como estas)\b/],
];

function tipoDeFrase(t) {
  return PATRONES_FRASE.find(([, re]) => re.test(t))?.[0] ?? null;
}

export class Juego {
  constructor(caso, ui, ia) {
    this.caso = caso;
    this.ui = ui;
    this.ia = ia;
    this.clave = `puertogris:${caso.id}`;
    this.estado = this.cargar() ?? this.nuevoEstado();
    // Partidas guardadas con versiones anteriores del juego.
    this.estado.emociones ??= {};
    this.estado.minuto ??= aMinutos(caso.reloj?.inicio ?? '1 22:00');
    this.estado.dinero ??= caso.dinero_inicial ?? 200;
    this.estado.operaciones ??= [];
    this.estado.informes ??= [];
    this.estado.entregas ??= [];
    this.estado.eventosHechos ??= [];
    this.estado.identificados ??= [];
  }

  get ahora() {
    return this.estado.minuto;
  }

  herramientasDisponibles() {
    return (this.caso.herramientas ?? Object.keys(CATALOGO)).filter((id) => CATALOGO[id]);
  }

  costeDe(hid) {
    return this.caso.costes?.[hid] ?? CATALOGO[hid].coste;
  }

  /** Personas sobre las que puedes encargar algo: las que conoces en persona o por un informe. */
  personasFichables() {
    return [...new Set([...this.estado.conocidos, ...this.estado.identificados])];
  }

  lugaresConocidos() {
    return Object.keys(this.caso.lugares).filter((id) => this.tiene(`visto:${id}`));
  }

  emocionDe(id) {
    return this.estado.emociones[id] ?? this.caso.personas[id]?.animo ?? 'neutral';
  }

  ponerEmocion(id, emocion) {
    if (!emocion) return;
    this.estado.emociones[id] = emocion;
    this.ui.cambiarEmocion(id, emocion);
  }

  /** Persona con la que se está conversando (si sigue en el mismo lugar). */
  interlocutor() {
    const id = this.estado.interlocutor;
    return id && this.personasPresentes().includes(id) ? id : null;
  }

  /** Personas presentes que tienen sitio dibujado en la escena (silueta con su nombre o su oficio). */
  figurasPresentes() {
    const pos = this.lugar.posiciones || {};
    return this.personasPresentes()
      .filter((id) => pos[id])
      .map((id) => {
        const p = this.caso.personas[id];
        const conocido = this.estado.conocidos.includes(id);
        return { ...pos[id], id, retrato: p.retrato, nombre: conocido ? p.nombre_corto ?? p.nombre : null, rol: p.rol_corto ?? p.rol };
      });
  }

  /** Puntos clave de la ilustración que aún no has examinado: brillan levemente si pasas un rato sin hacer nada. */
  pistasVisuales() {
    const visibles = this.objetosVisibles();
    return (this.lugar.zonas || []).filter((z) => z.importante && visibles.includes(z.ref) && !this.tiene(`examinado:${z.ref}`));
  }

  imagenDe(id) {
    const c = this.caso;
    if (c.pistas[id]) return c.pistas[id].imagen;
    const o = c.objetos[id];
    if (!o) return null;
    if (o.imagen) return o.imagen;
    const pista = o.al_examinar?.pista;
    return pista ? c.pistas[[].concat(pista)[0]]?.imagen : null;
  }

  // ------------------------------------------------------------ estado

  nuevoEstado() {
    return {
      lugar: this.caso.inicio,
      inventario: [...(this.caso.inventario_inicial || [])],
      flags: [],
      pistas: [],
      hechos: [],
      deducciones: [],
      cogidos: [],
      conocidos: [],
      dialogos: {},
      emociones: {},
      pizarra: { cartas: {}, hilos: [], notas: {} },
      notas: '',
      log: [],
      final: null,
      turnos: 0,
    };
  }

  cargar() {
    try {
      const s = almacen.getItem(this.clave);
      return s ? JSON.parse(s) : null;
    } catch {
      return null;
    }
  }

  guardar() {
    this.estado.log = this.estado.log.slice(-MAX_LOG);
    almacen.setItem(this.clave, JSON.stringify(this.estado));
  }

  borrarPartida() {
    almacen.removeItem(this.clave);
  }

  tiene(flag) {
    return this.estado.flags.includes(flag);
  }

  marcar(flag) {
    if (!this.tiene(flag)) this.estado.flags.push(flag);
  }

  /** Requisitos: "flag" debe estar; "!flag" no debe estar. */
  cumple(requisitos) {
    return (requisitos || []).every((f) => (f.startsWith('!') ? !this.tiene(f.slice(1)) : this.tiene(f)));
  }

  otorgar(flags) {
    for (const f of flags || []) this.marcar(f);
  }

  // ------------------------------------------------------------ salida de texto

  decir(texto, tipo = 'narracion', extra = {}) {
    const entrada = { tipo, texto, ...extra };
    this.estado.log.push(entrada);
    this.ui.escribir(entrada);
    if (tipo === 'dialogo') this.ui.hablar(texto);
  }

  // ------------------------------------------------------------ consultas

  get lugar() {
    return this.caso.lugares[this.estado.lugar];
  }

  objetosVisibles() {
    return (this.lugar.objetos || []).filter((id) => {
      const o = this.caso.objetos[id];
      return o && !this.estado.cogidos.includes(id) && this.cumple(o.requiere);
    });
  }

  personasPresentes() {
    return (this.lugar.personas || []).filter((id) => {
      const p = this.caso.personas[id];
      return p && this.cumple(p.requiere) && (!p.horario || enFranja(this.ahora, p.horario));
    });
  }

  accesible(id) {
    const l = this.caso.lugares[id];
    return l && !l.oculto_hasta?.some((f) => !this.tiene(f));
  }

  /**
   * A dónde puedes ir: las salidas del lugar, tu despacho (siempre), y en taxi cualquier sitio de otro barrio
   * que ya conozcas o cuya dirección sepas (lugares marcados como "entrada").
   */
  salidas() {
    const c = this.caso;
    const aqui = this.lugar;
    const ids = new Set((aqui.salidas || []).filter((id) => this.accesible(id)));
    if (c.despacho && this.estado.lugar !== c.despacho) ids.add(c.despacho);
    for (const [id, l] of Object.entries(c.lugares)) {
      if (id === this.estado.lugar || l.barrio === aqui.barrio) continue;
      if (this.accesible(id) && (this.tiene(`visto:${id}`) || l.entrada)) ids.add(id);
    }
    return [...ids];
  }

  enDespacho() {
    return !this.caso.despacho || this.estado.lugar === this.caso.despacho;
  }

  /** Honorarios si cerraras el caso ahora: completos hasta cierta hora y luego bajan hasta el mínimo en el plazo límite. */
  pagoActual() {
    const h = this.caso.honorarios;
    if (!h) return null;
    const limite = aMinutos(this.caso.reloj?.limite ?? '99 00:00');
    const completo = aMinutos(h.completo_hasta ?? this.caso.reloj?.inicio ?? '1 00:00');
    if (this.ahora <= completo) return h.maximo;
    const f = Math.min(1, (this.ahora - completo) / Math.max(1, limite - completo));
    return Math.round((h.maximo - (h.maximo - h.minimo) * f) / 10) * 10;
  }

  hechosDisponibles(personaId) {
    const p = this.caso.personas[personaId];
    return (p.hechos || []).filter((h) => !this.estado.hechos.includes(h.id) && this.cumple(h.requiere));
  }

  hechosRevelados(personaId) {
    const p = this.caso.personas[personaId];
    return (p.hechos || []).filter((h) => this.estado.hechos.includes(h.id));
  }

  nombreDe(id) {
    const c = this.caso;
    return c.objetos[id]?.nombre ?? c.personas[id]?.nombre ?? c.lugares[id]?.nombre ?? c.pistas[id]?.titulo ?? id;
  }

  /** Lo que la IA (o el intérprete clásico) necesita saber para entender un comando. */
  contexto() {
    const c = this.caso;
    const ent = (id, x) => ({ id, nombre: x.nombre ?? x.titulo, alias: x.alias || [] });
    return {
      lugar: { id: this.estado.lugar, nombre: this.lugar.nombre },
      salidas: this.salidas().map((id) => ent(id, c.lugares[id])),
      objetos: this.objetosVisibles().map((id) => ent(id, c.objetos[id])),
      inventario: this.estado.inventario.map((id) => ent(id, c.objetos[id])),
      personas: this.personasPresentes().map((id) => ({ ...ent(id, c.personas[id]), rol: c.personas[id].rol })),
      pistas: this.estado.pistas.map((id) => ent(id, c.pistas[id])),
      conversando_con: this.interlocutor() ? ent(this.interlocutor(), c.personas[this.interlocutor()]) : null,
      hora: fecha(this.ahora),
      herramientas: this.herramientasDisponibles().map((id) => ({ id, nombre: CATALOGO[id].nombre, se_aplica_a: CATALOGO[id].tipo })),
      personas_conocidas: this.personasFichables().map((id) => ent(id, c.personas[id])),
      lugares_conocidos: this.lugaresConocidos().map((id) => ent(id, c.lugares[id])),
      ultimas_lineas: this.estado.log.slice(-6).map((l) => l.texto),
    };
  }

  // ------------------------------------------------------------ inicio

  empezar() {
    if (this.estado.log.length) {
      this.ui.redibujarLog(this.estado.log);
      this.ui.mostrarLugar(this.estado.lugar, this.lugar);
      this.ui.refrescar();
      if (this.estado.final) this.ui.mostrarFinal(this.estado.final);
      return;
    }
    for (const id of this.caso.pizarra_inicial || []) this.ui.pizarra.agregar(id);
    this.decir(this.caso.titulo, 'titulo');
    for (const p of this.caso.intro) this.decir(p, 'narracion');
    this.describirLugar(false);
    this.decir('(Escribe con tus palabras lo que quieres hacer. Si te pierdes, "mirar" repasa el lugar con calma y "ayuda" muestra ejemplos. El tiempo corre: cada cosa que haces gasta minutos del reloj.)', 'sistema');
    this.marcar(`visto:${this.estado.lugar}`);
    this.guardar();
    this.ui.refrescar();
  }

  // ------------------------------------------------------------ bucle principal

  async procesar(texto) {
    if (this.estado.final) return;
    this.decir(texto, 'jugador');
    this.estado.turnos++;
    this.ui.efecto('tecla');
    this.ui.callar();
    const contexto = this.contexto();
    let accion = null;
    if (this.ia.activa) accion = await this.ia.interpretar(texto, contexto);
    if (!accion) accion = interpretarClasico(texto, contexto);
    await this.ejecutarYAvanzar(accion);
  }

  /** Acción lanzada desde un botón (destinos, objetos del despacho). Se anota en el registro como si la hubieras escrito. */
  async accionDirecta(accion, eco) {
    if (this.estado.final) return;
    this.decir(eco, 'jugador');
    this.estado.turnos++;
    this.ui.callar();
    await this.ejecutarYAvanzar(accion);
  }

  async ejecutarYAvanzar(accion) {
    try {
      await this.ejecutar(accion);
      if (accion.accion !== 'esperar' && !this.estado.final) this.avanzar(this.caso.tiempos?.[accion.accion] ?? TIEMPOS[accion.accion] ?? 2);
    } catch (e) {
      console.error(e);
      this.decir('Algo se torció en el motor del juego. Prueba con otras palabras.', 'error');
    }
    this.guardar();
    this.ui.refrescar();
  }

  /** Grandes destinos de la ciudad para la barra superior: tu despacho y los sitios que conoces. */
  destinos() {
    const c = this.caso;
    const lista = Object.entries(c.lugares)
      .filter(([id, l]) => (id === c.despacho || l.entrada) && this.accesible(id))
      .map(([id, l]) => ({ id, nombre: l.destino ?? l.nombre, aqui: l.barrio === this.lugar.barrio, casa: id === c.despacho }));
    return lista.sort((a, b) => b.casa - a.casa);
  }

  /** A quién o a qué se puede aplicar una herramienta. */
  objetivosPara(hid) {
    const tipo = CATALOGO[hid].tipo;
    const ids =
      tipo === 'persona' ? this.personasFichables()
      : tipo === 'lugar' ? this.lugaresConocidos().filter((id) => id !== this.caso.despacho)
      : this.estado.inventario;
    return ids.map((id) => ({ id, nombre: this.nombreDe(id) }));
  }

  // ------------------------------------------------------------ el paso del tiempo

  /** Avanza el reloj: dispara los sucesos del caso, cierra encargos y entrega los informes que tocan. */
  avanzar(minutos) {
    if (!minutos || minutos <= 0) return;
    const desde = this.ahora;
    const hasta = desde + minutos;
    const e = this.estado;

    const sucesos = (this.caso.eventos || [])
      .map((ev) => ({ ...ev, t: aMinutos(ev.cuando) }))
      .filter((ev) => ev.t > desde && ev.t <= hasta && !e.eventosHechos.includes(ev.id))
      .sort((a, b) => a.t - b.t);
    for (const ev of sucesos) {
      e.eventosHechos.push(ev.id);
      if (!this.cumple(ev.requiere)) continue;
      this.otorgar(ev.otorga);
      for (const v of ev.visible_para || []) {
        const op = e.operaciones.find((o) => o.herramienta === v.herramienta && o.objetivo === v.objetivo && o.inicio <= ev.t && o.fin >= ev.t);
        if (!op) continue;
        op.capturas = (op.capturas || 0) + 1;
        e.entregas.push({ minuto: ev.t + (CATALOGO[v.herramienta].retraso ?? 2) * 60, informe: { ...v.informe, herramienta: v.herramienta } });
      }
    }

    for (const op of e.operaciones) {
      if (op.cerrada) continue;
      const h = CATALOGO[op.herramienta];
      if (h.demora && op.entrega <= hasta) {
        op.cerrada = true;
        e.entregas.push({ minuto: op.entrega, informe: this.resultadoPuntual(op) });
      } else if (!h.demora && op.fin <= hasta) {
        op.cerrada = true;
        if (!op.capturas) e.entregas.push({ minuto: op.fin, informe: this.informeRutina(op) });
      }
    }

    e.minuto = hasta;
    const listos = e.entregas.filter((x) => x.minuto <= hasta).sort((a, b) => a.minuto - b.minuto);
    e.entregas = e.entregas.filter((x) => x.minuto > hasta);
    for (const x of listos) this.recibirInforme(x.informe, x.minuto);

    const limite = this.caso.reloj?.limite;
    if (limite && hasta >= aMinutos(limite) && !e.final) {
      e.minuto = aMinutos(limite);
      this.agotarTiempo();
    }
  }

  resultadoPuntual(op) {
    const r = (this.caso.resultados || []).find((x) => x.herramienta === op.herramienta && x.objetivo === op.objetivo && this.cumple(x.requiere));
    if (r) return { ...r.informe, herramienta: op.herramienta };
    const h = CATALOGO[op.herramienta];
    return { titulo: `${h.nombre}: ${this.nombreDe(op.objetivo)}`, texto: h.sin_novedad(this.nombreDe(op.objetivo)), herramienta: op.herramienta };
  }

  informeRutina(op) {
    const h = CATALOGO[op.herramienta];
    const texto = this.caso.rutinas?.[`${op.herramienta}:${op.objetivo}`] ?? h.sin_novedad(this.nombreDe(op.objetivo));
    return { titulo: `${h.nombre}: ${this.nombreDe(op.objetivo)}`, texto, herramienta: op.herramienta };
  }

  recibirInforme(inf, minuto, leyendo = false) {
    // Los informes llegan al despacho. Si no estás allí, se quedan esperando sobre la mesa.
    if (!leyendo && !this.enDespacho()) {
      (this.estado.recados ??= []).push({ informe: inf, minuto });
      this.ui.efecto('telefono');
      this.ui.aviso('Hay un recado nuevo esperándote en tu despacho', 5000);
      return;
    }
    const reg = { id: `inf${this.estado.informes.length + 1}`, minuto, titulo: inf.titulo, texto: inf.texto, imagen: inf.imagen, persona: inf.persona, herramienta: inf.herramienta };
    this.estado.informes.push(reg);
    this.ui.efecto('telefono');
    this.decir(`INFORME · ${fecha(minuto)} · ${inf.titulo}\n${inf.texto}`, 'informe');
    if (inf.persona) this.ui.mostrarFotoPersona(inf.persona);
    else if (inf.imagen) this.ui.mostrarObjeto(inf.imagen, inf.titulo);
    this.ui.aviso(`Nuevo informe: ${inf.titulo}`, 5000);
    for (const id of [].concat(inf.identifica || [])) this.identificar(id);
    this.otorgar(inf.otorga);
    for (const id of [].concat(inf.pista || [])) this.descubrirPista(id);
  }

  identificar(personaId) {
    if (this.estado.identificados.includes(personaId) || !this.caso.personas[personaId]) return;
    this.estado.identificados.push(personaId);
    this.marcar(`identificado:${personaId}`);
    this.ui.pizarra.agregar(`persona:${personaId}`);
    this.decir(`Nueva persona en tu expediente: ${this.caso.personas[personaId].nombre}.`, 'pista');
  }

  agotarTiempo() {
    const r = this.caso.reloj;
    for (const p of [].concat(r.texto_limite || 'Se acabó el tiempo.')) this.decir(p, 'narracion');
    this.estado.final = { tipo: 'tarde', culpable: null, pago: 0, dineroRestante: this.estado.dinero, pistasEncontradas: this.estado.pistas.length, pistasTotales: Object.keys(this.caso.pistas).length, deducciones: this.estado.deducciones.length, deduccionesTotales: (this.caso.deducciones || []).length, turnos: this.estado.turnos };
    this.guardar();
    this.ui.mostrarFinal(this.estado.final);
  }

  esperar(minutos, hastaTexto) {
    const antes = new Set(this.personasPresentes());
    let espera = minutos || 60;
    if (hastaTexto === 'noticias') {
      const e = this.estado;
      const proximos = [
        ...e.entregas.map((x) => x.minuto),
        ...e.operaciones.filter((o) => !o.cerrada).map((o) => (o.entrega ?? o.fin)),
      ].filter((t) => t > this.ahora);
      if (!proximos.length) return this.decir('No esperas noticias de nadie. Encarga algo desde tu despacho o sigue investigando.', 'sistema');
      // Avanza a saltos y se detiene en cuanto llega el primer informe o recado.
      this.decir('Pones los pies sobre la mesa, miras el teléfono y esperas a que alguien tenga algo que contarte.', 'narracion');
      const tope = Math.min(Math.min(...proximos) + 1, this.ahora + 18 * 60);
      const antesInf = e.informes.length + (e.recados?.length ?? 0);
      while (this.ahora < tope && !e.final && e.informes.length + (e.recados?.length ?? 0) === antesInf) this.avanzar(Math.min(20, tope - this.ahora));
      if (e.final) return;
      if (e.informes.length + (e.recados?.length ?? 0) === antesInf) this.decir('Nadie llama. Solo la lluvia y el tictac del reloj.', 'detalle');
      return this.decir(`${fecha(this.ahora)}.`, 'detalle');
    } else if (hastaTexto === 'manana') {
      const manana = (Math.floor(this.ahora / 1440) + (this.ahora % 1440 >= 9 * 60 ? 1 : 0)) * 1440 + 9 * 60;
      espera = manana - this.ahora;
    } else if (/^\d{1,2}:\d{2}$/.test(hastaTexto || '')) {
      const [h, m] = hastaTexto.split(':').map(Number);
      let objetivo = Math.floor(this.ahora / 1440) * 1440 + h * 60 + m;
      if (objetivo <= this.ahora) objetivo += 1440;
      espera = objetivo - this.ahora;
    } else if (hastaTexto === 'dormir') {
      espera = minutos || 6 * 60;
    }
    espera = Math.max(5, Math.min(espera, 24 * 60));
    this.estado.interlocutor = null;
    const durmiendo = hastaTexto === 'manana' || hastaTexto === 'dormir';
    this.decir(
      durmiendo
        ? this.enDespacho()
          ? 'Te tumbas en el sofá del despacho con la gabardina por manta y duermes con el ruido de la lluvia en la ventana.'
          : 'Te acomodas donde puedes, te bajas el sombrero sobre los ojos y das una cabezada.'
        : hastaTexto === 'noticias'
          ? 'Pones los pies sobre la mesa, miras el teléfono y esperas a que alguien tenga algo que contarte.'
          : `Enciendes un cigarrillo y dejas pasar el tiempo${espera >= 120 ? ' mientras la ciudad sigue a lo suyo' : ''}.`,
      'narracion',
    );
    this.avanzar(espera);
    if (this.estado.final) return;
    this.decir(`${fecha(this.ahora)}.`, 'detalle');
    const despues = new Set(this.personasPresentes());
    const nombre = (id) => (this.estado.conocidos.includes(id) ? this.caso.personas[id].nombre : this.caso.personas[id].aspecto_corto);
    for (const id of antes) if (!despues.has(id)) this.decir(`${nombre(id)} ya no está.`, 'detalle');
    for (const id of despues) if (!antes.has(id)) this.decir(`Ahora está aquí ${nombre(id)}.`, 'detalle');
  }

  herramienta(hid, objetivo) {
    const h = CATALOGO[hid];
    if (!h || !this.herramientasDisponibles().includes(hid)) return this.decir('Eso no está a tu alcance en este caso.', 'sistema');
    if (!this.enDespacho()) return this.decir('Eso tendrás que organizarlo desde tu despacho: allí tienes el teléfono y la agenda de contactos. Escribe «volver al despacho».', 'sistema');
    const pregunta = { persona: '¿A quién', lugar: '¿Dónde', objeto: '¿Qué' }[h.tipo];
    if (!objetivo) return this.decir(`${pregunta} quieres aplicarlo? Por ejemplo: «${h.ejemplo}».`, 'sistema');
    const nombre = this.caso.lugares[objetivo]?.en_frase ?? this.nombreDe(objetivo);
    if (h.tipo === 'persona' && !this.personasFichables().includes(objetivo)) return this.decir('No sabes lo suficiente de esa persona como para encargar eso.', 'sistema');
    if (h.tipo === 'lugar' && !this.tiene(`visto:${objetivo}`)) return this.decir('No conoces ese sitio lo bastante como para mandar allí a nadie.', 'sistema');
    if (h.tipo === 'objeto' && !this.estado.inventario.includes(objetivo)) return this.decir('Para eso tendrías que llevarlo encima.', 'sistema');
    const activa = this.estado.operaciones.find((o) => o.herramienta === hid && o.objetivo === objetivo && !o.cerrada);
    if (activa) return this.decir(`Ya tienes eso en marcha${h.demora ? `; el resultado llegará hacia el ${fecha(activa.entrega)}` : ` hasta el ${fecha(activa.fin)}`}.`, 'sistema');
    const coste = this.costeDe(hid);
    if (this.estado.dinero < coste) return this.decir(`Cuesta ${coste} dólares y solo te quedan ${this.estado.dinero}. Tendrás que elegir mejor.`, 'sistema');
    this.estado.dinero -= coste;
    const inicio = this.ahora + Math.round((h.instalacion || 0) * 60);
    const op = {
      id: `op${this.estado.operaciones.length + 1}`,
      herramienta: hid,
      objetivo,
      inicio,
      fin: inicio + (h.duracion || 0) * 60,
      entrega: h.demora ? this.ahora + h.demora * 60 : null,
    };
    this.estado.operaciones.push(op);
    this.ui.efecto('caja');
    this.decir(h.encargo(nombre), 'narracion');
    this.decir(`(${h.nombre}: −${coste} $. ${h.demora ? `Resultado hacia el ${fecha(op.entrega)}` : `Funcionando del ${fecha(op.inicio)} al ${fecha(op.fin)}`}. Te quedan ${this.estado.dinero} $.)`, 'sistema');
  }

  maletin() {
    if (!this.enDespacho()) return this.decir('El maletín y la agenda de contactos están en tu despacho. Escribe «volver al despacho».', 'sistema');
    const lineas = this.herramientasDisponibles().map((id) => {
      const h = CATALOGO[id];
      return `  · ${h.nombre} (${this.costeDe(id)} $): ${h.descripcion} Ej.: «${h.ejemplo}»`;
    });
    this.decir([`Abres el maletín. Tienes ${this.estado.dinero} $ para gastos.`, ...lineas].join('\n'), 'sistema');
  }

  async ejecutar(a) {
    switch (a.accion) {
      case 'ir': return this.ir(a.objetivo);
      case 'mirar': return this.describirLugar(true);
      case 'examinar': return this.examinar(a.objetivo);
      case 'coger': return this.coger(a.objetivo);
      case 'usar': return this.usar(a.objetivo, a.objetivo2);
      case 'mostrar': return this.mostrar(a.objetivo, a.objetivo2);
      case 'hablar': return this.hablar(a.objetivo, a.pregunta);
      case 'inventario': return this.inventario();
      case 'esperar': return this.esperar(a.minutos, a.hasta);
      case 'herramienta': return this.herramienta(a.objetivo2, a.objetivo);
      case 'maletin': return this.maletin();
      case 'ayuda': return this.ayuda();
      case 'otro': return this.decir(a.narracion || 'No pasa nada interesante.', 'narracion');
      default:
        return this.decir(azar([
          'No te sigo, detective. Prueba con algo como "examinar la caja fuerte" o "hablar con Lou".',
          'La lluvia ahoga tus palabras. Dilo de otra forma, o escribe "ayuda".',
        ]), 'sistema');
    }
  }

  // ------------------------------------------------------------ acciones

  describirLugar(completo) {
    const l = this.lugar;
    this.ui.mostrarLugar(this.estado.lugar, l);
    this.decir(l.nombre, 'lugar');
    this.decir(l.descripcion, 'narracion');
    const objs = this.objetosVisibles().map((id) => this.caso.objetos[id].nombre);
    const pers = this.personasPresentes().map((id) => {
      const p = this.caso.personas[id];
      return this.estado.conocidos.includes(id) ? p.nombre : p.aspecto_corto || p.nombre;
    });
    const sal = this.salidas().map((id) => this.caso.lugares[id].nombre);
    if (completo !== false) {
      if (objs.length) this.decir(`Con más calma, repasas el lugar: ${objs.join(', ')}.`, 'detalle');
      if (pers.length) this.decir(`Aquí está: ${pers.join(', ')}.`, 'detalle');
      if (sal.length) this.decir(`Salidas: ${sal.join(', ')}.`, 'detalle');
    }
  }

  ir(id) {
    if (!id) return this.decir('¿Adónde quieres ir?', 'sistema');
    if (id === this.estado.lugar) return this.decir('Ya estás aquí.', 'sistema');
    const destino = this.caso.lugares[id];
    if (!destino || !this.salidas().includes(id)) return this.decir('No puedes ir allí desde aquí.', 'sistema');
    if (!this.cumple(destino.requiere)) return this.decir(destino.bloqueado || 'Algo te impide pasar.', 'narracion');
    const viaje = this.lugar.viajes?.[id] ?? (destino.barrio !== this.lugar.barrio ? this.caso.viaje_minutos ?? 20 : 0);
    if (viaje) {
      this.decir(`Paras un taxi y cruzas la ciudad bajo la lluvia. ${viaje} minutos y una propina que no merece el conductor.`, 'detalle');
      this.avanzar(viaje);
      if (this.estado.final) return;
    }
    this.estado.lugar = id;
    this.estado.interlocutor = null;
    this.ui.efecto('pasos');
    const primeraVez = !this.tiene(`visto:${id}`);
    this.marcar(`visto:${id}`);
    this.describirLugar(false);
    if (primeraVez && destino.al_entrar) this.aplicarEfecto(destino.al_entrar);
    if (this.enDespacho()) this.leerRecados();
  }

  /** Al llegar al despacho, lees los recados e informes que han ido llegando. */
  leerRecados() {
    const r = this.estado.recados || [];
    if (!r.length) return;
    this.estado.recados = [];
    this.decir(r.length === 1 ? 'Sobre la mesa te espera un recado.' : `Sobre la mesa te esperan ${r.length} recados.`, 'detalle');
    for (const x of r) this.recibirInforme(x.informe, x.minuto, true);
  }

  examinar(id) {
    if (!id) return this.describirLugar(true);
    const c = this.caso;
    if (c.personas[id]) {
      if (!this.personasPresentes().includes(id)) return this.decir('No está aquí.', 'sistema');
      this.ui.quitarPlano('objeto');
      this.ui.mostrarPersona(id, this.emocionDe(id));
      return this.decir(c.personas[id].descripcion, 'narracion');
    }
    if (c.pistas[id] && this.estado.pistas.includes(id)) {
      this.ui.mostrarObjeto(c.pistas[id].imagen, c.pistas[id].titulo);
      return this.decir(`${c.pistas[id].titulo}: ${c.pistas[id].texto}`, 'pista-texto');
    }
    if (c.lugares[id]) {
      if (id === this.estado.lugar) return this.describirLugar(true);
      return this.decir(`Para ver bien ${c.lugares[id].nombre} tendrás que ir allí.`, 'sistema');
    }
    const o = c.objetos[id];
    if (!o || !(this.objetosVisibles().includes(id) || this.estado.inventario.includes(id))) {
      return this.decir('No ves eso por aquí.', 'sistema');
    }
    const yaVisto = this.tiene(`examinado:${id}`);
    const imagen = this.imagenDe(id);
    if (imagen) {
      this.ui.quitarPlano('persona');
      this.ui.mostrarObjeto(imagen, o.nombre);
    }
    this.decir(yaVisto && o.descripcion_tras ? o.descripcion_tras : o.descripcion, 'narracion');
    this.marcar(`examinado:${id}`);
    if (!yaVisto && o.al_examinar) this.aplicarEfecto(o.al_examinar);
  }

  coger(id) {
    if (!id) return this.decir('¿Qué quieres coger?', 'sistema');
    const o = this.caso.objetos[id];
    if (this.estado.inventario.includes(id)) return this.decir('Ya lo llevas encima.', 'sistema');
    if (!o || !this.objetosVisibles().includes(id)) return this.decir('No ves eso por aquí.', 'sistema');
    if (!o.cogible) return this.decir(o.no_coger || 'No puedes llevarte eso.', 'narracion');
    this.estado.inventario.push(id);
    this.estado.cogidos.push(id);
    this.decir(o.al_coger || `Te guardas ${o.nombre} en el bolsillo de la gabardina.`, 'narracion');
    if (o.efecto_coger) this.aplicarEfecto(o.efecto_coger);
  }

  usar(id, objetivo) {
    if (!id) return this.decir('¿Qué quieres usar?', 'sistema');
    const accesible = this.estado.inventario.includes(id) || this.objetosVisibles().includes(id);
    if (!accesible) return this.decir('No tienes eso a mano.', 'sistema');
    const regla = (this.caso.usos || []).find(
      (u) => u.objeto === id && (u.objetivo ?? null) === (objetivo ?? null) && this.cumple(u.requiere) && !(u.una_vez && this.tiene(`uso:${u.id}`)),
    ) ?? (this.caso.usos || []).find((u) => u.objeto === id && u.objetivo == null && this.cumple(u.requiere) && !(u.una_vez && this.tiene(`uso:${u.id}`)));
    if (!regla) return this.decir(azar(['No parece que sirva de nada.', 'Lo intentas. No pasa nada, salvo que te sientes un poco ridículo.']), 'narracion');
    if (regla.id) this.marcar(`uso:${regla.id}`);
    this.aplicarEfecto(regla);
  }

  async mostrar(que, personaId) {
    const c = this.caso;
    if (!que) return this.decir('¿Qué quieres enseñar?', 'sistema');
    if (!personaId) return this.decir('¿A quién se lo enseñas?', 'sistema');
    if (!this.personasPresentes().includes(personaId)) return this.decir(`${this.nombreDe(personaId)} no está aquí.`, 'sistema');
    const tengo = this.estado.inventario.includes(que) || this.estado.pistas.includes(que) || this.objetosVisibles().includes(que);
    if (!tengo) return this.decir('No tienes eso para enseñarlo.', 'sistema');
    this.estado.interlocutor = personaId;
    this.conocer(personaId);
    this.marcar(`mostrado:${que}:${personaId}`);
    const p = c.personas[personaId];
    const img = this.imagenDe(que);
    if (img) this.ui.mostrarObjeto(img, this.nombreDe(que));
    this.ui.mostrarPersona(personaId, this.emocionDe(personaId));
    const regla = (c.mostrar || []).find((m) => m.que === que && m.persona === personaId && this.cumple(m.requiere));
    if (regla) {
      this.ponerEmocion(personaId, regla.emocion);
      this.decir(regla.texto, 'dialogo', { quien: p.nombre });
      for (const h of regla.revela || []) this.revelarHecho(personaId, h);
      this.aplicarEfecto({ ...regla, texto: null });
      return;
    }
    const descripcion = c.objetos[que]?.descripcion ?? c.pistas[que]?.texto ?? '';
    const pregunta = `*El detective te enseña: ${this.nombreDe(que)}. (${descripcion})* ¿Qué me dices de esto?`;
    if (this.ia.activa) {
      const ok = await this.conversarIA(personaId, pregunta, `[Le enseñas ${this.nombreDe(que)}]`);
      if (ok) return;
    }
    this.responderClasico(personaId, this.nombreDe(que) + ' ' + descripcion, que);
  }

  async hablar(personaId, pregunta) {
    const presentes = this.personasPresentes();
    if (!personaId) {
      if (presentes.length === 1) personaId = presentes[0];
      else return this.decir(presentes.length ? '¿Con quién quieres hablar?' : 'No hay nadie con quien hablar. Solo tú y la lluvia.', 'sistema');
    }
    if (!presentes.includes(personaId)) return this.decir(`${this.nombreDe(personaId)} no está aquí.`, 'sistema');
    const p = this.caso.personas[personaId];
    this.ui.quitarPlano('objeto');
    this.ui.mostrarPersona(personaId, this.emocionDe(personaId));
    this.estado.interlocutor = personaId;
    const primera = !this.estado.conocidos.includes(personaId);
    if (primera) {
      this.conocer(personaId);
      this.decir(p.presentacion, 'narracion');
      this.decir(p.declaracion, 'dialogo', { quien: p.nombre });
      if (!pregunta) return;
    }
    if (!pregunta) {
      const temas = p.temas?.length ? ` Podrías preguntarle por ${p.temas.join(', ')}.` : '';
      return this.decir(`${p.nombre} te mira, esperando la pregunta.${temas}`, 'sistema');
    }
    if (this.ia.activa) {
      const ok = await this.conversarIA(personaId, pregunta, pregunta);
      if (ok) return;
    }
    this.responderClasico(personaId, pregunta);
  }

  /**
   * Conversación sin IA. Por orden: hecho que puede contar, esquiva de un secreto aún bloqueado,
   * reacción a acusaciones o amenazas, tema de charla, saludo/halago/despedida, algo ya contado y, si nada encaja, evasiva.
   * Las respuestas rotan para no repetirse.
   */
  responderClasico(personaId, pregunta, que = null) {
    const p = this.caso.personas[personaId];
    const t = ' ' + normalizar(pregunta) + ' ';
    this.estado.usadas ??= {};
    this.estado.fallos ??= {};
    const rotar = (clave, lista) => {
      const i = this.estado.usadas[clave] ?? 0;
      this.estado.usadas[clave] = i + 1;
      return lista[i % lista.length];
    };
    const responder = (texto, emocion) => {
      this.estado.fallos[personaId] = 0;
      this.ponerEmocion(personaId, emocion);
      this.decir(texto, 'dialogo', { quien: p.nombre });
    };

    const hecho = buscarHecho(pregunta, this.hechosDisponibles(personaId));
    if (hecho) {
      responder(hecho.texto, hecho.emocion);
      return this.revelarHecho(personaId, hecho.id);
    }

    const bloqueados = (p.hechos || []).filter((h) => h.esquiva && !this.estado.hechos.includes(h.id) && !this.cumple(h.requiere));
    const esquiva = buscarHecho(pregunta, bloqueados);
    if (esquiva) return responder(esquiva.esquiva, esquiva.emocion_esquiva || 'incomodo');

    const reacciones = { ...REACCIONES_BASE, ...(p.reacciones || {}) };
    const tipo = !que && tipoDeFrase(t);
    const reaccionar = (k) => responder(rotar(`${personaId}:r:${k}`, reacciones[k]), p.emociones_reaccion?.[k]);
    if (tipo === 'acusacion' || tipo === 'amenaza') return reaccionar(tipo);

    const temas = (p.temas_conv || []).filter((x) => this.cumple(x.requiere));
    const tema = (que && temas.find((x) => (x.sobre || []).includes(que))) || (!que && this.buscarTema(t, temas));
    if (tema) return responder(rotar(`${personaId}:t:${tema.id}`, tema.respuestas), tema.emocion);

    if (tipo) return reaccionar(tipo);

    const yaDicho = buscarHecho(pregunta, this.hechosRevelados(personaId));
    if (yaDicho) return responder(`Ya se lo he dicho. ${yaDicho.texto}`, yaDicho.emocion);

    const evasivas = p.evasivas?.length ? p.evasivas : ['No sé nada de eso.'];
    this.ponerEmocion(personaId, p.animo);
    this.decir(que ? `*${p.nombre} lo mira un momento y se encoge de hombros.*` : rotar(`${personaId}:evasiva`, evasivas), 'dialogo', { quien: p.nombre });
    const fallos = (this.estado.fallos[personaId] = (this.estado.fallos[personaId] ?? 0) + 1);
    if (fallos >= 2 && p.temas?.length) {
      this.estado.fallos[personaId] = 0;
      this.decir(`(Por ahí no vas a sacar nada. Quizá ${p.nombre} se suelte si le preguntas por ${p.temas.join(', ')}.)`, 'sistema');
    }
  }

  buscarTema(t, temas) {
    let mejor = null;
    let puntos = 0;
    for (const tema of temas) {
      let n = (tema.palabras || []).filter((k) => t.includes(' ' + normalizar(k) + ' ') || t.includes(normalizar(k))).length;
      for (const id of tema.sobre || []) {
        const e = this.caso.personas[id] ?? this.caso.objetos[id] ?? this.caso.pistas[id] ?? this.caso.lugares[id];
        if (!e) continue;
        const nombres = [e.nombre ?? e.titulo, ...(e.alias || [])].map((x) => normalizar(x).replace(/^(el|la|los|las|un|una) /, ''));
        if (nombres.some((x) => x && t.includes(x))) n += 2;
      }
      if (n > puntos) {
        mejor = tema;
        puntos = n;
      }
    }
    return mejor;
  }

  async conversarIA(personaId, pregunta, resumenPregunta) {
    const p = this.caso.personas[personaId];
    const historial = this.estado.dialogos[personaId] || [];
    const mostrado = this.estado.flags.filter((f) => f.startsWith('mostrado:') && f.endsWith(`:${personaId}`)).map((f) => this.nombreDe(f.split(':')[1]));
    const r = await this.ia.dialogo({
      ambiente: this.caso.ambiente,
      momento: fecha(this.ahora),
      persona: {
        nombre: p.nombre,
        rol: p.rol,
        personalidad: p.personalidad,
        actitud: p.actitud,
        trasfondo: [p.trasfondo, ...(p.temas_conv || []).filter((x) => this.cumple(x.requiere)).map((x) => x.respuestas[0].replace(/\*[^*]*\*/g, '').trim())].filter(Boolean).join(' | '),
        declaracion: p.declaracion,
      },
      revelados: this.hechosRevelados(personaId).map((h) => ({ id: h.id, texto: h.texto })),
      disponibles: this.hechosDisponibles(personaId).map((h) => ({ id: h.id, texto: h.texto })),
      mostrado,
      historial: historial.slice(-8),
      pregunta,
    });
    if (!r) return false;
    this.ponerEmocion(personaId, r.emocion);
    this.decir(r.respuesta, 'dialogo', { quien: p.nombre });
    historial.push({ p: resumenPregunta, r: r.respuesta });
    this.estado.dialogos[personaId] = historial.slice(-12);
    for (const id of r.revelados) this.revelarHecho(personaId, id);
    return true;
  }

  inventario() {
    if (!this.estado.inventario.length) return this.decir('Llevas los bolsillos vacíos, salvo un paquete de tabaco arrugado.', 'sistema');
    this.decir(`Llevas encima: ${this.estado.inventario.map((id) => this.caso.objetos[id].nombre).join(', ')}.`, 'sistema');
  }

  ayuda() {
    this.decir(
      [
        'Escribe con tus palabras lo que quieres hacer. Algunos ejemplos:',
        '  · ir a la oficina  ·  mirar  ·  examinar el escritorio  ·  coger la carta',
        '  · hablar con Vera  ·  preguntar a Lou dónde estaba a medianoche',
        '  · enseñar la nota a Lou  ·  usar la llave en la puerta  ·  inventario',
        '  · volver al despacho  ·  ir al club  ·  esperar dos horas  ·  esperar hasta las 11:00  ·  dormir  ·  esperar noticias',
        '  · (en el despacho) maletín  ·  vigilar a Lou  ·  poner un micrófono en el camerino  ·  analizar la nota',
        'El reloj corre: hablar, moverte o examinar gasta minutos, cruzar la ciudad en taxi gasta más, y la gente no está en todas partes a todas horas. Cuanto antes cierres el caso, más cobras.',
        'Vigilancias, cámaras, micrófonos, fichas y laboratorio se encargan desde TU DESPACHO, cuestan dinero y tardan en dar resultados. Los informes llegan al despacho mientras haces otras cosas; allí también están la pizarra y el maletín.',
        'La LIBRETA guarda pistas, declaraciones y tus notas. En la PIZARRA puedes mover las fotos y unirlas con hilo rojo: si unes dos cosas que de verdad están relacionadas, harás una deducción.',
        'Cuando lo tengas claro, pulsa CERRAR EL CASO. Solo tienes una oportunidad.',
      ].join('\n'),
      'sistema',
    );
  }

  // ------------------------------------------------------------ descubrimientos

  aplicarEfecto(e) {
    if (e.texto) this.decir(e.texto, e.quien ? 'dialogo' : 'narracion', e.quien ? { quien: e.quien } : {});
    this.otorgar(e.otorga);
    for (const id of e.da_objeto ? [].concat(e.da_objeto) : []) {
      if (!this.estado.inventario.includes(id)) {
        this.estado.inventario.push(id);
        this.decir(`(Te guardas ${this.caso.objetos[id].nombre}.)`, 'sistema');
      }
    }
    for (const id of e.pista ? [].concat(e.pista) : []) this.descubrirPista(id);
  }

  descubrirPista(id) {
    const p = this.caso.pistas[id];
    if (!p || this.estado.pistas.includes(id)) return;
    this.estado.pistas.push(id);
    this.marcar(`pista:${id}`);
    this.otorgar(p.otorga);
    this.decir(`Nueva pista: ${p.titulo}`, 'pista');
    this.ui.pizarra.agregar(`pista:${id}`);
    this.ui.aviso(`Pista anotada: ${p.titulo}`);
    this.ui.efecto('pista');
  }

  revelarHecho(personaId, hechoId) {
    const h = (this.caso.personas[personaId].hechos || []).find((x) => x.id === hechoId);
    if (!h || this.estado.hechos.includes(hechoId)) return;
    this.estado.hechos.push(hechoId);
    this.marcar(`hecho:${hechoId}`);
    this.otorgar(h.otorga);
    this.ui.aviso(`Declaración anotada (${this.caso.personas[personaId].nombre})`);
    if (h.pista) this.descubrirPista(h.pista);
  }

  conocer(personaId) {
    if (this.estado.conocidos.includes(personaId)) return;
    this.estado.conocidos.push(personaId);
    this.marcar(`conocido:${personaId}`);
    this.ui.pizarra.agregar(`persona:${personaId}`);
  }

  /** Lo llama la pizarra al unir dos cartas con hilo. */
  comprobarDeduccion(a, b) {
    const d = (this.caso.deducciones || []).find(
      (x) => ((x.a === a && x.b === b) || (x.a === b && x.b === a)) && this.cumple(x.requiere),
    );
    if (!d || this.estado.deducciones.includes(d.id)) return null;
    this.estado.deducciones.push(d.id);
    this.marcar(`deduccion:${d.id}`);
    this.otorgar(d.otorga);
    this.decir(`Deducción: ${d.titulo}. ${d.texto}`, 'deduccion');
    this.ui.efecto('deduccion');
    if (d.pista) this.descubrirPista(d.pista);
    this.guardar();
    this.ui.refrescar();
    return d;
  }

  // ------------------------------------------------------------ acusación

  acusar({ culpable, complice = null, movil, metodo, pruebas }) {
    const ac = this.caso.acusacion;
    const claves = new Set(ac.pruebas_clave);
    const buenas = pruebas.filter((p) => claves.has(p)).length;
    const res = {
      culpable,
      complice,
      aciertaCulpable: culpable === ac.culpable,
      aciertaComplice: (complice || null) === (ac.complice || null),
      aciertaMovil: movil === ac.movil.correcta,
      aciertaMetodo: metodo === ac.metodo.correcta,
      pruebasBuenas: buenas,
      pruebasMinimas: ac.minimo_pruebas,
    };
    if (!res.aciertaCulpable) res.tipo = 'equivocado';
    else if (!(res.aciertaMovil && res.aciertaMetodo && buenas >= ac.minimo_pruebas)) res.tipo = 'sin_pruebas';
    else if (!res.aciertaComplice) res.tipo = 'parcial';
    else res.tipo = 'perfecto';
    const pago = this.pagoActual() ?? 0;
    res.pago = res.tipo === 'perfecto' ? pago : res.tipo === 'parcial' ? Math.round((pago * 0.5) / 10) * 10 : 0;
    res.dineroRestante = this.estado.dinero;
    res.minuto = this.ahora;
    res.pistasEncontradas = this.estado.pistas.length;
    res.pistasTotales = Object.keys(this.caso.pistas).length;
    res.deducciones = this.estado.deducciones.length;
    res.deduccionesTotales = (this.caso.deducciones || []).length;
    res.turnos = this.estado.turnos;
    this.estado.final = res;
    this.guardar();
    return res;
  }
}

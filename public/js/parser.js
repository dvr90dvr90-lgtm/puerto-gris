// Intérprete clásico (sin IA). Se usa cuando no hay clave de API o la IA falla.
import { normalizar } from './util.js';
import { CATALOGO } from './herramientas.js';

const VERBOS = {
  ir: ['ir', 've', 'vete', 'voy', 'vamos', 'entrar', 'entra', 'entro', 'salir', 'sal', 'salgo', 'caminar', 'camina', 'camino', 'dirigirme', 'volver', 'vuelve', 'vuelvo', 'regresar', 'regresa', 'regreso', 'subir', 'sube', 'bajar', 'baja'],
  examinar: ['examinar', 'examina', 'examino', 'x', 'mirar', 'mira', 'miro', 'observar', 'observa', 'observo', 'revisar', 'revisa', 'reviso', 'inspeccionar', 'inspecciona', 'inspecciono', 'leer', 'lee', 'leo', 'registrar', 'registra', 'registro', 'buscar', 'busca', 'busco', 'investigar', 'investiga', 'investigo', 'ver'],
  coger: ['coger', 'coge', 'cojo', 'tomar', 'toma', 'tomo', 'agarrar', 'agarra', 'agarro', 'recoger', 'recoge', 'recojo', 'guardar', 'guarda', 'guardo', 'llevar', 'llevo', 'pillar', 'pilla', 'pillo'],
  usar: ['usar', 'usa', 'uso', 'utilizar', 'utiliza', 'utilizo', 'abrir', 'abre', 'abro', 'probar', 'pruebo', 'encender', 'enciende', 'enciendo'],
  mostrar: ['mostrar', 'muestra', 'muestro', 'mostrarle', 'muestrale', 'ensenar', 'ensena', 'enseno', 'ensenarle', 'ensenale'],
  hablar: ['hablar', 'habla', 'hablo', 'preguntar', 'pregunta', 'pregunto', 'preguntale', 'preguntarle', 'interrogar', 'interroga', 'interrogo', 'decir', 'di', 'digo', 'dile', 'decirle', 'saludar', 'saluda', 'saludo', 'presionar', 'presiona', 'presiono'],
  inventario: ['inventario', 'inv', 'i', 'bolsillos'],
  ayuda: ['ayuda', 'help', 'comandos', 'instrucciones'],
  mirar: ['m', 'l', 'alrededor', 'describir', 'describe'],
};

const VERBO_DE = new Map();
for (const [accion, lista] of Object.entries(VERBOS)) for (const v of lista) if (!VERBO_DE.has(v)) VERBO_DE.set(v, accion);

/**
 * contexto: { salidas, objetos, inventario, personas, pistas } cada uno lista de {id, nombre, alias?}
 * Devuelve una acción { accion, objetivo, objetivo2, pregunta }.
 */
const INTERROGATIVAS = new Set(['que', 'quien', 'quienes', 'donde', 'cuando', 'como', 'por', 'porque', 'cual', 'cuanto', 'cuanta', 'sabes', 'sabe', 'has', 'ha', 'estuviste', 'estuvo', 'viste', 'vio', 'conoces', 'conoce', 'tienes', 'tiene', 'eres', 'es', 'puedes', 'oiste', 'oyo', 'y']);

export function interpretarClasico(texto, contexto) {
  const r = interpretarBase(texto, contexto);
  // Una pregunta que no se entiende como acción se le hace a quien tengas delante.
  const sinObjetivo = r.accion === 'desconocido' || (['ir', 'examinar', 'coger', 'usar'].includes(r.accion) && !r.objetivo);
  const interlocutor = contexto.conversando_con ?? (contexto.personas.length === 1 ? contexto.personas[0] : null);
  const pregunta = /[?¿]/.test(texto) || INTERROGATIVAS.has(normalizar(texto).split(' ')[0]);
  if (sinObjetivo && pregunta && interlocutor) return { accion: 'hablar', objetivo: interlocutor.id, pregunta: texto };
  return r;
}

/** Primera entidad de la lista mencionada en el texto normalizado. */
function mencion(t, lista = []) {
  let mejor = null;
  for (const e of lista) {
    for (const n of [e.nombre, ...(e.alias || [])]) {
      const k = normalizar(n).replace(/^(el|la|los|las|un|una) /, '');
      if (!k) continue;
      const pos = (' ' + t + ' ').indexOf(' ' + k + ' ');
      if (pos >= 0 && (!mejor || pos < mejor.pos)) mejor = { ...e, pos };
    }
  }
  return mejor;
}

const VERBOS_ESPERAR = ['esperar', 'espera', 'espero', 'aguardar', 'aguardo', 'dormir', 'duermo', 'duerme', 'descansar', 'descanso', 'descansa'];
const NUMEROS = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, diez: 10, doce: 12, media: 0.5 };

function interpretarEspera(t) {
  if (/\b(noticias|novedades|informe|informes|recado|recados|resultados?|llamada|llame|llamen)\b/.test(t)) return { accion: 'esperar', hasta: 'noticias' };
  if (/\bmanana\b/.test(t)) return { accion: 'esperar', hasta: 'manana' };
  const h = /hasta las? (\d{1,2})(?::(\d{2}))?/.exec(t);
  if (h) return { accion: 'esperar', hasta: `${h[1].padStart(2, '0')}:${h[2] ?? '00'}` };
  const dormir = /\b(dormir|duermo|duerme|descansar|descanso|descansa|cabezada|siesta)\b/.test(t);
  const d = /(\d+|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|diez|doce|media)\s*(hora|horas|minuto|minutos)/.exec(t);
  const minutos = d ? Math.round((NUMEROS[d[1]] ?? Number(d[1])) * (d[2].startsWith('hora') ? 60 : 1)) : null;
  if (dormir) return { accion: 'esperar', hasta: 'dormir', minutos };
  return { accion: 'esperar', minutos: minutos ?? 60 };
}

function interpretarBase(texto, contexto) {
  const t = normalizar(texto);
  const palabras = t.split(' ');
  if (!t) return { accion: 'desconocido' };

  if (VERBOS_ESPERAR.includes(palabras[0]) || /^(dejar|dejo) pasar/.test(t)) return interpretarEspera(t);
  if (/^(abrir |abro |mirar |ver |revisar )?(el )?maletin\b/.test(t) || /^(herramientas|presupuesto|dinero)$/.test(t)) return { accion: 'maletin' };

  // Encargos: vigilancias, cámaras, micrófonos, fichas, laboratorio.
  for (const hid of contexto.herramientas?.map((h) => h.id) || []) {
    const h = CATALOGO[hid];
    if (!h.claves.some((k) => palabras.includes(k))) continue;
    let objetivo = null;
    if (h.tipo === 'persona') objetivo = mencion(t, contexto.personas_conocidas);
    if (h.tipo === 'lugar') objetivo = / (aqui|aca)\b/.test(' ' + t) ? contexto.lugar : mencion(t, contexto.lugares_conocidos);
    if (h.tipo === 'objeto') objetivo = mencion(t, contexto.inventario);
    if (objetivo) return { accion: 'herramienta', objetivo: objetivo.id, objetivo2: hid };
    if (h.claves.includes(palabras[0]) && !contexto.conversando_con) return { accion: 'herramienta', objetivo: null, objetivo2: hid };
  }

  let accion = null;
  let resto = t;
  for (let i = 0; i < Math.min(2, palabras.length); i++) {
    const a = VERBO_DE.get(palabras[i]);
    if (a) {
      accion = a;
      resto = palabras.slice(i + 1).join(' ');
      break;
    }
  }

  // Entidades mencionadas, en orden de aparición.
  const candidatos = [
    ...contexto.salidas.map((e) => ({ ...e, tipo: 'lugar' })),
    ...contexto.objetos.map((e) => ({ ...e, tipo: 'objeto' })),
    ...contexto.inventario.map((e) => ({ ...e, tipo: 'objeto' })),
    ...contexto.personas.map((e) => ({ ...e, tipo: 'persona' })),
    ...contexto.pistas.map((e) => ({ ...e, tipo: 'pista' })),
  ];
  const menciones = [];
  for (const c of candidatos) {
    let mejor = -1;
    let largo = 0;
    for (const nombre of [c.nombre, ...(c.alias || [])]) {
      const n = normalizar(nombre);
      if (!n) continue;
      const pos = (' ' + t + ' ').indexOf(' ' + n + ' ');
      if (pos >= 0 && (mejor < 0 || n.length > largo)) {
        mejor = pos;
        largo = n.length;
      }
    }
    if (mejor >= 0 && !menciones.some((m) => m.id === c.id && m.tipo === c.tipo)) menciones.push({ ...c, pos: mejor, largo });
  }
  menciones.sort((a, b) => a.pos - b.pos || b.largo - a.largo);
  const primera = (...tipos) => menciones.find((m) => tipos.includes(m.tipo));

  // Modo conversación: si estás hablando con alguien, lo que no sea una orden clara se le dice a esa persona.
  const charla = contexto.conversando_con;
  if (charla && !accion) {
    const m = menciones[0];
    const corto = palabras.length <= 4 && !/[?¿]/.test(texto);
    if (m && corto && m.tipo === 'lugar') return { accion: 'ir', objetivo: m.id };
    if (m && corto && m.tipo === 'persona' && m.id !== charla.id) return { accion: 'hablar', objetivo: m.id, pregunta: null };
    return { accion: 'hablar', objetivo: charla.id, pregunta: texto };
  }

  if (!accion) {
    const m = menciones[0];
    if (!m) return { accion: 'desconocido' };
    if (m.tipo === 'lugar') return { accion: 'ir', objetivo: m.id };
    if (m.tipo === 'persona') return { accion: 'hablar', objetivo: m.id, pregunta: texto };
    return { accion: 'examinar', objetivo: m.id };
  }

  switch (accion) {
    case 'ir':
      return { accion, objetivo: primera('lugar')?.id ?? null };
    case 'examinar': {
      const m = primera('objeto', 'persona', 'pista');
      if (!m) return primera('lugar') ? { accion: 'ir', objetivo: primera('lugar').id } : { accion: 'mirar' };
      return { accion, objetivo: m.id };
    }
    case 'coger':
      return { accion, objetivo: primera('objeto')?.id ?? null };
    case 'usar': {
      const objs = menciones.filter((m) => m.tipo === 'objeto' || m.tipo === 'lugar');
      return { accion, objetivo: objs[0]?.id ?? null, objetivo2: objs[1]?.id ?? null };
    }
    case 'mostrar':
      return { accion, objetivo: primera('objeto', 'pista')?.id ?? null, objetivo2: primera('persona')?.id ?? (contexto.personas.length === 1 ? contexto.personas[0].id : null) };
    case 'hablar': {
      const p = primera('persona') ?? charla ?? (contexto.personas.length === 1 ? contexto.personas[0] : null);
      let pregunta = resto;
      if (p) for (const n of [p.nombre, ...(p.alias || [])]) pregunta = pregunta.replace(normalizar(n), ' ');
      pregunta = pregunta.replace(/^(con|a|al)\s+/, '').replace(/\s+/g, ' ').trim();
      return { accion, objetivo: p?.id ?? null, pregunta: pregunta.length > 2 ? pregunta : null };
    }
    default:
      return { accion };
  }
}

/** Busca entre los hechos disponibles uno cuyas palabras clave aparezcan en la pregunta. */
export function buscarHecho(pregunta, hechos) {
  const t = ' ' + normalizar(pregunta) + ' ';
  let mejor = null;
  let puntos = 0;
  for (const h of hechos) {
    const p = (h.palabras || []).filter((k) => t.includes(normalizar(k))).length;
    if (p > puntos) {
      mejor = h;
      puntos = p;
    }
  }
  return mejor;
}

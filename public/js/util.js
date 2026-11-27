// Pequeñas utilidades compartidas.

/** Pantalla táctil (móvil o tableta): no conviene abrir el teclado sin que el jugador lo pida. */
export const esTactil = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/** Pone el foco en la línea de comandos solo con ratón y teclado; en el móvil abriría el teclado. */
export function enfocarComando() {
  if (!esTactil) document.getElementById('cmd')?.focus();
}

/**
 * Almacenamiento de partidas y preferencias. Usa localStorage si el navegador lo permite;
 * si no (algunos visores incrustados lo bloquean), guarda en memoria mientras dure la visita.
 */
export const almacen = (() => {
  try {
    localStorage.setItem('__pg', '1');
    localStorage.removeItem('__pg');
    return localStorage;
  } catch {
    const m = new Map();
    return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
  }
})();

/** Minúsculas y sin tildes, para comparar texto escrito por el jugador. */
export function normalizar(s) {
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[¿?¡!.,;:"'()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function escaparHTML(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/** Convierte *texto* en cursiva tras escapar el HTML. */
export function formatear(s) {
  return escaparHTML(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');
}

export function azar(lista) {
  return lista[Math.floor(Math.random() * lista.length)];
}

/** Número pseudoaleatorio estable a partir de un texto (para rotaciones de las fotos, etc.). */
export function hash(s) {
  let h = 2166136261;
  for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967295;
}

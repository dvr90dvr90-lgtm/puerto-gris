// Voces de los personajes con la síntesis de voz del propio navegador (gratis, sin servidor).
import { almacen } from './util.js';
// En Microsoft Edge hay voces "Natural" en español que suenan muy humanas; en Chrome se usan las de Windows.
// Cada personaje tiene género, tono y velocidad, y la emoción del momento modifica cómo habla.

const FEMENINAS = ['elvira', 'helena', 'laura', 'abril', 'dalia', 'paloma', 'elena', 'larissa', 'sabina', 'renata', 'camila', 'paola', 'salome', 'ximena', 'lia', 'nuria', 'triana', 'estrella', 'irene', 'xiomara', 'beatriz', 'teresa', 'candela', 'marta', 'lupe', 'penelope', 'sofia', 'monica', 'paulina', 'esperanza', 'francisca', 'catalina', 'valentina', 'andrea', 'karla', 'maria', 'luciana', 'marisol', 'yolanda', 'carlota', 'ana', 'ines', 'tania', 'emilia', 'female', 'mujer', 'ximena', 'vera', 'lucia', 'arabella', 'isidora'];
const MASCULINAS = ['alvaro', 'pablo', 'jorge', 'arnau', 'dario', 'gerardo', 'tomas', 'raul', 'alonso', 'enrique', 'arturo', 'gonzalo', 'emilio', 'federico', 'mateo', 'carlos', 'manuel', 'victor', 'andres', 'juan', 'diego', 'sergio', 'lorenzo', 'saul', 'teo', 'rodrigo', 'luciano', 'yago', 'jose', 'alex', 'gabriel', 'mario', 'roberto', 'ricardo', 'alberto', 'male', 'hombre', 'cecilio', 'liberto', 'nil', 'pedro'];

const EMOCION = {
  neutral: { r: 1, p: 1 },
  sonriente: { r: 1.02, p: 1.06 },
  incomodo: { r: 1.08, p: 1.03 },
  nervioso: { r: 1.18, p: 1.07 },
  enfadado: { r: 1.06, p: 0.93, v: 1 },
  triste: { r: 0.86, p: 0.9, v: 0.8 },
  burlon: { r: 0.94, p: 1.02 },
  asustado: { r: 1.22, p: 1.12 },
};

const sinTildes = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export class Voces {
  constructor() {
    this.disponible = 'speechSynthesis' in window;
    this.activa = this.disponible && almacen.getItem('puertogris:voces') !== 'off';
    this.lista = [];
    this.asignadas = {};
    if (!this.disponible) return;
    this.cargar();
    speechSynthesis.addEventListener?.('voiceschanged', () => this.cargar());
  }

  cargar() {
    this.lista = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('es'));
    this.asignadas = {};
  }

  get hayNaturales() {
    return this.lista.some((v) => /natural|online|neural/i.test(v.name));
  }

  alternar() {
    this.activa = this.disponible && !this.activa;
    almacen.setItem('puertogris:voces', this.activa ? 'on' : 'off');
    if (!this.activa) this.callar();
  }

  generoDe(v) {
    const n = sinTildes(v.name);
    if (FEMENINAS.some((x) => n.includes(x))) return 'f';
    if (MASCULINAS.some((x) => n.includes(x))) return 'm';
    if (/google/.test(n)) return 'f'; // "Google español" es femenina
    return '?';
  }

  /** Elige una voz para el personaje: su género, preferiblemente "Natural", de España, y distinta a la de otros personajes. */
  elegir(id, voz = {}) {
    if (this.asignadas[id] !== undefined) return this.asignadas[id];
    const genero = voz.genero || '?';
    const puntuar = (v) =>
      (this.generoDe(v) === genero ? 100 : this.generoDe(v) === '?' ? 20 : 0) +
      (/natural|online|neural/i.test(v.name) ? 40 : 0) +
      (v.lang.toLowerCase() === (voz.acento || 'es-es') ? 15 : 0) -
      Object.values(this.asignadas).filter((x) => x?.voice === v).length * 30;
    const mejor = [...this.lista].sort((a, b) => puntuar(b) - puntuar(a))[0] || null;
    // Si no hay ninguna voz de su género, se compensa con el tono.
    const ajuste = mejor && genero !== '?' && this.generoDe(mejor) !== genero ? (genero === 'm' ? 0.72 : 1.3) : 1;
    this.asignadas[id] = mejor ? { voice: mejor, ajuste } : null;
    return this.asignadas[id];
  }

  /** Safari en iPhone solo deja hablar si la primera frase se lanza durante un toque del usuario. */
  desbloquear() {
    if (!this.disponible || this.desbloqueada) return;
    this.desbloqueada = true;
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    speechSynthesis.speak(u);
  }

  callar() {
    if (this.disponible) speechSynthesis.cancel();
  }

  /** Habla un texto. Devuelve false si no se pudo (sin voz) para que la interfaz anime la boca por su cuenta. */
  decir(id, persona, texto, emocion, { alEmpezar, alTerminar } = {}) {
    if (!this.activa) return false;
    const elegida = this.elegir(id, persona.voz);
    if (!elegida) return false;
    const limpio = texto.replace(/\*[^*]*\*/g, ' ').replace(/[«»"]/g, '').replace(/\s+/g, ' ').trim();
    if (!limpio) return false;
    const e = EMOCION[emocion] || EMOCION.neutral;
    const voz = persona.voz || {};
    this.callar();
    const u = new SpeechSynthesisUtterance(limpio);
    u.voice = elegida.voice;
    u.lang = elegida.voice.lang;
    u.rate = Math.min(2, (voz.velocidad || 1) * e.r);
    u.pitch = Math.max(0, Math.min(2, (voz.tono || 1) * e.p * elegida.ajuste));
    u.volume = e.v ?? 0.95;
    u.onstart = () => alEmpezar?.();
    u.onend = () => alTerminar?.();
    u.onerror = () => alTerminar?.();
    speechSynthesis.speak(u);
    return true;
  }
}

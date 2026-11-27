// Pizarra de corcho: fotos que se arrastran y se unen con hilo rojo.
import { retrato, ilustracion } from './art.js';
import { escaparHTML, hash } from './util.js';

export class Pizarra {
  constructor(ui) {
    this.ui = ui;
    this.juego = null;
    this.corcho = document.getElementById('corcho');
    this.svg = document.getElementById('hilos');
    this.modoHilo = false;
    this.seleccion = null;

    document.getElementById('btn-hilo').addEventListener('click', () => this.alternarModoHilo());
    document.getElementById('btn-nota').addEventListener('click', () => this.nuevaNota());
    // Cortar un hilo: doble clic (ratón) o un toque mientras está activo «Unir con hilo» (móvil).
    const cortar = (e) => {
      const i = e.target?.dataset?.hilo;
      if (i == null) return;
      this.juego.estado.pizarra.hilos.splice(Number(i), 1);
      this.dibujarHilos();
      this.juego.guardar();
    };
    this.svg.addEventListener('dblclick', cortar);
    this.svg.addEventListener('click', (e) => {
      if (this.modoHilo) cortar(e);
    });
  }

  get est() {
    return this.juego.estado.pizarra;
  }

  conectar(juego) {
    this.juego = juego;
    this.corcho.querySelectorAll('.carta').forEach((e) => e.remove());
    for (const id of Object.keys(this.est.cartas)) this.crearCarta(id);
    this.dibujarHilos();
  }

  alternarModoHilo(forzar) {
    this.modoHilo = forzar ?? !this.modoHilo;
    document.getElementById('btn-hilo').classList.toggle('activo', this.modoHilo);
    this.corcho.classList.toggle('modo-hilo', this.modoHilo);
    document.getElementById('pizarra-ayuda').textContent = this.modoHilo
      ? 'Toca una foto y después otra para unirlas con hilo rojo. Toca un hilo para cortarlo.'
      : 'Arrastra las fotos. Toca una foto para ver los detalles. Con «Unir con hilo» puedes unir y cortar hilos.';
    this.deseleccionar();
  }

  deseleccionar() {
    if (this.seleccion) this.carta(this.seleccion)?.classList.remove('seleccionada');
    this.seleccion = null;
  }

  carta(id) {
    return this.corcho.querySelector(`.carta[data-id="${CSS.escape(id)}"]`);
  }

  agregar(id) {
    if (!this.juego || this.est.cartas[id]) return;
    const n = Object.keys(this.est.cartas).length;
    const j = hash(id);
    this.est.cartas[id] = { x: 50 + (n % 8) * 200 + Math.round(j * 30), y: 50 + Math.floor(n / 8) * 290 + Math.round(j * 40) };
    this.crearCarta(id);
  }

  nuevaNota() {
    const id = `nota:${Date.now()}`;
    const scroll = document.getElementById('corcho-scroll');
    this.est.notas[id] = '';
    this.est.cartas[id] = { x: scroll.scrollLeft + 80, y: scroll.scrollTop + 80 };
    this.crearCarta(id);
    this.carta(id)?.querySelector('textarea')?.focus();
    this.juego.guardar();
  }

  contenidoCarta(id) {
    const [tipo, clave] = id.split(':');
    const c = this.juego.caso;
    if (tipo === 'persona') {
      const p = c.personas[clave];
      return { clase: 'persona', html: `${retrato(p.retrato)}<div class="pie">${escaparHTML(p.nombre)}</div><div class="sub">${escaparHTML(p.rol)}</div>` };
    }
    if (tipo === 'pista') {
      const p = c.pistas[clave];
      return { clase: 'pista', html: `${ilustracion(p.imagen)}<div class="pie">${escaparHTML(p.titulo)}</div>` };
    }
    return {
      clase: 'nota',
      html: `<button class="borrar" title="Quitar nota">✕</button><textarea placeholder="Escribe…">${escaparHTML(this.est.notas[id] ?? '')}</textarea>`,
    };
  }

  crearCarta(id) {
    const pos = this.est.cartas[id];
    const { clase, html } = this.contenidoCarta(id);
    const el = document.createElement('div');
    el.className = `carta ${clase}`;
    el.dataset.id = id;
    el.style.left = pos.x + 'px';
    el.style.top = pos.y + 'px';
    el.style.transform = `rotate(${(hash(id) * 8 - 4).toFixed(1)}deg)`;
    el.innerHTML = `<span class="chincheta"></span>${html}`;
    this.corcho.appendChild(el);

    if (clase === 'nota') {
      el.querySelector('textarea').addEventListener('input', (e) => {
        this.est.notas[id] = e.target.value;
        this.juego.guardar();
      });
      el.querySelector('.borrar').addEventListener('click', () => {
        delete this.est.cartas[id];
        delete this.est.notas[id];
        this.est.hilos = this.est.hilos.filter(([a, b]) => a !== id && b !== id);
        el.remove();
        this.dibujarHilos();
        this.juego.guardar();
      });
    }

    el.addEventListener('pointerdown', (e) => this.alPulsar(e, id, el));
  }

  alPulsar(e, id, el) {
    if (e.button !== 0 || e.target.closest('textarea, .borrar')) return;
    e.preventDefault();
    if (this.modoHilo) return this.elegirParaHilo(id);

    const inicio = { x: e.clientX, y: e.clientY };
    const pos = this.est.cartas[id];
    const original = { ...pos };
    let movido = false;
    el.setPointerCapture(e.pointerId);
    el.classList.add('arrastrando');

    const mover = (ev) => {
      const dx = ev.clientX - inicio.x;
      const dy = ev.clientY - inicio.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) movido = true;
      pos.x = Math.max(0, original.x + dx);
      pos.y = Math.max(0, original.y + dy);
      el.style.left = pos.x + 'px';
      el.style.top = pos.y + 'px';
      this.dibujarHilos();
    };
    const soltar = () => {
      el.removeEventListener('pointermove', mover);
      el.removeEventListener('pointerup', soltar);
      el.removeEventListener('pointercancel', soltar);
      el.classList.remove('arrastrando');
      if (movido) this.juego.guardar();
      else if (!id.startsWith('nota:')) this.ui.detalleCarta(id);
    };
    el.addEventListener('pointermove', mover);
    el.addEventListener('pointerup', soltar);
    el.addEventListener('pointercancel', soltar);
  }

  elegirParaHilo(id) {
    if (!this.seleccion) {
      this.seleccion = id;
      this.carta(id).classList.add('seleccionada');
      return;
    }
    if (this.seleccion === id) return this.deseleccionar();
    const a = this.seleccion;
    this.deseleccionar();
    const existe = this.est.hilos.some(([x, y]) => (x === a && y === id) || (x === id && y === a));
    if (existe) return;
    this.est.hilos.push([a, id]);
    this.dibujarHilos();
    this.juego.guardar();
    const d = this.juego.comprobarDeduccion(a, id);
    if (d) this.ui.aviso(`¡Deducción! ${d.titulo}`, 5000);
  }

  ancla(id) {
    const el = this.carta(id);
    const pos = this.est.cartas[id];
    if (!el || !pos) return null;
    return { x: pos.x + el.offsetWidth / 2, y: pos.y + 2 };
  }

  dibujarHilos() {
    const trazos = this.est.hilos
      .map(([a, b], i) => {
        const p = this.ancla(a);
        const q = this.ancla(b);
        if (!p || !q) return '';
        const dist = Math.hypot(q.x - p.x, q.y - p.y);
        const mx = (p.x + q.x) / 2;
        const my = (p.y + q.y) / 2 + Math.min(70, dist * 0.12);
        const d = `M${p.x} ${p.y} Q${mx} ${my} ${q.x} ${q.y}`;
        return `<path d="${d}" stroke="#b3121b" stroke-width="3" fill="none" stroke-linecap="round" style="pointer-events:none"/>` +
          `<path data-hilo="${i}" d="${d}" stroke="transparent" stroke-width="14" fill="none"><title>Doble clic para cortar</title></path>`;
      })
      .join('');
    this.svg.innerHTML = trazos;
  }
}

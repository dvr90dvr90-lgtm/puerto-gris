// Sonido generado en tiempo real con Web Audio: lluvia, jazz lento de fondo, ambientes y pequeños efectos.
import { almacen } from './util.js';
// No usa archivos de audio. Todo está pensado para sonar bajo: acompaña, no protagoniza.

const PROGRESION = [
  { bajo: 38, notas: [53, 57, 60, 64] }, // Dm9
  { bajo: 43, notas: [53, 59, 64, 69] }, // G13
  { bajo: 36, notas: [52, 59, 62, 67] }, // Cmaj9
  { bajo: 45, notas: [55, 61, 64, 70] }, // A7b9
];
const ESCALA = [62, 65, 67, 69, 72, 74, 77]; // re menor pentatónica, registro medio
const PULSO = 60 / 50;

const frecuencia = (midi) => 440 * 2 ** ((midi - 69) / 12);

export class Sonido {
  constructor() {
    this.ctx = null;
    this.activo = almacen.getItem('puertogris:sonido') !== 'off';
    this.volumen = Number(almacen.getItem('puertogris:volumen') ?? 0.7);
    this.lugar = { lluvia: 0.5, exterior: false, ambiente: null, musica: 0.8 };
    this.ambienteActual = null;
    this.paradas = [];
  }

  // ------------------------------------------------------------ arranque

  /** Debe llamarse tras un clic del jugador (los navegadores bloquean el audio antes). */
  iniciar() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.maestro = ctx.createGain();
    this.maestro.gain.value = 0;
    this.maestro.connect(ctx.destination);

    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.impulso(2.6);
    const retorno = ctx.createGain();
    retorno.gain.value = 0.4;
    this.reverb.connect(retorno).connect(this.maestro);

    this.ruido = this.bufferRuido(4);
    this.crearLluvia();
    this.crearMusica();
    this.aplicarVolumen();
    this.aplicarLugar(true);
    this.programarTrueno();
  }

  bufferRuido(segundos) {
    const ctx = this.ctx;
    const b = ctx.createBuffer(1, ctx.sampleRate * segundos, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  impulso(segundos) {
    const ctx = this.ctx;
    const largo = ctx.sampleRate * segundos;
    const b = ctx.createBuffer(2, largo, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < largo; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / largo) ** 3;
    }
    return b;
  }

  filtro(tipo, frec, q = 0.7) {
    const f = this.ctx.createBiquadFilter();
    f.type = tipo;
    f.frequency.value = frec;
    f.Q.value = q;
    return f;
  }

  fuenteRuido(loop = true) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.ruido;
    s.loop = loop;
    return s;
  }

  // ------------------------------------------------------------ controles

  alternar() {
    this.activo = !this.activo;
    almacen.setItem('puertogris:sonido', this.activo ? 'on' : 'off');
    if (this.activo) this.iniciar();
    this.aplicarVolumen();
  }

  fijarVolumen(v) {
    this.volumen = v;
    almacen.setItem('puertogris:volumen', String(v));
    this.aplicarVolumen();
  }

  aplicarVolumen() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.maestro.gain.cancelScheduledValues(t);
    this.maestro.gain.setTargetAtTime(this.activo ? this.volumen : 0, t, 0.4);
  }

  /** sonido = { lluvia: 0..1, exterior: bool, ambiente: 'reloj'|'zumbido'|'niebla'|'olas'|null, musica: 0..1 } */
  cambiarLugar(sonido) {
    this.lugar = { lluvia: 0.5, exterior: false, ambiente: null, musica: 0.8, ...(sonido || {}) };
    this.aplicarLugar();
  }

  aplicarLugar(inmediato = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const k = inmediato ? 0.05 : 1.2;
    const l = this.lugar;
    // Dentro de los edificios la lluvia es apenas un rumor lejano; en la calle se oye de verdad.
    this.lluviaGanancia.gain.setTargetAtTime(l.lluvia * (l.exterior ? 0.24 : 0.035), t, k);
    this.lluviaFiltro.frequency.setTargetAtTime(l.exterior ? 3800 : 420, t, k);
    this.gotasGanancia.gain.setTargetAtTime(l.exterior ? l.lluvia * 0.045 : 0, t, k);
    this.musicaGanancia.gain.setTargetAtTime(0.11 * l.musica, t, k * 1.5);
    this.musicaFiltro.frequency.setTargetAtTime(l.exterior ? 700 : 2400, t, k);
    if (l.ambiente !== this.ambienteActual) this.cambiarAmbiente(l.ambiente);
  }

  // ------------------------------------------------------------ lluvia y trueno

  crearLluvia() {
    const ctx = this.ctx;
    const src = this.fuenteRuido();
    this.lluviaFiltro = this.filtro('lowpass', 900);
    this.lluviaGanancia = ctx.createGain();
    this.lluviaGanancia.gain.value = 0;
    src.connect(this.filtro('highpass', 350)).connect(this.lluviaFiltro).connect(this.lluviaGanancia).connect(this.maestro);
    src.start();

    // Capa de "gotas": ruido agudo con un temblor de volumen.
    const src2 = this.fuenteRuido();
    src2.playbackRate.value = 0.7;
    this.gotasGanancia = ctx.createGain();
    this.gotasGanancia.gain.value = 0;
    const temblor = ctx.createGain();
    temblor.gain.value = 0.6;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 7;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 0.4;
    lfo.connect(lfoG).connect(temblor.gain);
    lfo.start();
    src2.connect(this.filtro('bandpass', 5200, 1.2)).connect(temblor).connect(this.gotasGanancia).connect(this.maestro);
    src2.start();
  }

  programarTrueno() {
    const espera = 40_000 + Math.random() * 70_000;
    setTimeout(() => {
      if (this.ctx && this.activo && this.lugar.lluvia > 0.3) this.trueno();
      this.programarTrueno();
    }, espera);
  }

  trueno() {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const s = this.fuenteRuido(false);
    const g = ctx.createGain();
    const fuerza = this.lugar.lluvia * (this.lugar.exterior ? 0.5 : 0.3);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(fuerza, t + 0.4);
    g.gain.exponentialRampToValueAtTime(fuerza * 0.4, t + 1.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 5);
    s.connect(this.filtro('lowpass', 160)).connect(g).connect(this.maestro);
    s.start(t);
    s.stop(t + 5.2);
  }

  // ------------------------------------------------------------ música

  crearMusica() {
    const ctx = this.ctx;
    this.musicaGanancia = ctx.createGain();
    this.musicaGanancia.gain.value = 0;
    this.musicaFiltro = this.filtro('lowpass', 2400);
    this.musicaFiltro.connect(this.musicaGanancia);
    this.musicaGanancia.connect(this.maestro);
    const envio = ctx.createGain();
    envio.gain.value = 0.5;
    this.musicaGanancia.connect(envio).connect(this.reverb);

    this.pulso = 0;
    this.siguiente = ctx.currentTime + 0.3;
    setInterval(() => {
      if (!this.activo || this.ctx.state !== 'running') {
        this.siguiente = this.ctx.currentTime + 0.3;
        return;
      }
      while (this.siguiente < this.ctx.currentTime + 1.5) {
        this.tocarPulso(this.pulso++, this.siguiente);
        this.siguiente += PULSO;
      }
    }, 300);
  }

  tocarPulso(n, t) {
    const acorde = PROGRESION[Math.floor(n / 4) % PROGRESION.length];
    const tiempo = n % 4;
    if (tiempo === 0) {
      this.nota(acorde.bajo, t, 2.4, 0.5, 'bajo');
      acorde.notas.forEach((m, i) => this.nota(m, t + 0.04 + i * 0.045, 3.8, 0.13, 'piano'));
    }
    if (tiempo === 2) this.nota(acorde.bajo + 7, t, 2, 0.35, 'bajo');
    if (tiempo === 1 || tiempo === 3) this.escobilla(t);
    if (Math.random() < 0.28) {
      const m = ESCALA[Math.floor(Math.random() * ESCALA.length)] + 12;
      this.nota(m, t + (Math.random() < 0.5 ? 0 : PULSO / 2), 1.8, 0.07, 'piano');
    }
  }

  nota(midi, t, dur, vel, tipo) {
    const ctx = this.ctx;
    const f = frecuencia(midi);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(vel, t + (tipo === 'bajo' ? 0.02 : 0.012));
    env.gain.exponentialRampToValueAtTime(vel * 0.3, t + 0.5);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    env.connect(this.musicaFiltro);
    const osc = ctx.createOscillator();
    osc.type = tipo === 'bajo' ? 'triangle' : 'sine';
    osc.frequency.value = f;
    osc.connect(env);
    osc.start(t);
    osc.stop(t + dur + 0.05);
    if (tipo === 'piano') {
      const arm = ctx.createOscillator();
      const g = ctx.createGain();
      g.gain.value = 0.18;
      arm.frequency.value = f * 2;
      arm.detune.value = 4;
      arm.connect(g).connect(env);
      arm.start(t);
      arm.stop(t + dur + 0.05);
    }
  }

  escobilla(t) {
    const ctx = this.ctx;
    const s = this.fuenteRuido(false);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    s.connect(this.filtro('bandpass', 6000, 0.6)).connect(g).connect(this.musicaFiltro);
    s.start(t, Math.random() * 3);
    s.stop(t + 0.4);
  }

  // ------------------------------------------------------------ ambientes por lugar

  cambiarAmbiente(tipo) {
    for (const parar of this.paradas) parar();
    this.paradas = [];
    this.ambienteActual = tipo;
    const ctx = this.ctx;
    if (!tipo) return;
    const salida = ctx.createGain();
    salida.gain.value = 0;
    salida.gain.setTargetAtTime(1, ctx.currentTime, 1);
    salida.connect(this.maestro);
    this.paradas.push(() => {
      salida.gain.setTargetAtTime(0, ctx.currentTime, 0.5);
      setTimeout(() => salida.disconnect(), 3000);
    });

    if (tipo === 'reloj') {
      let tic = true;
      const id = setInterval(() => {
        if (!this.activo) return;
        const t = ctx.currentTime;
        const s = this.fuenteRuido(false);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.09, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
        s.connect(this.filtro('bandpass', tic ? 2600 : 2100, 6)).connect(g).connect(salida);
        s.start(t, Math.random() * 3);
        s.stop(t + 0.06);
        tic = !tic;
      }, 1000);
      this.paradas.push(() => clearInterval(id));
    }

    if (tipo === 'zumbido') {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 60;
      const g = ctx.createGain();
      g.gain.value = 0.012;
      osc.connect(this.filtro('lowpass', 320)).connect(g).connect(salida);
      osc.start();
      this.paradas.push(() => setTimeout(() => osc.stop(), 2500));
    }

    if (tipo === 'niebla') {
      const sirena = () => {
        if (!this.activo) return;
        const t = ctx.currentTime;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.06, t + 1);
        g.gain.setValueAtTime(0.06, t + 3);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 5.5);
        const f = this.filtro('lowpass', 400);
        f.connect(g).connect(salida);
        for (const [hz, v] of [[98, 1], [196, 0.4], [147, 0.25]]) {
          const o = ctx.createOscillator();
          const og = ctx.createGain();
          og.gain.value = v;
          o.frequency.value = hz;
          o.connect(og).connect(f);
          o.start(t);
          o.stop(t + 6);
        }
      };
      const primera = setTimeout(sirena, 4000);
      const id = setInterval(sirena, 26_000);
      this.paradas.push(() => {
        clearTimeout(primera);
        clearInterval(id);
      });
    }

    if (tipo === 'olas') {
      const s = this.fuenteRuido();
      const g = ctx.createGain();
      g.gain.value = 0.05;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.12;
      const lg = ctx.createGain();
      lg.gain.value = 0.045;
      lfo.connect(lg).connect(g.gain);
      s.connect(this.filtro('lowpass', 500)).connect(g).connect(salida);
      s.start();
      lfo.start();
      this.paradas.push(() => setTimeout(() => (s.stop(), lfo.stop()), 2500));
    }
  }

  // ------------------------------------------------------------ efectos

  efecto(nombre) {
    if (!this.ctx || !this.activo) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const rafaga = (inicio, dur, frec, vol, q = 1, tipoFiltro = 'bandpass') => {
      const s = this.fuenteRuido(false);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, inicio);
      g.gain.exponentialRampToValueAtTime(vol, inicio + Math.min(0.02, dur / 3));
      g.gain.exponentialRampToValueAtTime(0.0001, inicio + dur);
      s.connect(this.filtro(tipoFiltro, frec, q)).connect(g).connect(this.maestro);
      s.start(inicio, Math.random() * 3);
      s.stop(inicio + dur + 0.02);
    };
    switch (nombre) {
      case 'pista': // lápiz sobre papel
        for (let i = 0; i < 4; i++) rafaga(t + i * 0.11, 0.08, 2800 + i * 300, 0.07, 2);
        break;
      case 'pasos':
        for (let i = 0; i < 3; i++) rafaga(t + i * 0.38, 0.12, 180, 0.35, 1, 'lowpass');
        break;
      case 'tecla':
        rafaga(t, 0.04, 1800, 0.05, 3);
        break;
      case 'telefono': // timbre de teléfono antiguo, lejano: dos trinos
        for (const inicio of [0, 0.55]) {
          const o = ctx.createOscillator();
          const lfo = ctx.createOscillator();
          const lg = ctx.createGain();
          const g = ctx.createGain();
          o.frequency.value = 880;
          lfo.frequency.value = 22;
          lg.gain.value = 0.05;
          lfo.connect(lg).connect(g.gain);
          g.gain.setValueAtTime(0.0001, t + inicio);
          g.gain.linearRampToValueAtTime(0.05, t + inicio + 0.02);
          g.gain.setValueAtTime(0.05, t + inicio + 0.38);
          g.gain.linearRampToValueAtTime(0.0001, t + inicio + 0.42);
          o.connect(this.filtro('bandpass', 1200, 2)).connect(g).connect(this.maestro);
          o.start(t + inicio);
          lfo.start(t + inicio);
          o.stop(t + inicio + 0.45);
          lfo.stop(t + inicio + 0.45);
        }
        break;
      case 'caja': // monedas sobre la mesa
        for (let i = 0; i < 3; i++) {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.frequency.value = 2400 + i * 520;
          g.gain.setValueAtTime(0.0001, t + i * 0.07);
          g.gain.exponentialRampToValueAtTime(0.04, t + i * 0.07 + 0.005);
          g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.07 + 0.25);
          o.connect(g).connect(this.maestro);
          o.start(t + i * 0.07);
          o.stop(t + i * 0.07 + 0.3);
        }
        break;
      case 'deduccion': {
        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, t);
        env.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
        env.gain.exponentialRampToValueAtTime(0.0001, t + 4);
        env.connect(this.maestro);
        const envio = ctx.createGain();
        envio.gain.value = 0.6;
        env.connect(envio).connect(this.reverb);
        for (const m of [38, 45, 53, 56, 60]) {
          const o = ctx.createOscillator();
          o.type = 'triangle';
          o.frequency.value = frecuencia(m);
          o.connect(env);
          o.start(t);
          o.stop(t + 4.1);
        }
        break;
      }
      case 'final':
        [50, 57, 62, 65, 69].forEach((m, i) => this.nota(m, t + i * 0.12, 6, 0.2, 'piano'));
        break;
    }
  }
}

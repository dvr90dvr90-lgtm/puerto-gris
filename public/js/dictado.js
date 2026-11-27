// Dictado por voz con el reconocimiento del propio navegador (gratis, sin servidor).
// Funciona en Chrome (Android y ordenador), Edge y Safari en iPhone. En Firefox no existe: el botón no aparece.

export class Dictado {
  constructor() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.disponible = Boolean(SR) && window.isSecureContext;
    this.escuchando = false;
    if (!this.disponible) return;
    this.rec = new SR();
    this.rec.lang = 'es-ES';
    this.rec.interimResults = true;
    this.rec.continuous = false;
    this.rec.maxAlternatives = 1;
  }

  escuchar({ alParcial, alFinal, alTerminar, alError } = {}) {
    if (!this.disponible || this.escuchando) return;
    let enviado = false;
    this.rec.onresult = (e) => {
      let texto = '';
      let final = false;
      for (const r of e.results) {
        texto += r[0].transcript;
        if (r.isFinal) final = true;
      }
      alParcial?.(texto);
      if (final && !enviado) {
        enviado = true;
        alFinal?.(texto.trim());
      }
    };
    this.rec.onerror = (e) => {
      if (e.error !== 'aborted' && e.error !== 'no-speech') alError?.(e.error);
    };
    this.rec.onend = () => {
      this.escuchando = false;
      alTerminar?.();
    };
    this.escuchando = true;
    try {
      this.rec.start();
    } catch {
      this.escuchando = false;
      alTerminar?.();
    }
  }

  parar() {
    this.rec?.stop();
  }
}

// Cliente de la IA: habla con nuestro servidor local, que a su vez habla con Claude.
// Si algo falla devuelve null y el juego sigue con el intérprete clásico.

export class IA {
  constructor() {
    this.disponible = false; // el servidor tiene clave
    this.encendida = true; // el jugador no la ha apagado
    this.modelo = null;
    this.onFallo = () => {};
  }

  get activa() {
    return this.disponible && this.encendida;
  }

  async comprobar() {
    try {
      const r = await fetch('api/estado');
      const d = await r.json();
      this.disponible = Boolean(d.ia);
      this.modelo = d.modelo;
    } catch {
      this.disponible = false;
    }
    return this.disponible;
  }

  async llamar(ruta, cuerpo) {
    try {
      const r = await fetch(ruta, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cuerpo),
      });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.statusText);
      return await r.json();
    } catch (e) {
      console.warn('IA no disponible:', e);
      this.onFallo(e);
      return null;
    }
  }

  interpretar(texto, contexto) {
    return this.llamar('api/interpretar', { texto, contexto });
  }

  dialogo(datos) {
    return this.llamar('api/dialogo', datos);
  }
}

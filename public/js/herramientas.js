// Reloj del caso y catálogo de herramientas de investigación (alquiladas, con coste y tiempo de espera).
// Todas se encargan desde el despacho del detective, donde están el teléfono y los contactos.

/** "2 11:00" -> minutos desde el día 1 a las 00:00. */
export function aMinutos(texto) {
  const m = /^(\d+)\s+(\d{1,2}):(\d{2})$/.exec(String(texto).trim());
  if (!m) return 0;
  return (Number(m[1]) - 1) * 1440 + Number(m[2]) * 60 + Number(m[3]);
}

export function dia(min) {
  return Math.floor(min / 1440) + 1;
}

export function hora(min) {
  const h = Math.floor((min % 1440) / 60);
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function fecha(min) {
  return `Día ${dia(min)}, ${hora(min)}`;
}

/** 3725 -> "2 d 14 h" / "5 h 20 min". */
export function duracion(min) {
  if (min <= 0) return '0 min';
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  const m = min % 60;
  if (d) return `${d} d ${h} h`;
  if (h) return `${h} h ${m} min`;
  return `${m} min`;
}

/** ¿Está la hora dentro de "20:00-05:00"? Admite franjas que cruzan la medianoche. */
export function enFranja(min, franja) {
  const [a, b] = franja.split('-').map((x) => {
    const [h, m] = x.split(':').map(Number);
    return h * 60 + m;
  });
  const t = min % 1440;
  return a <= b ? t >= a && t < b : t >= a || t < b;
}

/** Minutos que cuesta cada tipo de acción. Un caso puede cambiarlos en "tiempos". */
export const TIEMPOS = {
  ir: 6, mirar: 1, examinar: 3, coger: 1, usar: 3, mostrar: 4, hablar: 4, inventario: 0, ayuda: 0, otro: 2, herramienta: 10, maletin: 0, desconocido: 0,
};

/**
 * tipo: a qué se aplica. duracion: horas que cubre (vigilancia continua). instalacion: horas hasta que empieza a funcionar.
 * demora: horas hasta tener el resultado (encargos puntuales). retraso: horas desde que ocurre algo hasta que llega el informe.
 */
export const CATALOGO = {
  seguimiento: {
    nombre: 'Seguimiento',
    tipo: 'persona',
    coste: 60,
    duracion: 24,
    retraso: 2,
    descripcion: 'Mickey "el Sombra" sigue a alguien durante 24 horas y te deja recado con lo que vea.',
    ejemplo: 'vigilar a Lou',
    claves: ['vigilar', 'vigila', 'vigilancia', 'seguir', 'seguimiento', 'sombra', 'espiar', 'mickey'],
    encargo: (o) => `Descuelgas el teléfono y llamas a Mickey "el Sombra". Por sesenta dólares seguirá a ${o} durante las próximas 24 horas y te dejará recado si ve algo.`,
    sin_novedad: (o) => `Mickey: «Veinticuatro horas detrás de ${o} y nada que contar. Vida normal, jefe.»`,
  },
  camara: {
    nombre: 'Cámara oculta',
    tipo: 'lugar',
    coste: 40,
    duracion: 48,
    instalacion: 1.5,
    retraso: 4,
    descripcion: 'Benny, tu técnico, esconde una Leica con disparador temporizado en un sitio durante 48 horas. Tarda hora y media en instalarla y las fotos se revelan en unas horas.',
    ejemplo: 'poner una cámara en el callejón',
    claves: ['camara', 'fotografica', 'fotografiar', 'leica'],
    encargo: (o) => `Llamas a Benny. «¿Una cámara en ${o}? Dame hora y media y nadie sabrá que está ahí.» Cuarenta dólares de alquiler; funcionará dos días.`,
    sin_novedad: (o) => `Benny te deja las fotos de ${o}: horas de nada. Polvo, sombras y algún gato.`,
  },
  escucha: {
    nombre: 'Micrófono',
    tipo: 'lugar',
    coste: 50,
    duracion: 48,
    instalacion: 1.5,
    retraso: 3,
    descripcion: 'Benny esconde un micrófono con grabadora en un sitio durante 48 horas. Tarda hora y media en instalarlo; alguien transcribe lo interesante.',
    ejemplo: 'poner un micrófono en el camerino',
    claves: ['microfono', 'micro', 'escucha', 'escuchas', 'pinchar', 'grabadora', 'grabar'],
    encargo: (o) => `Llamas a Benny. «¿Orejas en ${o}? Hora y media y estará grabando.» Cincuenta dólares; dos días de cinta.`,
    sin_novedad: (o) => `La transcripción de ${o}: toses, silencios y una radio mal sintonizada.`,
  },
  archivo: {
    nombre: 'Archivo policial',
    tipo: 'persona',
    coste: 20,
    demora: 4,
    descripcion: 'El sargento Kowalski te pasa la ficha de alguien a cambio de veinte dólares. Tarda unas cuatro horas.',
    ejemplo: 'pedir los antecedentes de Lou',
    claves: ['antecedentes', 'archivo', 'ficha', 'expediente', 'historial', 'fichado', 'kowalski'],
    encargo: (o) => `Llamas al sargento Kowalski. Gruñe, pero por veinte dólares buscará la ficha de ${o}. «Dame unas horas.»`,
    sin_novedad: (o) => `Kowalski: «${o}, limpio como una patena. Ni una multa de aparcamiento.»`,
  },
  laboratorio: {
    nombre: 'Laboratorio',
    tipo: 'objeto',
    coste: 35,
    demora: 24,
    descripcion: 'Un mensajero lleva al doctor Ferris un objeto que tengas; analiza huellas y restos. Resultado en un día.',
    ejemplo: 'analizar la nota',
    claves: ['analizar', 'analiza', 'analisis', 'laboratorio', 'huellas', 'ferris'],
    encargo: (o) => `Envías ${o} al laboratorio del doctor Ferris con un mensajero. «Mañana a esta hora tendrá algo», te dice por teléfono sin dejar de masticar.`,
    sin_novedad: (o) => `El doctor Ferris: ${o} no dice nada que no supieras. Huellas emborronadas, nada útil.`,
  },
};

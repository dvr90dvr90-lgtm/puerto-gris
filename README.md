# Puerto Gris

Aventura de texto noir de detectives. Escribes lo que quieres hacer; el motor del juego decide qué es posible y una IA (Claude) entiende tus frases y da voz a los sospechosos.

## Jugar en línea

**https://dvr90dvr90-lgtm.github.io/puerto-gris/** (también desde el móvil, sin instalar nada).

La versión en línea funciona en modo clásico, sin IA. Cada vez que se suben cambios a la rama `main`, GitHub la reconstruye y la publica sola en uno o dos minutos:

```powershell
git add -A
git commit -m "Describe el cambio"
git push
```

## Cómo jugar en tu ordenador

```powershell
npm install
npm start
```

Abre http://localhost:3000 en el navegador.

### Activar la IA (opcional)

1. Copia `.env.example` como `.env`.
2. Pon tu clave en `ANTHROPIC_API_KEY=` (se consigue en https://platform.claude.com).
3. Reinicia con `npm start`.

Sin clave, el juego funciona en **modo clásico**: entiende órdenes sencillas ("examinar escritorio", "hablar con Vera", "enseñar la nota a Lou").
Con `MODEL=claude-haiku-5-5` en `.env` el coste por partida baja a unos céntimos.

## Cómo está hecho

| Carpeta / archivo | Qué hace |
|---|---|
| `server.js` | Sirve la web y hace de intermediario con Claude (la clave nunca llega al navegador). |
| `public/js/engine.js` | Motor: lugares, objetos, pistas, declaraciones, deducciones y acusación. Es la única fuente de verdad. |
| `public/js/parser.js` | Intérprete clásico de comandos, sin IA. |
| `public/js/ui.js`, `board.js` | Consola, libreta, pizarra de corcho con hilo rojo e informe final. |
| `public/js/art.js` | Retratos y fotos de pruebas dibujados en SVG. |
| `cases/*.json` | Los casos. **No abras los casos que quieras jugar a ciegas.** |

La IA nunca ve los secretos que el jugador aún no ha desbloqueado: el motor solo le pasa los hechos que el personaje puede contar en ese momento, así que no puede destripar el caso ni inventar pistas.

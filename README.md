<div align="center">

<img src="docs/screenshots/hero-banner.png" alt="Héroes del Portal - No Te Enojes" width="100%" />

<br/>

# ✦ Héroes del Portal - No Te Enojes (v2.3.0) ✦
### *Ludo — Heroes of the Portal (Parcheesi, 3D Miniatures & D&D Edition)*

**El clásico No Te Enojes y Parchís reinventado para la era moderna: 35+ Personajes 3D personalizables por ficha, Tablero 2D ↔ 3D, Multijugador Online con Salas Públicas, Pausa y Reanudación entre sesiones, Modo TV con Vara Mágica y Taller de Tableros Personalizados.**

*Free open-source 3D Ludo & Parcheesi web game built with Three.js & Socket.IO: Public & Private Online Rooms, Save & Resume matches across sessions, 35+ customizable 3D character miniatures per pawn, D&D-inspired game modes, Instant 2D ↔ 3D switching, Smart TV Mode with Phone Magic Wand (Gyroscope) & Touch Scepter, Custom Board Builder & Installable PWA.*

<p>
  <a href="https://heroesdelportal.netlify.app"><img src="https://img.shields.io/badge/🎮_Jugar_Ahora-Netlify_Live-00C7B7?style=for-the-badge" alt="Jugar Ahora" /></a>
  <a href="https://heroes-del-portal-2.onrender.com"><img src="https://img.shields.io/badge/⚡_Servidor_Realtime-Render-46E3B7?style=for-the-badge" alt="Servidor Render" /></a>
  <img src="https://img.shields.io/badge/Versión-v2.3.0-D4AF37?style=for-the-badge" alt="v2.3.0" />
  <img src="https://img.shields.io/badge/Miniaturas_3D-35+_Héroes-8B5CF6?style=for-the-badge" alt="35+ Miniaturas 3D" />
  <img src="https://img.shields.io/badge/3D_Engine-Three.js-000000?style=for-the-badge&logo=threedotjs" alt="Three.js" />
  <img src="https://img.shields.io/badge/Multiplayer-Socket.IO-010101?style=for-the-badge&logo=socketdotio" alt="Socket.IO" />
  <img src="https://img.shields.io/badge/Idiomas-10_Languages-F1C40F?style=for-the-badge" alt="10 Idiomas" />
  <img src="https://img.shields.io/badge/PWA-Installable-9B59B6?style=for-the-badge" alt="PWA" />
</p>

</div>

---

## 🔥 ¿Por qué jugar Héroes del Portal?

Olvídate de los tableros aburridos y estáticos. **Héroes del Portal - No Te Enojes** transforma las noches de juegos con amigos en una experiencia inolvidable con estética **Dungeons & Dragons + Liquid Glass**, portales dimensionales, poderes arcanos, cambio instantáneo entre **2D y 3D real**, y la posibilidad de **jugar en tu TV usando tu celular como control mágico**.

---

## ✨ Novedades v2.3: Salas Públicas, Pausa / Reanudación entre Sesiones y Más

- **🌐 Salas Públicas y Privadas en Tiempo Real:** crea salas **privadas** (accesibles solo por código/QR) o **públicas** listadas en vivo dentro del nuevo sub-apartado **Salas Públicas** en *Online*, con filtros (*Todas*, *En espera*, *En curso*). Además, al entrar a una partida ya empezada puedes **elegir tu color libre** en ese momento.
- **⏸️ Pausa en Vivo y Guardar para Otra Sesión (Local y Online):** pausa cualquier partida con el botón `⏸` o pulsa **Guardar para después** para continuarla en otra sesión aunque pasen días. Todas tus partidas guardadas aparecen directamente en **Inicio → Reanudar partida**; en **Online** se abre primero una **Sala de Reanudación** privada por código/QR para que tus amigos entren, elijan color o pasen a Bot antes de continuar.
- **👑 Traspaso de Anfitrión y Alerta de Parámetros:** si el anfitrión sale de la sala, el rol pasa automáticamente al siguiente jugador conectado; además, si alguien modifica los usos de una habilidad por encima, por debajo o a infinito (`∞`), aparece una **alerta roja** para el anfitrión.
- **💰 Modo Codicia Online, Notificaciones y Revancha:** define el valor por ficha de forma manual en salas Online; al terminar la partida el ganador puede enviar su banco y cuenta/CLABE a los perdedores con el monto exacto a transferir, botón de **Copiar** y solicitud de **Revancha** directo desde la campana de **Notificaciones** en Inicio.
- **🧠 IA de Portales, Nombres 3D y Vórtice de Victoria:** los bots priorizan avanzar hacia la meta en lugar de devolverse por portales hacia atrás, en Modo 3D las fichas muestran el **nombre de su personaje**, y al ganar un jugador el **portal central succiona en espiral las fichas rivales** que quedaron en el tablero (sin tocar las de base ni las del ganador).

<div align="center">
  <table>
    <tr>
      <td align="center" width="50%">
        <img src="docs/screenshots/horizontal/10-salas-publicas.png" alt="Salas Públicas en Tiempo Real" width="100%" /><br/>
        <sub><b>Salas Públicas en vivo</b> — Lista abierta con filtros de estado y selección de color al entrar</sub>
      </td>
      <td align="center" width="50%">
        <img src="docs/screenshots/horizontal/11-pausa-y-guardar.png" alt="Menú de Pausa y Guardar para Después" width="100%" /><br/>
        <sub><b>Pausa y Guardar para otra sesión</b> — Pausa en vivo o guarda el progreso exacto</sub>
      </td>
    </tr>
    <tr>
      <td align="center" colspan="2">
        <img src="docs/screenshots/horizontal/12-reanudar-partida.png" alt="Reanudar Partidas Locales y Online desde Inicio" width="82%" /><br/>
        <sub><b>Reanudar Partida desde Inicio</b> — Continúa partidas Locales al instante o reactiva salas Online por código/QR</sub>
      </td>
    </tr>
  </table>
</div>

---

## 🗿 Novedades v2.1: 35+ Personajes 3D Personalizables por Ficha

Ahora cada jugador puede elegir **miniaturas 3D reales** (optimizadas en `.glb` y cargadas bajo demanda) para jugar sobre el tablero 3D con Three.js:

- **Catálogo de 35+ Héroes, Monstruos y Reliquias:** incluye guerreros, elfos, magos, goblins, esqueletos, demonios, dragones, *ON Warrior*, los 4 *Space Warlords* con Jump Pack y la **Reliquia Clásica** de cristal arcano rediseñada.
- **Personalización por ficha o escuadrón completo:** asigna un mismo personaje a todas tus fichas o arma tu propio equipo RPG eligiendo **un personaje distinto para cada ficha (Fichas 1 a 5)**, ¡o genera un escuadrón al azar con **🎲 Aleatorio**!
- **3 Acabados de Pintura RPG en tiempo real:** tiñe automáticamente tus miniaturas al color de tu facción en **Esmalte Real**, **Acero Forjado** o **Aura Elemental**, con vista previa 3D interactiva de 360° antes de iniciar la partida.
- **Animaciones mejoradas en 3D:** las miniaturas **saltan casilla por casilla girando hacia la dirección en que avanzan**, y al cruzar un portal dimensional son **engullidas por el vórtice** y emergen girando en el portal destino.

<div align="center">
  <table>
    <tr>
      <td align="center" width="50%">
        <img src="docs/screenshots/horizontal/09-personajes-3d.png" alt="Selector de Personajes 3D con vista previa en vivo" width="100%" /><br/>
        <sub><b>Selector de Personajes 3D</b> — Vista previa 360°, 3 acabados RPG y asignación por ficha</sub>
      </td>
      <td align="center" width="50%">
        <img src="docs/screenshots/horizontal/04-tablero-3d.png" alt="Tablero 3D con Miniaturas" width="100%" /><br/>
        <sub><b>Tablero 3D con Miniaturas</b> — Personajes 3D sobre pedestales luminosos y HUD Liquid Glass</sub>
      </td>
    </tr>
  </table>
</div>

---

## 🎮 Modos de Juego Combinables

Combina las modalidades como quieras antes de iniciar cada partida:

1. **⚔️ Modo Épico:** cada jugador elige una de **6 habilidades únicas** con íconos D&D — *Velocidad +1*, *Escudo de Energía*, *El Loco de los Portales*, *Invocador Maestro*, *Lanzador de Ataques* y *Maestro Estratégico* (divide movimientos pares entre 2 fichas).
2. **💰 Modo Codicia:** cada captura suma `+$valor` al atacante y resta `-$valor` a la víctima. Al ganar, el **Banquete del Ganador** captura automáticamente todas las fichas enemigas activas dentro del tablero (sin contar las de base).
3. **🔥 Modo Dominación:** gana instantáneamente el primer jugador en alcanzar **11 capturas** — o la **meta personalizada** que elijan (`5`, `8`, `11`, `15` o cualquier número de `1` a `50`).
4. **📈 Modo Progreso (Dinámico):** sube de nivel según tu ficha líder activa (**Nv.1 ≥ 25%**: sacar con 5 • **Nv.2 ≥ 50%**: Escudo Arcano • **Nv.3 ≥ 75%**: sin rebote en meta). Si te comen esa ficha o corona la meta, tu nivel se recalcula.

<div align="center">
  <img src="docs/screenshots/horizontal/02-modos.png" alt="Modos de Juego Combinables" width="84%" /><br/>
  <sub><b>Configuración de Partida</b> — Modos combinables, meta de capturas configurable, habilidades D&D y Bots IA</sub>
</div>

---

## 🎨 Dale Vida a Tus Partidas: Tableros 100% Personalizables

¿Cansado de jugar siempre en el mismo tablero? Aquí **tú eres el creador del mundo**:

- **Tematiza cada reunión con tus amigos:** crea tableros con tus **personajes favoritos** (anime, videojuegos, películas, cómics), memes del grupo, equipos deportivos o estilos únicos para hacer cada partida irrepetible.
- **Taller Ensamblador por Partes:** sube tus imágenes paso a paso — *fondo general, casilla normal (se duplica ×56 automáticamente), portales secundarios (×4), Nexo central y las 4 bases* — con guías visuales en tiempo real para que todo quede perfectamente alineado.
- **Un clic y listo en 2D y 3D:** tu creación se proyecta automáticamente tanto en el tablero plano 2D como sobre el escenario 3D con luces, haces elementales y fichas reliquia. ¡Incluso puedes **descargar tu tablero en PNG** para compartirlo o subir cualquier imagen directa desde tu galería!
- **¿Prefieres un estilo limpio?** Alterna en cualquier momento al tablero **Arcano Vectorial** (sin personalizar) o a la edición clásica de **Héroes del Portal**.

<div align="center">
  <table>
    <tr>
      <td align="center" width="50%">
        <img src="docs/screenshots/horizontal/07-tablero-2d-vectorial.png" alt="Tablero 2D Arcano Vectorial" width="100%" /><br/>
        <sub><b>Tablero 2D Vectorial Limpio</b> — Estética arcana minimalista</sub>
      </td>
      <td align="center" width="50%">
        <img src="docs/screenshots/horizontal/08-tablero-3d-vectorial.png" alt="Tablero 3D Arcano Vectorial" width="100%" /><br/>
        <sub><b>Tablero 3D Vectorial Limpio</b> — Partículas, Nexo 3D y cámara orbital</sub>
      </td>
    </tr>
    <tr>
      <td align="center" width="50%">
        <img src="docs/screenshots/horizontal/03-tablero-2d.png" alt="Tablero 2D Personalizado" width="100%" /><br/>
        <sub><b>Tablero 2D Personalizado</b> — Con arte, personajes y estilos propios</sub>
      </td>
      <td align="center" width="50%">
        <img src="docs/screenshots/horizontal/04-tablero-3d.png" alt="Tablero 3D Personalizado" width="100%" /><br/>
        <sub><b>Tablero 3D Personalizado</b> — Tu diseño proyectado en 3D con Three.js</sub>
      </td>
    </tr>
    <tr>
      <td align="center" colspan="2">
        <img src="docs/screenshots/horizontal/05-taller-tableros.png" alt="Taller Ensamblador de Tableros" width="82%" /><br/>
        <sub><b>Taller Ensamblador de Tableros</b> — Sube tus piezas, previsualiza con guías en vivo y úsalo al instante</sub>
      </td>
    </tr>
  </table>
</div>

---

## 🪄 Modo TV + Vara Mágica y Cetro Táctil: ¿Cómo Funciona?

Convierte la sala de tu casa en una consola de mesa sin comprar controles extra. Solo abre el juego en tu **Smart TV o PC** en **Modo TV**, escanea el **código QR** con tu celular y elige cómo jugar:

1. **📡 Dos modalidades de sala:**
   - **Cada jugador con su teléfono:** cada amigo escanea el QR y controla únicamente su color en su turno.
   - **Un solo teléfono para todos:** pasan el mismo celular turno a turno (y también se puede controlar directamente desde la TV en todo momento).
2. **🎲 Lanza el dado agitando tu celular:** toca el botón **TIRAR** o simplemente **agita el teléfono** como si tuvieras el dado en la mano.
3. **🪄 Vara Mágica (Giroscopio estilo Wii):** apunta con tu celular hacia la pantalla de la TV y mueve la muñeca. Un algoritmo predictivo a **60 Hz** mueve el puntero mágico en tiempo real sobre el tablero gigante. Si se descalibra, un toque en **Centrar Vara** lo alinea al instante.
4. **📍 Cetro Táctil (Trackpad mágico):** si prefieres jugar recostado en el sillón, cambia con un toque a **Cetro Táctil** y desliza el dedo sobre la zona táctil amplia para mover el cursor con precisión milimétrica.
5. **✨ Botón Click gigante:** cuando el puntero esté sobre la ficha o casilla que quieres mover en la TV, presiona el botón dorado **Click** en la parte inferior y ¡listo!

<div align="center">
  <table>
    <tr>
      <td align="center" width="50%">
        <img src="docs/screenshots/vertical/06-varita-y-cetro.png" alt="Control Remoto: Vara Mágica y Cetro Táctil" width="260" /><br/>
        <sub><b>Control Remoto Móvil</b> — Dado arriba, selector Vara Mágica / Cetro Táctil y botón Click</sub>
      </td>
      <td align="center" width="50%">
        <img src="docs/screenshots/vertical/01-inicio.png" alt="Inicio Móvil PWA" width="260" /><br/>
        <sub><b>Experiencia Móvil & PWA</b> — Instalable en Android, iOS, Windows y macOS</sub>
      </td>
    </tr>
  </table>
</div>

---

## 🌟 Resumen de Características / Key Features

| Característica | Detalle |
| :--- | :--- |
| 🧊 **Cambio Instantáneo 2D ↔ 3D** | Alterna en plena partida con un botón (o tecla `3`) entre 2D y **Three.js 3D** con cámara Isométrica, Cenital y Cinemática. |
| 🌐 **Multijugador Online, Salas Públicas y Pausa** | Salas **Públicas o Privadas** sincronizadas con Socket.IO, selección libre de colores, traspaso de anfitrión, **Pausa / Guardar para después** entre sesiones y cambio en vivo entre Humano y Bot IA. |
| 🎵 **Audio RPG Estilo Zelda / FF** | Melodía relajada de ocarina en el menú y efectos sintetizados para dados, portales, capturas, escudos y victoria. |
| 🌍 **10 Idiomas + PWA Instalable** | Español, English, 日本語, Deutsch, Français, Português, Русский, 中文, Italiano y 한국어. Instalable sin tiendas de apps. |

---

## 🛠️ Stack Tecnológico / Tech Stack

- **Frontend:** Vite, Vanilla ES Modules, Three.js (3D + OrbitControls), Web Audio API, PWA (`manifest.json` + `sw.js`).
- **Backend Multijugador:** Node.js, Express, Socket.IO, QRCode.
- **Motor Compartido:** `shared/gameEngine.js` y `shared/boardData.js` (determinista, funciona tanto en servidor como offline).

---

## 🚀 Instalación y Ejecución Local / Quick Start

```bash
# 1. Clona el repositorio
git clone https://github.com/postlalon/Ludo-Heroes-of-the-Portal-No-Te-Enojes.git
cd Ludo-Heroes-of-the-Portal-No-Te-Enojes

# 2. Instala dependencias
npm install

# 3. Compila e inicia el servidor (Local + Red Wi-Fi para TV y teléfonos)
npm run build
npm start
```

Abre `http://localhost:3001` en tu PC o usa la dirección de **Red LAN** que imprime la consola para conectar tu Smart TV y teléfonos en el mismo Wi-Fi.

### 🎨 Fichas Personalizadas (Opcional)
Coloca tus imágenes PNG circulares en `public/assets/pawns/` con los nombres `morado.png`, `azul.png`, `verde.png` y `amarillo.png` para reemplazarlas automáticamente tanto en 2D como en 3D.

---

## ☁️ Despliegue en la Nube / Cloud Deployment

- **Servidor Multijugador (Render):** incluye `render.yaml` listo para desplegar en 1 clic como *Blueprint*.
- **Frontend Instantáneo (Netlify):** incluye `netlify.toml`. Configura la variable `VITE_SERVER_URL` apuntando a tu servicio de Render para carga en 0 segundos + multijugador en vivo.

---

## 🌍 About / Acerca del Proyecto (English & Español)

**Ludo — Heroes of the Portal (*No Te Enojes / Parchís 3D*)** is a free browser-based multiplayer board game combining classic Ludo/Parcheesi rules with tabletop RPG miniatures and party-game TV controls. Play instantly on desktop, mobile (PWA), or cast to a Smart TV and use your phone as a gyroscope Magic Wand or Touch Scepter.

- **Keywords / Búsquedas:** `No Te Enojes online gratis`, `Parchís 3D multijugador`, `Ludo 3D Three.js`, `Socket.IO multiplayer board game`, `D&D Ludo`, `Smart TV party game phone controller`, `PWA board game`, `GLB 3D miniatures`.

---

<div align="center">
  <p>Hecho con ✨ por <a href="https://eduardoherrero2026resumen.netlify.app"><strong>Eduardo Herrero (@postlalon)</strong></a> • Si te gustó el proyecto, ¡dale una ⭐ en GitHub!</p>
</div>

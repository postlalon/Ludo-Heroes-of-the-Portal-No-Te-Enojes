# 🎲 No Te Enojes 2.0 — Héroes del Portal

Versión renovada y multijugador del juego de Parchís **No Te Enojes (Héroes del Portal)** con tablero intercambiable **2D ↔ 3D (Three.js)**, **Multijugador Online**, y **Modo TV con control por teléfono**.

## ✨ Novedades
- **Cambio instantáneo 2D ↔ 3D**: Presiona el botón `🧊 Cambiar a 3D` (o la tecla `3`) en cualquier momento de la partida sin perder tu progreso. Incluye cámara orbital, 3 presets de cámara, fichas 3D esculpidas, portales animados y dado 3D.
- **Multijugador Online**: Crea una sala con código de 4 letras y juega desde distintos dispositivos con sincronización en tiempo real (Socket.IO).
- **Modo TV + Control con Teléfonos**:
  - **Cada jugador con su teléfono**: Escanea el código QR en la TV, elige tu color y tira tus dados y elige fichas desde tu celular.
  - **1 Teléfono para todos**: Un solo teléfono controla el turno activo de cada jugador en la TV ("Pasa el teléfono a...").
  - Soporta vibración háptica y opción de **agitar el teléfono para tirar el dado**.
- **Todas las reglas originales preservadas**: Portales y Nexo Central, barricadas de 3 fichas, penalización de triple 6, Modos **Épico** (6 habilidades), **Codicia** (con Banquete del Ganador), **Dominación** (11 capturas), **Progreso** (3 niveles y Escudo), y Bots (NPC).

## 🚀 Cómo ejecutar en tu PC / Red Wi-Fi (Gratis)

1. Instala dependencias (solo la primera vez):
   ```bash
   npm install
   ```
2. Inicia en modo desarrollo:
   ```bash
   npm run dev
   ```
   O compila y corre en modo producción (un solo puerto `3001`, ideal para TV y Wi-Fi):
   ```bash
   npm run build
   npm start
   ```
3. Abre la URL de **Red LAN** que aparece en la consola (ej. `http://192.168.1.X:3001`) en tu **TV o PC**, abre **Modo TV** y escanea el código QR desde los teléfonos conectados al mismo Wi-Fi.

## 🌐 Cómo subirlo GRATIS a Internet (para jugar a distancia)
1. Sube esta carpeta a un repositorio de GitHub.
2. Crea un **Web Service** gratuito en [Render.com](https://render.com) o [Railway](https://railway.app):
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm start`
3. ¡Listo! Render te dará una URL `https://tu-juego.onrender.com` y el código QR del Modo TV usará esa URL pública automáticamente.

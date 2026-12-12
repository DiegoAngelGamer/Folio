# Folio — Estudio de Cartas Coleccionables

**Folio** es un estudio interactivo de coleccionismo de cartas con renderizado 3D en tiempo real sobre WebGL/GLSL, apertura física de sobres, inspector 360°, álbum curado, taller de fusión, expediciones e intercambio 1 a 1 en vivo sin necesidad de cuentas ni inicio de sesión.

Creado, curado y desarrollado por **DAG**.

---

## Características principales

### 1. Motor óptico 3D con 21 acabados físicos y holográficos
Cada carta se renderiza en Three.js mediante shaders GLSL personalizados (`src/utils/cardShaderProgram.ts` y `src/utils/sharedShaderEngine.ts`), geometría biselada real y mapas auxiliares de relieve, barniz UV, tinta térmica y luminiscencia:

| Nivel de rareza | Acabados incluidos |
| --- | --- |
| **Estándar** (1–4) | Mate (`matte`), Satinado (`satin`), Brillante (`glossy`), Lino (`linen`) |
| **Especial** (5–8) | Bajo relieve (`debossed`), Relieve (`embossed`), Barniz selectivo (`spot-uv`), Estampado metálico (`metallic-foil`) |
| **Rara** (9–12) | Reverse Holo (`reverse-holo`), Holográfico estándar (`holo`), Refractor / Prizm (`refractor`), Cosmos Holo (`cosmos-holo`) |
| **Ultra Rara** (13–17) | Cracked Ice (`cracked-ice`), Luz negra / UV (`blacklight-uv`), Termocrómico (`thermochromic`), Brilla en la oscuridad (`glow-in-dark`), Texturizado (`etched`) |
| **Mítica** (18–21) | Starlight / Secret Rare (`starlight`), Troquelado con ventanas reales de acetato (`die-cut`), Ghost Rare / 3D (`ghost-rare`), Lenticular de 3 fases (`lenticular`) |

### 2. Apertura de sobres con rasgado táctil
- **8 tipos de sobres**: *Sobre Archivo*, *Sobre Galería*, *Sobre Égida*, *Sobre DDLC*, *Sobre Tribunal*, *Sobre Trazacaminos*, *Sobre Ado* y *Sobre Umamusume*, cada uno con su tabla de probabilidades y rareza mínima garantizada.
- **Ritual de apertura en 3D**: envoltorio metalizado con inclinación reactiva, banda de rasgado con resistencia física, ráfaga según la rareza máxima del sobre, pila deslizable carta por carta y resumen final.
- **Aparición secreta**: probabilidad de obtener el `Pirate Shop Access [ T O K E N ]` con reembolso íntegro del coste del sobre y celebración especial.

### 3. Inspector 360° de alta definición
- Órbita libre en 360°, inclinación con retorno elástico, volteo de 180° al reverso con certificado de serie y fecha de extracción, zoom hasta `6x`, desplazamiento panorámico, barrido automático 3D, soporte para **giroscopio** en móviles y modo pantalla completa.
- **Herramientas interactivas por acabado**:
  - **Luz UV** para revelar runas ocultas en cartas *Blacklight UV*.
  - **Calor táctil** y estela térmica continua sobre láminas *Termocrómicas*.
  - **Apagar luz** para activar la fosforescencia en *Glow-in-the-dark*.
  - **Selector de fases Lenticulares** (`←` / centro / `Flip →`) para explorar el cambio entrelazado de ilustración.
- **Sección de artista en cada carta**: muestra la autoría de la ilustración o diseño junto al enlace directo al perfil correspondiente.
- **Modo Comodín (21 rarezas)**: permite probar cualquiera de los 21 acabados sobre las cartas del catálogo visible.

### 4. Colección, Libro de Serie y Vitrina
- **153 cartas coleccionables** (+ **1 carta comodín**, **154 cartas en catálogo**) repartidas en **9 series**:
  - *Xenoblade Chronicles 2* (14 cartas)
  - *Xenoblade Chronicles 3* (12 cartas)
  - *Doki Doki Literature Club* (13 cartas)
  - *Ace Attorney* (18 cartas)
  - *Honkai: Star Rail* (24 cartas)
  - *Ado* (12 cartas)
  - *Umamusume: Pretty Derby* (38 cartas)
  - *Archivo Base* (21 cartas)
  - *Especial* (1 carta secreta)
- **Libro de Colección**: organización por series y subcategorías con rail lateral de navegación rápida, bloqueo automático de las mejores copias colocadas y recompensas de monedas al completar secciones o series enteras.
- **Vitrina de expositores**: hasta 6 espacios para exhibir cartas en fundas *Toploader* o *One-Touch*.
- **48 logros** con seguimiento en vivo y recompensas reclamables desde el panel de colección.

### 5. Mercado, Taller de Fusión y Expediciones
- **Recompensa diaria**: racha progresiva de 7 días con monedas y sobres de bonificación.
- **Mercado de repetidas**: venta rápida de copias sobrantes protegiendo al menos una copia de cada variante y todas las cartas fijadas en el álbum, la vitrina o una expedición activa.
- **Taller de Fusión Óptica**: combina 3 copias inferiores de una misma carta para forjar una instancia con su acabado insignia.
- **Escuadrón de Expedición**: **21 misiones** disponibles en un tablero rotativo cada 12 minutos, con validación de escuadrón, ruta táctica y bitácora de telemetría en vivo.

### 6. Intercambio 1 a 1 en tiempo real (sin registro)
- Salas privadas mediante códigos de **6 caracteres** sin cuentas ni inicio de sesión, sincronizadas por WebSocket (`/ws/trade`).
- Cada participante puede proponer hasta **5 cartas** por mesa; cualquier modificación reinicia automáticamente el estado de aceptación de ambos jugadores y el cierre final requiere confirmación mutua atómica.

### 7. Audio procedural, háptica y créditos completos
- Motor de audio en **Web Audio API** (`src/utils/soundEngine.ts` y `src/utils/soundPresets.ts`) con síntesis física diferenciada según los 21 acabados, las 5 rarezas, el rasgado del sobre, las fundas del álbum y la confirmación de intercambios.
- Respuesta háptica mediante *Web Vibration API* respetando `prefers-reduced-motion`.
- Modal de **Créditos** accesible desde la cabecera con reconocimiento a **DAG** y un buscador filtrable con las **155 contribuciones** y enlaces a los perfiles de los artistas.

---

## Stack tecnológico

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React
- **Gráficos 3D y Shaders**: Three.js + WebGL GLSL personalizado (`CardShaderProgram`, `SharedShaderEngine`, `Pack3DWrapperCanvas`)
- **Backend y Tiempo Real**: Express + `ws` (WebSocket para salas de intercambio y proxy seguro `/api/image-proxy` con caché LRU en memoria)
- **Persistencia**: Almacenamiento 100 % local en el navegador (`localStorage` y `sessionStorage`, sin base de datos ni login obligatorio)
- **Testing**: `node:test` ejecutado con `tsx`

---

## Estructura del proyecto

```text
.
├── index.html                        # Documento raíz, fuentes y metadatos OpenGraph
├── server.ts                         # Servidor Express + proxy de imágenes + WebSocket upgrade
├── server/
│   └── tradeRoomHub.ts               # Hub WebSocket en memoria para salas 1 a 1
├── scripts/
│   └── resolve-safebooru-artists.mjs # Utilidad CLI para resolver créditos de ilustraciones Safebooru
├── public/assets/aistudio/           # Recursos estáticos públicos activos
└── src/
    ├── App.tsx                       # Estado global, navegación, recompensas y vistas principales
    ├── index.css                     # Sistema visual táctico, modo oscuro y animaciones GPU
    ├── components/
    │   ├── AlbumAndShowcase.tsx      # Libro de colección por series y vitrina expositora
    │   ├── BookScrollRail.tsx        # Índice lateral de progreso del libro
    │   ├── CardArt.tsx               # Renderizado base 2D/SVG de cartas
    │   ├── CardInspectorModal.tsx    # Inspector 3D 360°, herramientas ópticas y modo Comodín
    │   ├── CardSvgFilters.tsx        # Filtros SVG auxiliares
    │   ├── CollectibleCard.tsx       # Tarjeta interactiva reutilizable con vista previa 3D
    │   ├── CollectionHub.tsx         # Inventario, filtros y panel de los 48 logros
    │   ├── CreditsModal.tsx          # Modal de créditos (DAG y 155 contribuciones)
    │   ├── DuplicateMarket.tsx       # Mercado de venta de cartas repetidas
    │   ├── ErrorBoundary.tsx         # Límite de errores de React
    │   ├── ExpeditionCenter.tsx      # Mapa de rutas, escuadrón y telemetría de expediciones
    │   ├── FusionForge.tsx           # Taller de fusión óptica 3-en-1
    │   ├── HoloShaderCanvas.tsx      # Lienzo WebGL interactivo para cartas individuales
    │   ├── Pack3DWrapperCanvas.tsx   # Sobre 3D metalizado interactivo
    │   ├── PackOpeningStage.tsx      # Escenario completo de apertura de sobres
    │   ├── PlasticSleeveSlot.tsx     # Fundas del libro con animación de inserción
    │   ├── TacticalUI.tsx            # Primitivas de interfaz (paneles biselados, botones, marcas)
    │   ├── TradeCenter.tsx           # Mesas de intercambio 1 a 1 en tiempo real
    │   └── Xenoblade3Frame.tsx      # Marcos temáticos especiales para cartas XC3
    ├── data/
    │   ├── catalog.ts                # Catálogo completo de cartas, series y logros
    │   └── finishes.ts               # Definición de los 21 acabados y los 8 sobres
    ├── hooks/
    │   ├── useIsMobileViewport.ts    # Detección reactiva de viewport móvil
    │   └── useTradeRoom.ts           # Cliente WebSocket con reconexión para salas de intercambio
    ├── services/
    │   └── storageService.ts         # Persistencia local de colección, álbum, vitrina, tema y alertas
    ├── types/
    │   └── cards.ts                  # Tipos TypeScript del dominio de cartas y colección
    └── utils/                        # Lógica pura desacoplada, física, shaders, audio y tests (*.test.ts)
```

---

## Instalación y desarrollo local

### Requisitos previos
- **Node.js** 20 o superior
- **npm**

### Puesta en marcha

1. Instala las dependencias:
   ```bash
   npm install
   ```

2. Inicia el servidor de desarrollo (sirve Express, WebSockets de intercambio, proxy `/api/image-proxy` y Vite en el puerto `3000`):
   ```bash
   npm run dev
   ```

3. Abre `http://localhost:3000` en tu navegador.

### Scripts disponibles

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Levanta el servidor de desarrollo con Express + Vite + WebSockets en el puerto `3000` |
| `npm run build` | Compila el bundle de producción en `dist/` |
| `npm run start` | Ejecuta el servidor Express en modo servidor (`node server.ts`) |
| `npm run lint` | Comprueba el tipado estricto de todo el proyecto con TypeScript (`tsc --noEmit`) |
| `npm run clean` | Elimina los artefactos compilados (`dist` y `server.js`) |
| `npm run resolve-artists` | Ejecuta el script CLI para inspeccionar artistas de URLs de Safebooru |

### Pruebas unitarias

Ejecuta la batería completa de pruebas (`node:test` sobre lógica de juego, libro, fusiones, expediciones, salas de intercambio, geometría 3D, texturas, física y preajustes acústicos):

```bash
npx --yes tsx --test src/utils/*.test.ts
```

---

## Variables de entorno y despliegue

Las variables opcionales se encuentran documentadas en `.env.example`:

- `PORT`: puerto HTTP del servidor Express (por defecto `3000`).
- `APP_URL`: URL pública donde se aloja la aplicación.
- `VITE_IMAGE_CORS_PROXY`: prefijo opcional de un proxy CORS propio (por ejemplo, un Cloudflare Worker) usado antes de los proxies públicos de imágenes cuando la aplicación se sirve como sitio estático (como GitHub Pages) sin backend Express.

> **Nota sobre despliegue**: El despliegue completo en Node/Express habilita tanto la caché local `/api/image-proxy` como el intercambio en tiempo real por WebSocket (`/ws/trade`). En alojamientos puramente estáticos, las ilustraciones externas utilizan la cadena de proxies CORS configurada en `src/utils/cardCanvasTexture.ts`.

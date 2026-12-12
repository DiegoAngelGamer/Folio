# Serie Doki Doki Literature Club (DDLC) y Sobre Dedicado

Incorpora la nueva serie **Doki Doki Literature Club** con 13 cartas ilustradas (club completo, versiones normales, versiones especiales y la categoría **Arte de sx4cide**), un nuevo **Sobre DDLC** dedicado con mezcla en sobres generales y la actualización del libro de colección, filtros y reglas de almacenamiento.

---

## Decisiones Confirmadas y Alcance

> [!IMPORTANT]
> Todas las decisiones clave han sido confirmadas en la fase de aclaración y se integran manteniendo intactas las series actuales (`Xenoblade Chronicles 2`, `Xenoblade Chronicles 3` y `Archivo Base`).

- **Organización en el Libro de Colección**: Se añade una nueva serie `Doki Doki Literature Club` dividida en tres subcategorías ordenadas: **Club de Literatura** (5 cartas: club completo y versiones normales), **Ediciones Especiales** (4 cartas: versiones "E") y **Arte de sx4cide** (4 cartas de las integrantes).
- **Formato Visual Híbrido**: Las 5 cartas normales (*Todo el club junto* + *Monika, Yuri, Natsuki, Sayori*) conservan el formato estándar con pie legible (título, acabado y número de serie). Las 4 versiones especiales ("E") y las 4 cartas de *Arte de sx4cide* usan formato puramente visual (`visualOnly`) sin texto superpuesto sobre la ilustración.
- **Obtención en Sobres**: Las 13 cartas entran en la mezcla general de los sobres existentes y se incorpora un cuarto sobre dedicado (**Sobre DDLC**) en la mesa de apertura con alta probabilidad de aparición para la serie.
- **Verificación**: Conforme a la indicación explícita, no se realizarán pruebas de visualización en navegador; la validación se limitará a compilación, linter y pruebas unitarias de lógica.

---

## 1. Catálogo y Estructura de la Serie

### Distribución de las 13 Cartas Nuevas

| Subcategoría | Cartas | Formato Visual | Nivel de Acabado Base |
| :--- | :--- | :--- | :--- |
| **01. Club de Literatura** | Todo el club junto, Monika, Yuri, Natsuki, Sayori | Estándar con pie legible | Especial / Rara (`metallic-foil`, `holo`, `refractor`, `cosmos-holo`, `spot-uv`) |
| **02. Ediciones Especiales** | Monika E, Yuri E, Natsuki E, Sayori E | Visual pura (`visualOnly`) | Ultra Rara / Mítica (`etched`, `blacklight-uv`, `cracked-ice`, `starlight`) |
| **03. Arte de sx4cide** | Monika, Yuri, Natsuki, Sayori (sx4cide) | Visual pura (`visualOnly`) | Ultra Rara / Mítica (`thermochromic`, `ghost-rare`, `starlight`, `lenticular`) |

- **Normalización de Recursos**: Las URLs externas de Safebooru se normalizan sin doble barra en ruta (`https://safebooru.org/images/...`) para asegurar su resolución a través de la tubería CORS existente en vista previa, libro y visor 360°.
- **Identidad Cromática por Personaje**: Cada integrante recibe su color de acento característico (verde esmeralda para Monika, violeta profundo para Yuri, rosa fucsia para Natsuki, azul cielo/coral para Sayori y carmesí rosado para la pieza grupal), además de temas de shader compatibles (`solar-light`, `void-violet`, `ruby-fire`, `aether-aqua`).

---

## 2. Experiencia de Usuario y Diseño Visual

### Mesa de Apertura y Sobre DDLC

- La parrilla de selección pasa de 3 a 4 columnas responsivas en escritorio (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`) para mostrar **Sobre Archivo**, **Sobre Galería**, **Sobre Égida** y el nuevo **Sobre DDLC** sin filas huérfanas.
- El **Sobre DDLC** adopta un acabado metálico rosa carmesí en el envoltorio 3D (`Pack3DWrapperCanvas`), con coste intermedio (220 monedas), 5 cartas selladas, garantía mínima de carta Rara (`order >= 9`) y alta probabilidad de extraer cartas de la serie DDLC.

### Libro de Colección y Filtros de Archivo

- **Navegación Rápida**: La barra superior del Libro de Colección suma accesos directos a `DDLC` y `Arte de sx4cide`, manteniendo el sistema de sobres plásticos, avisos `!` cuando hay cartas listas para colocar y recompensas en monedas por completar cada subcategoría y la serie completa.
- **Filtros en Colección e Inspector 360°**: Se añade la pestaña de filtro `DDLC` junto a `Xenoblade` y rarezas en el panel de colección, y las 13 nuevas cartas quedan disponibles en el selector de vista previa del Inspector Universal.

---

## 3. Decisiones Técnicas y Persistencia

- **Capacidad del Álbum en Firestore**: Con las 13 nuevas cartas, el catálogo total pasa de 44 a 57 piezas coleccionables. Se amplía el límite máximo de claves en `albumSlots` dentro de las reglas de seguridad de Firestore (de `45` a `120`) y se sincroniza el despliegue de reglas para evitar bloqueos al completar el libro con sesión iniciada.
- **Compatibilidad de Guardado**: Los perfiles existentes en `localStorage` o Firestore siguen siendo totalmente compatibles; las ranuras existentes permanecen intactas y los nuevos espacios del libro aparecen listos para completar.

---

## 4. Arquitectura de Integración

```
┌─────────────────────────────────────────────────────────────────────────┐
│                       Catálogo y Definiciones                           │
│  Serie DDLC (3 subcategorías · 13 cartas) + Sobre DDLC + Recompensas    │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │
        ┌───────────────────────┼───────────────────────┐
        ▼                       ▼                       ▼
┌───────────────┐     ┌───────────────────┐     ┌───────────────────────┐
│ Mesa de       │     │ Libro de Colección│     │ Colección e Inspector │
│ Apertura      │     │ y Vitrina 3D      │     │ 360° / Filtros        │
│ · Sobre DDLC  │     │ · 3 hojas nuevas  │     │ · Filtro "DDLC"       │
│ · Mezcla gral.│     │ · Recompensas     │     │ · Vista previa Comodín│
└───────┬───────┘     └─────────┬─────────┘     └───────────┬───────────┘
        │                       │                           │
        └───────────────────────┼───────────────────────────┘
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                Persistencia Local + Reglas Firestore                    │
│     Límite ampliado de albumSlots (<= 120) · Reglas verificadas         │
└─────────────────────────────────────────────────────────────────────────┘
```

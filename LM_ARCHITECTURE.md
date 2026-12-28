# LM_ARCHITECTURE.md

**Proyecto:** LM — Plataforma integral de teoría musical, acordes y armonía  
**Documento:** Arquitectura de Software  
**Versión:** 1.2  
**Estado:** Actualizado tras ETAPA 4.4 (24 de diciembre de 2026)

---

## 1. ARQUITECTURA ACTUAL (estado real verificado)

### 1.1. Estructura de carpetas

```
LM/
├── src/
│   ├── App.tsx                 # Router hash y orquestador de vistas
│   ├── main.tsx                # Punto de entrada React
│   ├── index.css               # Estilos base Tailwind
│   ├── types.ts                # Tipos de dominio musical y usuarios
│   ├── lib/
│   │   ├── core/
│   │   │   └── music-model/    # Modelo musical compartido (ETAPA 3)
│   │   │       ├── types.ts    # Tipos del modelo compartido
│   │   │       ├── index.ts    # Exportaciones públicas
│   │   │       ├── note.ts     # Utilidades de notas
│   │   │       ├── event.ts    # Utilidades de eventos
│   │   │       ├── time.ts     # Utilidades de tiempo musical
│   │   │       ├── voice.ts    # Utilidades de voces
│   │   │       ├── part.ts     # Utilidades de partes
│   │   │       ├── composition.ts  # Utilidades de composición
│   │   │       └── music-model.test.ts  # 49 pruebas unitarias
│   │   ├── harmony/            # Motor armónico (ETAPA 2)
│   │   │   ├── index.ts
│   │   │   ├── degrees.ts
│   │   │   ├── functions.ts
│   │   │   ├── cadences.ts
│   │   │   ├── secondary-dominants.ts
│   │   │   ├── borrowed-chords.ts
│   │   │   ├── modulation.ts
│   │   │   ├── analyzer.ts
│   │   │   └── harmony.test.ts  # 46 pruebas
│   │   ├── music.ts            # Motor musical independiente (ETAPA 1)
│   │   ├── music.test.ts       # Pruebas unitarias del motor (69 tests)
│   │   ├── music-notation/     # Motor de notación musical (ETAPAS 4.1–4.4)
│   │   │   ├── types.ts        # Tipos de dominio notacional
│   │   │   ├── rational.ts     # Aritmética racional exacta (ETAPA 4.3)
│   │   │   ├── durations.ts    # Duraciones y puntillos exactos (ETAPA 4.3)
│   │   │   ├── meter.ts        # Estructura métrica de compases (ETAPA 4.3)
│   │   │   ├── ties.ts         # Módulo A: ligaduras Tie/Slur (ETAPA 4.3)
│   │   │   ├── tuplets.ts      # Módulo B: grupos irregulares (ETAPA 4.3)
│   │   │   ├── syncopation.ts  # Módulo C: síncopas y contratiempos (ETAPA 4.3)
│   │   │   ├── grouping.ts     # Módulo D: agrupación rítmica (ETAPA 4.3)
│   │   │   ├── polyphony.ts    # Módulo E: voces independientes (ETAPA 4.3)
│   │   │   ├── validation.ts   # Módulo F: reglas de escritura (ETAPA 4.3)
│   │   │   ├── vexflow-adapter.ts  # Módulo G: traducción LM→VexFlow
│   │   │   ├── score.ts        # Estructura de partitura (ETAPA 4.1)
│   │   │   ├── rhythm.ts       # Ritmo y compatibilidad (ETAPA 4.1)
│   │   │   ├── engine.ts       # Utilidades de teoría musical
│   │   │   ├── score-document.ts  # Documento de partitura LM (ETAPA 4.4)
│   │   │   ├── score-renderer.ts  # Preparación/validación pura LM→VexFlow (ETAPA 4.4)
│   │   │   ├── score-cases.ts     # 10 casos musicales obligatorios (ETAPA 4.4)
│   │   │   ├── vexflow-engine.ts  # Motor VexFlow 5.12.0 real (ETAPA 4.4)
│   │   │   ├── index.ts        # Barrel público (versión 4.3.0)
│   │   │   ├── notation.test.ts            # 54 tests ETAPA 4.1
│   │   │   ├── vexflow-adapter.test.ts     # 13 tests ETAPA 4.2
│   │   │   ├── ties.test.ts                # 13 tests Módulo A
│   │   │   ├── tuplets.test.ts             # 15 tests Módulo B
│   │   │   ├── syncopation.test.ts         # 14 tests Módulo C
│   │   │   ├── grouping.test.ts            # 16 tests Módulo D
│   │   │   ├── polyphony.test.ts           # 13 tests Módulo E
│   │   │   ├── validation.test.ts          # 19 tests Módulo F
│   │   │   ├── advanced-integration.test.ts # 20 tests Módulo G + 9 casos
│   │   │   ├── score-cases.test.ts         # 24 tests fixtures LM ETAPA 4.4
│   │   │   ├── score-renderer.test.ts      # 39 tests preparación pura ETAPA 4.4
│   │   │   └── vexflow-render.test.ts      # 22 tests integración jsdom/VexFlow real
│   │   ├── core/music-model/   # Modelo musical compartido (ETAPA 3, 49 tests)
│   │   ├── harmony/            # Motor armónico (ETAPA 2, 46 tests)
│   │   ├── instruments/        # Piano (14), guitarra (14), bajo (8), percusión (20)
│   │   └── supabaseClient.ts   # Cliente Supabase y mapeos snake_case/camelCase
│   └── components/
│       ├── Header.tsx          # Navegación principal
│       ├── Footer.tsx          # Pie de página
│       ├── HomeView.tsx        # Página de inicio con demo del motor
│       ├── NotasIntervalosView.tsx   # Placeholder Módulo 1
│       ├── AcordesView.tsx     # Placeholder Módulo 2
│       ├── EscalasView.tsx     # Placeholder Módulo 3
│       ├── CirculoQuintasView.tsx    # Placeholder Módulo 4
│       ├── ProgresionesView.tsx      # Placeholder Módulo 5
│       ├── AnalizadorView.tsx        # Placeholder Módulo 6
│       ├── TranspositorView.tsx      # Placeholder Módulo 7
│       ├── EntrenamientoView.tsx     # Placeholder Módulo 8
│       ├── AcademiaView.tsx          # Placeholder Módulo 9
│       ├── PartiturasView.tsx        # Vista de 10 casos con VexFlow real (ETAPA 4.4)
│       ├── score/
│       │   └── ScoreView.tsx         # Componente React reutilizable de partitura (ETAPA 4.4)
│       ├── LoginView.tsx       # Placeholder autenticación
│       ├── RegistroView.tsx    # Placeholder registro
│       ├── PerfilView.tsx      # Placeholder perfil
│       └── ui/
│           └── Logo.tsx        # Logo de marca (SVG)
│   └── test/
│       └── setup.ts            # Shim canvas 2D para jsdom (sólo Vitest)
├── scripts/
│   └── browser-render-check.mjs  # Verificación en Chromium real + evidencias (ETAPA 4.4)
├── evidence/
│   └── etapa-4.4/              # 10 PNG + 10 SVG + partituras-full.png + browser-report.json
│   └── instruments/
│       ├── shared/             # Modelo de instrumentos compartido
│   │   │   ├── types.ts        # Tipos de instrumento, afinación, rango
│   │   │   ├── index.ts        # Exportaciones públicas
│   │   │   ├── instrument.ts   # Funciones de creación de instrumentos
│   │   │   └── tuning.ts       # Afinaciones estándar
│   │   ├── piano/              # Adaptador de piano (ETAPA 3)
│   │   │   ├── types.ts
│   │   │   ├── index.ts
│   │   │   ├── keyboard.ts
│   │   │   ├── piano.ts
│   │   │   └── piano.test.ts   # 14 pruebas
│   │   ├── guitar/             # Adaptador de guitarra (ETAPA 3)
│   │   │   ├── types.ts
│   │   │   ├── index.ts
│   │   │   ├── fretboard.ts
│   │   │   ├── guitar.ts
│   │   │   └── guitar.test.ts  # 14 pruebas
│   │   ├── bass/               # Adaptador de bajo (ETAPA 3)
│   │   │   ├── types.ts
│   │   │   ├── index.ts
│   │   │   └── bass.ts
│   │   │   └── bass.test.ts    # 8 pruebas
│   │   └── percussion/         # Adaptador de batería (ETAPA 3)
│   │       ├── types.ts
│   │       │   ├── index.ts
│   │       │   ├── kit.ts
│   │   │   ├── percussion.ts
│   │       │   └── percussion.test.ts  # 20 pruebas
├── supabase/
│   └── schema.sql              # Esquema SQL (users, progressions, exercise_results)
├── dist/                       # Build de producción
├── node_modules/               # Dependencias
├── package.json                # Dependencias y scripts
├── vite.config.ts              # Configuración Vite (base: /LM/)
├── tsconfig.json               # Configuración TypeScript
├── tsconfig.node.json          # Configuración TypeScript para Node
├── index.html                  # Punto de entrada HTML
├── .env.example                # Placeholder variables de entorno
├── .gitignore                  # Archivos ignorados por Git
└── README.md                   # Documentación básica
```

### 1.2. Stack tecnológico

| Capa | Tecnología | Versión | Propósito |
|------|-----------|---------|-----------|
| Frontend | React | 19.0.1 | Interfaz de usuario |
| Lenguaje | TypeScript | ~5.8.2 | Tipado estático |
| Build tool | Vite | 6.2.3 | Bundler y servidor de desarrollo |
| Estilos | Tailwind CSS | 4.1.14 | CSS utilitario (importado con `@import "tailwindcss"` en Tailwind v4) |
| Notación | VexFlow | ^5.12.0 (5.12.0 verificado) | Capa de renderizado SVG real (ETAPA 4.4) |
| Pruebas navegador | Playwright-core + Chromium | caché local (Chromium 156.0.8078.4) | Verificación gráfica real (`npm run test:browser`) |
| Pruebas DOM | jsdom | 26.0.0 | Pruebas unitarias/integración/React en Vitest |
| Audio | Tone.js | 14.8.49 | Síntesis y reproducción (instalado, no integrado) |
| Backend | Supabase | @supabase/supabase-js 2.110.3 | Base de datos, Auth, RLS |
| Base de datos | PostgreSQL | — | Almacenamiento de usuarios, progresiones, resultados |
| Pruebas | Vitest | 3.0.0 | Pruebas unitarias del motor musical |
| Tipos de Node | @types/node | 22.14.0 | Tipos para entorno Node |
| Animación | motion | 12.23.24 | Animaciones de UI |
| Iconos | lucide-react | 0.546.0 | Iconografía |
| Email | @emailjs/browser | 4.4.1 | Envío de emails (heredado, no usado en LM) |
| Servidor | express | 4.21.2 | Servidor Express (heredado, no usado en LM) |
| IA | @google/genai | 2.4.0 | SDK de Google GenAI (heredado, no usado en LM) |

### 1.3. Arquitectura de datos (base de datos local)

Tablas definidas en `supabase/schema.sql`:

- **users:** Perfiles de usuarios con nivel, membresía, acordes favoritos y progresiones guardadas.
- **progressions:** Progresiones armónicas guardadas por usuarios (JSONB para acordes).
- **exercise_results:** Resultados de ejercicios de entrenamiento auditivo.

Todas las tablas tienen RLS habilitado y políticas de acceso restringidas al propietario.

### 1.4. Arquitectura de navegación

Router basado en hash (`window.location.hash`) con 14 pantallas definidas en `Screen` type (incluye `partituras` desde ETAPA 4.4). Las vistas son componentes funcionales de React importados dinámicamente en `App.tsx`.

### 1.5. Motor musical actual

Ubicado en `src/lib/music.ts`, independiente de React. Proporciona:

- Sistema de notas con contexto tonal y enarmonía contextual.
- Cálculo de intervalos simples.
- Construcción de 16 tipos de escala y 16 tipos de acorde.
- Armonización básica de escalas.
- Transposición de notas, acordes y tonalidades.

### 1.6. Motor de notación musical y renderizado (ETAPAS 4.1–4.4)

Ubicado en `src/lib/music-notation/`, independiente de React y sin dependencias
circulares. VexFlow v5.12.0 es únicamente capa de renderizado; el modelo LM es
la fuente de verdad.

Flujo:

```
Modelo musical compartido (ETAPA 3)
→ Modelo notacional LM (types, score, rhythm)
→ Motor avanzado (rational, durations, meter, ties, tuplets, syncopation,
  grouping, polyphony, validation)
→ Adaptador LM→VexFlow estructural (vexflow-adapter)
→ Documento de partitura LM (score-document)
→ Preparación/validación pura (score-renderer, sin VexFlow ni React)
→ Motor VexFlow 5.12.0 real (vexflow-engine: SVG atómico)
→ Componente React reutilizable (ScoreView) → vista Partituras (10 casos)
```

Módulos ETAPA 4.4 (renderizado real):

- **Documento** (`score-document.ts`): `ScoreDocument` multi-pentagrama/voz,
  layout (`width`, `measuresPerSystem`, `padding`, `staffGap`, `systemGap`,
  `showMeasureNumbers`), `createScoreDocumentFromStaffs` desde `Staff` LM.
- **Preparación pura** (`score-renderer.ts`):
  - mapeos canónicos de clave, armadura, compás, clave de silencios y
    articulaciones;
  - layout determinista con `bottomPadding: 48` (evita recorte de plicas
    descendentes/líneas adicionales);
  - resolución de figuras/puntillos (exacta o error controlado), tuplets,
    beams desde la agrupación LM, ties, slurs, dinámicas (`textdynamics` o
    `annotation` con aviso) y articulaciones;
  - errores con código estable (`ScoreRenderErrorCode`) y avisos no bloqueantes
    (`ScoreRenderWarningCode`); preserva identidad escrita (`Eb4 ≠ D#4`).
- **Motor VexFlow** (`vexflow-engine.ts`): único importador de `vexflow`;
  `verifyVexFlowApi`/`assertVexFlowApi` (versión exacta 5.12.0, constructores,
  métodos y constantes), `VexFlowScoreEngine` (`mount`, `render`,
  `renderPrepared`, `dispose`), `renderScoreDocument`, render atómico en
  staging, atributos `data-score-*` y SVG real con `viewBox`, `role="img"` y
  estilos.
- **10 casos obligatorios** (`score-cases.ts`): Do mayor, Do menor (preserva
  `Eb`), Fa mayor, Sol menor armónica, Piano (Sol+Fa), Tresillo 3:2, Quintillo
  5:4, Síncopa con ligaduras/posiciones, Polifonía 2 voces y Ligadura entre
  compases; construidos sólo con builders LM reales.
- **React** (`src/components/score/ScoreView.tsx`,
  `src/components/PartiturasView.tsx`): componente reutilizable sin lógica
  musical que monta/actualiza/libera el motor, evita dobles renders en
  StrictMode y muestra errores con `role="alert"`. Vista `#partituras` con los
  10 casos (sin editor ni audio).
- **Verificación en navegador real** (`scripts/browser-render-check.mjs`,
  `npm run test:browser`): Playwright-core/Chromium en caché, build + preview,
  comprueba SVG real, fuentes, geometría, contención, ausencia de errores
  JS/consola/peticiones fallidas/HTTP≥400 y guarda evidencias en
  `evidence/etapa-4.4/`.

Documentación asociada: `LM_ADVANCED_NOTATION_SPEC.md`,
`LM_VEXFLOW_RENDERING_ENGINE_SPEC.md`, `LM_SCORE_RENDERING_SPEC.md`,
`LM_RHYTHMIC_GROUPING_SPEC.md`, `LM_TUPLET_ENGINE_SPEC.md`,
`LM_PHASE_04_3_REPORT.md` y `LM_PHASE_04_4_REPORT.md`.

Módulos ETAPA 4.3:

- **A — Ligaduras** (`ties.ts`): Tie vs Slur, identidad escrita `Eb4 ≠ D#4`,
  cruces de compás, acordes por `pitchIndex`, validación de slur y anidamiento.
- **B — Tuplets** (`tuplets.ts`, `durations.ts`, `rational.ts`): dosillos,
  tresillos, cuatrillo, quintillos, seisillos, septillos y personalizados con
  aritmética racional exacta y puntillos.
- **C — Síncopas** (`syncopation.ts`, `meter.ts`): cadenas ligadas, síncopa
  frente a contratiempo, acentos métricos vs musicales, baseline del compás.
- **D — Agrupación rítmica** (`grouping.ts`, `meter.ts`): 2/4, 3/4, 4/4, 6/8,
  9/8, 12/8, 5/8 (default `[3,2]`), 7/8 (default `[2,2,3]`) con agrupación
  configurable.
- **E — Polifonía** (`polyphony.ts`): voces independientes, plicas, conflictos
  internos, cruces entre voces, validación polifónica y fusión condicional.
- **F — Reglas de escritura** (`validation.ts`): severidades
  `error | warning | editorial | preference` y códigos para duraciones,
  tuplets, ties, slurs, beams, voces y ortografía.
- **G — Integración VexFlow** (`vexflow-adapter.ts`): traducción de eventos,
  tuplets, ties, slurs, beams, voces, medidas y pentagramas conservando la
  identidad escrita (`eb/4`, `f#/4`). Se conservan las funciones de ETAPA 4.2.

Documentación asociada: `LM_ADVANCED_NOTATION_SPEC.md`,
`LM_RHYTHMIC_GROUPING_SPEC.md`, `LM_TUPLET_ENGINE_SPEC.md` y
`LM_PHASE_04_3_REPORT.md`.

---

## 2. ARQUITECTURA OBJETIVO (según Prompt Maestro v2.0)

### 2.1. Estructura de carpetas propuesta

```
src/
  core/
    music/
      notes/          # Sistema de notas, enarmonía, frecuencias
      intervals/      # Cálculo de intervalos simples y compuestos
      scales/         # Catálogo de escalas y fórmulas interválicas
      chords/         # Construcción de acordes, inversiones, voicings
      keys/           # Tonalidades, armaduras, grados
      harmony/        # Funciones armónicas, cadencias, análisis
      transposition/  # Transposición de notas, acordes, progresiones
      theory/         # Reglas teóricas, contrapunto, rearmonización

    notation/
      staff/          # Pentagrama, claves, armaduras
      clefs/          # Sol, fa, do
      rhythm/         # Figuras, silencios, compases
      export/         # MusicXML, exportación de partituras

    analysis/
      harmonic-analysis/  # Identificación de acordes, tonalidades
      voice-leading/      # Conducción de voces
      modulation/         # Modulaciones, intercambio modal

  instruments/
    piano/          # Teclado interactivo, octavas, digitaciones
    guitar/         # Diapasón, cuerdas, afinaciones, cejillas
    bass/           # Diapasón, afinaciones, líneas de bajo
    drums/          # Kit interactivo, patrones rítmicos
    adapters/       # Adaptadores extensibles (violín, vientos, etc.)

  audio/
    engine/         # Motor de audio principal (Tone.js + Web Audio API)
    synthesis/      # Síntesis de sonido
    samples/        # Muestras de instrumentos reales
    instruments/    # Instrumentos de audio (piano, guitarra, etc.)
    transport/      # Reproducción, pausa, repetición, metrónomo
    effects/        # Efectos de audio (reverberación, ecualización)
    midi/           # Soporte MIDI, importación/exportación

  features/
    chord-explorer/         # Módulo 2
    scale-explorer/         # Módulo 3
    circle-of-fifths/       # Módulo 4
    progression-builder/    # Módulo 5
    harmonic-analyzer/      # Módulo 6
    ear-training/           # Módulo 8

  components/       # Componentes UI compartidos
  services/         # Servicios de Supabase, API externa
  hooks/            # Custom hooks de React
  types/            # Tipos de dominio compartidos
  tests/            # Pruebas unitarias e integración
```

### 2.2. Separación de responsabilidades

| Capa | Responsabilidad | Ejemplo |
|------|----------------|---------|
| Motor musical (`core/music`) | Única fuente de verdad para cálculos musicales | `buildChord('C', 'minor')` → `C – Eb – G` |
| Notación (`core/notation`) | Representación gráfica de música | Pentagrama, claves, figuras |
| Análisis (`core/analysis`) | Análisis armónico y de progresiones | Detectar cadencias, funciones tonales |
| Instrumentos (`instruments/`) | Visualizadores instrumentales | Piano, guitarra, bajo, pentagrama |
| Audio (`audio/`) | Reproducción sonora | Tone.js, muestras, sintetizadores |
| Características (`features/`) | Interfaces de usuario por módulo | Explorador de acordes, círculo de quintas |
| Servicios (`services/`) | Integración externa | Supabase Auth, base de datos |

### 2.3. Flujo de datos (ejemplo: construir Do mayor)

1. Usuario construye Do mayor en la interfaz.
2. El dominio musical genera `C – E – G`.
3. El piano identifica las teclas correspondientes.
4. La guitarra calcula posiciones ejecutables en el diapasón.
5. El bajo calcula posibilidades en su registro.
6. El pentagrama genera la escritura correcta con armadura de Do mayor.
7. El motor de audio reproduce el acorde.

Cambiar la tonalidad actualiza todas las representaciones compatibles.

---

## 3. BRECHAS ENTRE ARQUITECTURA ACTUAL Y OBJETIVA

| Dimensión | Actual | Objetivo | Brecha |
|-----------|--------|----------|--------|
| Estructura de carpetas | Plana (`src/lib/`, `src/components/`) | Modular (`src/core/`, `src/instruments/`, `src/audio/`, etc.) | Alta |
| Motor musical | Notas, intervalos, escalas, acordes, transposición | + Frecuencias, afinaciones, intervalos compuestos, armonía, análisis | Alta |
| Motor de audio | No integrado (Tone.js instalado, no usado) | Tone.js + Web Audio API + muestras + sintetizadores | Alta |
| Motor de notación | Modelo notacional + motor avanzado + adaptador + renderizador real VexFlow 5.12.0 + componente React (ETAPAS 4.1–4.4) | Pentagrama, claves, figuras, MusicXML | Baja/Media (falta MusicXML, paginación automática y editor visual) |
| Motor instrumental | No implementado | Piano, guitarra, bajo, batería, adaptadores | Alta |
| Armonía y análisis | No implementado | Funciones tonales, cadencias, dominantes secundarias | Alta |
| Base de datos | 3 tablas | + Cursos, lecciones, progreso, colecciones, proyectos | Media |
| Autenticación | Cliente preparado, UI deshabilitada | Supabase Auth conectado a UI | Alta |
| Módulo 10 (Biblioteca) | Parcialmente en `users` | Módulo completo con colecciones y proyectos | Media |

---

## 4. PRINCIPIOS ARQUITECTÓNICOS

1. **Única fuente de verdad:** El motor musical es la única fuente de cálculos musicales. No se duplica lógica en adaptadores ni componentes.
2. **Independencia del motor:** El motor musical no depende de React ni de componentes visuales.
3. **Separación audio/dominio:** El motor de audio es independiente del motor musical. Tone.js es una herramienta auxiliar, no propietaria de la lógica central.
4. **Notación independiente:** El motor de notación es independiente del motor de audio.
5. **Seguridad por defecto:** RLS en todas las tablas, nunca confiar solo en el frontend, no exponer secretos en el cliente.
6. **Arquitectura extensible:** Estructura preparada para nuevos instrumentos, escalas, acordes y funcionalidades futuras.

---

## 5. ESTADO DE IMPLEMENTACIÓN Y PRUEBAS (ETAPA 4.4)

### 5.1. Estado actual verificado

- **Motor de notación:** ETAPAS 4.1, 4.2 y 4.3 implementadas; versión pública
  `NOTATION_LIBRARY_VERSION = '4.3.0'` (sin cambios).
- **Renderizado real:** ETAPA 4.4 implementada; versión del motor
  `VEXFLOW_RENDERING_ENGINE_VERSION = '4.4.0'` y VexFlow esperado/verificado
  `5.12.0`.
- **TypeScript:** `strict: true`, `noUnusedLocals`, `noUnusedParameters`,
  `noFallthroughCasesInSwitch`; sin `any` en `src/lib/music-notation/`.
- **Dependencias:** VexFlow `^5.12.0` (MIT) añadido en `package.json` como capa
  de renderizado; script `test:browser` añadido; sin otras dependencias nuevas
  de runtime.
- **Lógica musical:** toda en módulos TypeScript puros; `ScoreView`/`PartiturasView`
  no contienen reglas musicales. Sólo `vexflow-engine.ts` importa VexFlow.
- **Navegador real:** `npm run test:browser` valida la app construida en
  Chromium real y guarda evidencias en `evidence/etapa-4.4/`.

### 5.2. Pruebas automatizadas

```
npm test             → 20 archivos, 490 tests aprobados (EXIT=0)
npm run lint         → tsc --noEmit limpio (sin errores ni advertencias)
npm run build        → vite build exitoso (264 módulos; JS ~2.018 MB, gzip ~960 kB;
                       aviso no bloqueante de chunk > 500 kB)
npm run test:browser → 10/10 casos OK en Chromium 156.0.8078.4; 0 errores de
                       consola/página/peticiones fallidas/HTTP≥400; sin overflow
```

Distribución por área:

| Área | Archivos de prueba | Tests |
|---|---:|---:|
| Motor musical ETAPA 1 (`music.test.ts`) | 1 | 69 |
| Armonía ETAPA 2 (`harmony.test.ts`) | 1 | 46 |
| Modelo musical ETAPA 3 (`music-model.test.ts`) | 1 | 49 |
| Instrumentos ETAPA 3 (piano, guitarra, bajo, percusión) | 4 | 56 |
| Notación ETAPA 4.1 (`notation.test.ts`) | 1 | 54 |
| Adaptador VexFlow ETAPA 4.2 (`vexflow-adapter.test.ts`) | 1 | 13 |
| Módulos A–F ETAPA 4.3 (ties, tuplets, syncopation, grouping, polyphony, validation) | 6 | 90 |
| Integración G + 9 casos + identidad + compatibilidad (`advanced-integration.test.ts`) | 1 | 20 |
| Etapa 4.4 — fixtures LM (`score-cases.test.ts`) | 1 | 24 |
| Etapa 4.4 — preparación pura (`score-renderer.test.ts`) | 1 | 39 |
| Etapa 4.4 — integración jsdom/VexFlow real (`vexflow-render.test.ts`) | 1 | 22 |
| Etapa 4.4 — React (`ScoreView.test.tsx`) | 1 | 8 |
| **Total** | **20** | **490** |

Validación en navegador real (por caso, `browser-report.json`): 41–47 checks por
caso (429 en total), fuentes Bravura/Academico cargadas, SVG real con `vf-*`,
contención de paths/textos dentro del `viewBox`, pentagramas múltiples,
navegación `#partituras` con 11 botones de header y 10 artículos, header 77 px
sin overflow horizontal a 1280 px. Evidencias: `evidence/etapa-4.4/caso-1.png`
… `caso-10.png`, `svg/caso-1.svg` … `caso-10.svg`,
`partituras-full.png` y `browser-report.json`.

### 5.3. Deuda técnica y límites conocidos

- **jsdom:** no implementa canvas 2D; el shim `src/test/setup.ts` (sólo Vitest)
  aproxima `measureText`. En jsdom se valida estructura SVG real de VexFlow,
  no fidelidad visual; la geometría/fuentes se validan en Chromium real.
- **Navegador real:** el `getBBox()` de `<text>` con fuentes musicales
  Bravura/Academico devuelve cajas infladas (~160 px de alto para 30 pt); la
  contención de textos se valida con `x`/`y` + `getComputedTextLength()` y la
  de paths con `getBBox()`.
- **Bundle:** VexFlow 5.12.0 deja el JS de producción en ~2.018 MB (gzip
  ~960 kB), con aviso de Vite de chunk > 500 kB; no se aplicó code-splitting.
- **Música:** tuplets con miembros mixtos dentro de un mismo grupo y análisis
  de síncopas en cadenas ligadas con reinicio de `startBeat` siguen como
  ampliaciones futuras; los tuplets deben vivir completos en un compás/voz.
- **Renderizado:** un único SVG por documento; sin paginación automática ni
  saltos de página. Ties/slurs que cruzan de sistema se omiten con aviso.
  Dinámicas en voces con tuplets o texto no soportado se dibujan como
  anotación con aviso. Marcas de tempo/ensayo/beam/dot declaradas como
  `markings` se avisan como no soportadas (beams y puntillos se derivan de
  campos estructurales).
- **Fuera de alcance (no iniciado):** MusicXML, audio/MIDI, Supabase, editor
  visual completo, ETAPAS 4.5/4.6/5. Sin commits ni push.

Para detalle completo, ver `LM_PHASE_04_4_REPORT.md` y
`LM_PHASE_04_3_REPORT.md`.

---

## 6. ETAPA 4.5 — Motor MusicXML Independiente (2026-12-27)

### 6.1. Ubicación e independencia

- **Ubicación**: `src/lib/music-xml/` — módulo totalmente independiente de React, VexFlow y la interfaz de usuario.
- **Fuente de verdad**: `ScoreDocument` (ETAPA 4.4) sigue siendo la única fuente de verdad musical.
- **Sin dependencias nuevas**: Sólo `DOMParser` nativo (`'application/xml'`), sin librerías XML ni ZIP externas.
- **Versión**: `MUSICXML_ENGINE_VERSION = '4.5.0'`, `NOTATION_LIBRARY_VERSION = '4.3.0'` (preservado), `VEXFLOW_RENDERING_ENGINE_VERSION = '4.4.0'` (preservado).

### 6.2. Módulos ETAPA 4.5 añadidos

| Módulo | Archivos clave | Propósito |
|--------|----------------|-----------|
| **Tipos y contratos** (`types.ts`) | `MusicXmlLimits`, `MusicXmlErrorCode`, `MusicXmlWarningCode`, tipos de metadata, `ScoreComparisonResult` | Contratos formales y límites de seguridad |
| **Saneado y seguridad** (`security.ts`) | `sanitizeXmlInput`, `resolveLimits`, `assertDomWithinLimits` | Rechazo de entradas hostiles (ENTITY, DTD externa, PIs, ZIP, caracteres de control) |
| **Parser** (`parser.ts`) | `parseMusicXml`, `ParsedMusicXml`, `countRawNotes` | Parsing raw MusicXML → AST con features no soportadas |
| **Normalización** (`normalize.ts`) | `normalizeMusicXml`, `MusicXmlWarningCollector` | AST normalizada → preparación para conversión LM |
| **Importación LM** (`to-lm.ts`) | `importNormalizedMusicXml`, `importNormalizedMusicXmlWithOptions` | Normalized → `ScoreDocument` con metadatos de partes/instrumentos |
| **Exportación LM** (`from-lm.ts`) | `exportScoreDocumentToMusicXml`, `validateScoreDocumentForMusicXmlExport` | `ScoreDocument` → modelo de serialización → XML MusicXML |
| **Serializador** (`serializer.ts`) | `serializeMusicXmlExport`, `escapeXmlText`, `escapeXmlAttribute`, modelos `XmlExport*` | Escritura de XML MusicXML puro con DOCTYPE estándar |
| **Comparación** (`comparison.ts`) | `compareScoreDocuments` | Equivalencia musical/estructural entre two ScoreDocument |
| **Validación** (`validation.ts`) | `validateScoreDocumentForMusicXmlExport` | Pre-exportación de validación del documento LM |
| **API pública** (`index.ts`) | `importMusicXml`, `exportMusicXml`, `compareScoreDocuments`, tipos completos | Punto de entrada para consumidores |
| **Tests** (`music-xml.test.ts`) | 70 tests | Importación, exportación, round-trip, seguridad, fixtures |

### 6.3. Flujos principales

#### Flujo de importación

```
Archivo MusicXML (.musicxml/.xml)
    ↓ sanitizeXmlInput (security.ts: ENTITY, DTD, PI, ZIP, chars, límites)
    DOMParser → DOM estructural
    ↓ parseMusicXml (parser.ts)
RawMusicXmlScore (AST con unsupportedFeatures)
    ↓ normalizeMusicXml (normalize.ts)
NormalizedMusicXmlScore (conteo, warnings, limits ok)
    ↓ importNormalizedMusicXml (to-lm.ts)
ScoreDocument (metadatos partes/instrumentos en MusicXmlDocumentMetadata)
    ↓ prepareScoreRender (music-notation/ score-renderer.ts)
Resultado renderizable con VexFlow 4.4 (writtenIdentities, counts, warnings)
```

#### Flujo de exportación

```
ScoreDocument
    ↓ validateScoreDocumentForMusicXmlExport (validation.ts)
    ↓ exportScoreDocumentToMusicXml (from-lm.ts)
XmlExportModel (modelo puro, sin lógica musical, sólo serialización)
    ↓ serializeMusicXmlExport (serializer.ts)
Cadena XML MusicXML con DOCTYPE estándar
    ↓ (opcional) parseMusicXml (parser.ts) → verificar que se parsea limpio
```

#### Flujo de comparación

```
ScoreDocument a
    ↓ canonicalizeScore (comparison.ts)
Descriptores canonicos (pentagramas, compases, voces, events, ties, slurLinks)
    ↓ comparable a
ScoreDocument b
    ↓ canonicalizeScore (comparison.ts)
    ↓ compareScoreDocuments
ScoreComparisonResult { equivalent: boolean, differences: string[] }
```

### 6.4. Limitaciones documentadas

1. **`score-timewise` no soportado**: error controlado `UNSUPPORTED_SCORETIMEWISE`
2. **Layout no exportado**: propiedades de layout (width, measuresPerSystem, staff positions) se documentan con `hasUnsupportedLoss: true` pero no aparecen en el XML exportado
3. **Repeats/Endings/Señal/COda**: se declaran pérdidas en `unsupportedFeatures` y `hasUnsupportedLoss`; no hay mapping directo a barlines LM
4. **Símbolos de acordes**: no se exportan; `CHORD_SYMBOL_NOT_EXPORTED`
5. **Visualización de voces**: labels de voz no se exportan; `VOICE_DISPLAY_NOT_EXPORTED`
6. **Microtonalidad**: alter > 1 o fracciones no estándar → `UNSUPPORTED_ALTERATION`
7. **Tuplas inhomogéneas**: miembros de duraciones diferentes → `UNSUPPORTED_TUPLET`

### 6.5. Integración con la app React

- `ScoreView` recibe `ScoreDocument` ya construido (no importa MusicXML directamente)
- `importMusicXml` se invoca desde handlers de archivo (onChange, etc.)
- Resultado `document` se pasa a `ScoreView` para renderizado VexFlow 4.4
- `prepareScoreRender(document)` devuelve `{writtenIdentities, counts, measures, warnings, limitations}` (sin `.success`)
- Las advertencias `hasUnsupportedLoss` y `unsupportedFeatures` informan al usuario sobre características perdidas
- Flujo completado: `Archivo MusicXML → importMusicXml → document → ScoreView → SVG VexFlow real`

### 6.6. Documentación generada ETAPA 4.5

1. ✅ `LM_MUSICXML_ENGINE_SPEC.md` — Especificación completa del motor MusicXML LM 4.5
2. ✅ `LM_MUSICXML_COMPATIBILITY.md` — Matriz de compatibilidad características↔LM
3. ✅ `LM_PHASE_04_5_REPORT.md` — Informe final de la ETAPA 4.5 con clasificación APTA
4. ✅ `LM_ARCHITECTURE.md` — Actualizado con módulo 4.5, flujos, límites y compatibilidad real probada

### 6.7. Recursos creados nuevos

- `src/lib/music-xml/types.ts` (actualizado con tipos ETAPA 4.5)
- `src/lib/music-xml/security.ts` (actualizado con saneado ETAPA 4.5)
- `src/lib/music-xml/parser.ts` (parser completo ETAPA 4.5)
- `src/lib/music-xml/normalize.ts` (normalización ETAPA 4.5 con divisions persistente)
- `src/lib/music-xml/to-lm.ts` (importación LM ETAPA 4.5)
- `src/lib/music-xml/from-lm.ts` (exportación LM ETAPA 4.5)
- `src/lib/music-xml/serializer.ts` (serializador ETAPA 4.5 con mapeo <type>)
- `src/lib/music-xml/comparison.ts` (comparación ETAPA 4.5 staffIndex + silencios)
- `src/lib/music-xml/validation.ts` (validación ETAPA 4.5)
- `src/lib/music-xml/index.ts` (API pública ETAPA 4.5)
- `src/lib/music-xml/music-xml.test.ts` (70 tests ETAPA 4.5)
- `src/lib/music-xml/fixtures/` (16 fixtures: 15 .musicxml/.xml + 1 .mxl rechazado)
- `LM_MUSICXML_ENGINE_SPEC.md` (especificación técnica)
- `LM_MUSICXML_COMPATIBILITY.md` (matriz de compatibilidad)
- `LM_PHASE_04_5_REPORT.md` (informe final)

### 6.8. Estado de validación

```
npm run lint        → tsc --noEmit (TypeScript strict limpio, sin errores)
npm run test        → vitest run (70/70 tests en music-xml.test.ts APROBADOS)
npm run build       → vite build (successful, 264 módulos)
```

Distribución de tests ETAPA 4.5 en `music-xml.test.ts`:

| Área | Tests |
|---|---:|
| Versión y fixtures | 6 |
| Importación (fixtures 01-15) | 15 |
| Exportación LM → MusicXML | 9 |
| Round-trip musical/estructural | 20 |
| Seguridad | 12 |
| Comparación (incluida en round-trip) | incluidos |
| **Total** | **70** |
```

---

**FIN DEL DOCUMENTO DE ARQUITECTURA**

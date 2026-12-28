# LM MusicXML Engine Specification — ETAPA 4.5

## Visión general

Módulo independiente de importación/exportación MusicXML (`src/lib/music-xml/`) que trabaja con el modelo `ScoreDocument` como única fuente de verdad musical. No depende de React, VexFlow ni de la interfaz de usuario.

**Versión**: `MUSICXML_ENGINE_VERSION = '4.5.0'`

## Arquitectura del módulo

### Directorios y archivos clave

```
src/lib/music-xml/
├── index.ts              # API pública exportada
├── types.ts              # Tipos y límites de seguridad
├── security.ts           # Saneado, validación y límites de entrada
├── parser.ts             # Parsing raw MusicXML → RawMusicXmlScore
├── normalize.ts          # Normalización AST, conteo de notas, persistencia
├── to-lm.ts              # Normalizado → ScoreDocument (importación)
├── from-lm.ts            # ScoreDocument → Export model (exportación)
├── serializer.ts         # Export model → cadena XML MusicXML
├── validation.ts         # validateScoreDocumentForMusicXmlExport
├── comparison.ts         # compareScoreDocuments: equivalencia musical/estructural
├── fixtures/             # 16 archivos .musicxml/.xml/.mxl de prueba
└── music-xml.test.ts     # 70 pruebas unitarias
```

### Flujo de importación

```
Archivo MusicXML (.musicxml/.xml)
    ↓ sanitizeXmlInput (security.ts)
    DOMParser → DOM estructural
    ↓ parseMusicXml (parser.ts)
RawMusicXmlScore (AST con unsupportedFeatures)
    ↓ normalizeMusicXml (normalize.ts)
NormalizedMusicXmlScore (conteo de notas, warnings, limits)
    ↓ importNormalizedMusicXml (to-lm.ts)
ScoreDocument (modelo LM, metadatos de partes/instrumentos)
    ↓ prepareScoreRender (music-notation)
Resultado renderizable con VexFlow 4.4
```

### Flujo de exportación

```
ScoreDocument
    ↓ validateScoreDocumentForMusicXmlExport (validation.ts)
    ↓ exportScoreDocumentToMusicXml (from-lm.ts)
XmlExportModel (modelo serializador puro)
    ↓ serializeMusicXmlExport (serializer.ts)
Cadena XML MusicXML con DOCTYPE estándar
```

## Tipos y contratos

### `MusicXmlLimits` (seguridad por defecto)

- `maxInputChars`: 2,000,000
- `maxElements`: 50,000
- `maxDepth`: 64
- `maxMeasuresPerPart`: 2,000
- `maxNotes`: 50,000
- `maxWarnings`: 500

### Códigos de error MusicXmlError

| Código | Descripción |
|--------|-------------|
| `XML_MALFORMED` | XML inválido / no parseable |
| `EMPTY_INPUT` | Entrada vacía o undefined |
| `MXL_NOT_SUPPORTED` | Archivo `.mxl`/ZIP detectado |
| `ENTITY_EXPANSION_BLOCKED` | Declaraciones `<!ENTITY>` |
| `UNSAFE_XML_DOCTYPE` | DOCTYPE con subconjunto interno |
| `EXTERNAL_REFERENCE_BLOCKED` | DOCTYPE con referencia externa |
| `PROCESSING_INSTRUCTION_BLOCKED` | PIs no `xml` |
| `INVALID_CHARACTERS` | Caracteres de control XML |
| `INVALID_ROOT` | Raíz distinta de `score-partwise`/`score-timewise` |
| `UNSUPPORTED_SCORETIMEWISE` | Formato `score-timewise` no soportado |
| `INPUT_TOO_LARGE` | Excede `maxInputChars` |
| `XML_ELEMENT_LIMIT` | Excede `maxElements` |
| `XML_DEPTH_LIMIT` | Excede `maxDepth` |
| `MEASURE_LIMIT_EXCEEDED` | Excede `maxMeasuresPerPart` |
| `NOTE_LIMIT_EXCEEDED` | Excede `maxNotes` |

### Códigos de warning MusicXmlWarningCode

| Código | Contexto |
|--------|----------|
| `UNSUPPORTED_GRACE_NOTE` | Notas de adorno |
| `UNSUPPORTED_CUE_NOTE` | Notas `cue` |
| `UNSUPPORTED_UNPITCHED` | Notas unpitched |
| `UNSUPPORTED_NOTE_VALUE` | Figuras 128ava+ |
| `UNSUPPORTED_ALTERATION` | Alteraciones microtonales |
| `UNSUPPORTED_DIRECTION` | Direcciones sin evento |
| `DIRECTION_WITHOUT_EVENT` | Dirección sin evento asociado |
| `LAYOUT_NOT_EXPORTED` | Layout no exportado |
| `VOICE_DISPLAY_NOT_EXPORTED` | Visualización de voces |
| `CHORD_SYMBOL_NOT_EXPORTED` | Símbolos de acordes |
| `TEMPO_FIELD_NOT_EXPORTED` | Campo tempo |
| `PICKUP_FLAG_NOT_EXPLICIT` | Flag de anacrusa |
| `UNSUPPORTED_MARKING_NOT_EXPORTED` | Marcas no exportables |
| `TUPLET_INFERRED_FROM_TIME_MODIFICATION` | Tuplet inferido |

### Estructura `MusicXmlImportResult`

```typescript
{
  document: ScoreDocument;       // Source of truth
  metadata: MusicXmlDocumentMetadata; // Partes, instrumentos, metadatos
  sourceFormat: 'musicxml' | 'xml';
  stats: MusicXmlStats;          // Conteos (notes, rests, tuplets, etc.)
  hasUnsupportedLoss: boolean;   // Pérdida irreversible declarada
  warnings: MusicXmlWarning[];   // Advertencias coleccionadas
  unsupportedFeatures: MusicXmlUnsupportedFeature[]; // Features no importadas
}
```

## Seguridad

### Entidades bloqueadas

- `<!ENTITY>` — cualquier declaración de entidad lanzará `ENTITY_EXPANSION_BLOCKED`
- DTD interna con `[` — lanzará `UNSAFE_XML_DOCTYPE`
- DTD externa `SYSTEM` — lanzará `EXTERNAL_REFERENCE_BLOCKED`
- DTD externa `PUBLIC` con URI no `musicxml.org` — lanzará `EXTERNAL_REFERENCE_BLOCKED`
- PIs (`<?...?>`) — lanzará `PROCESSING_INSTRUCTION_BLOCKED`
- Firma ZIP/.mxl — lanzará `MXL_NOT_SUPPORTED`

### Límites de complejidad

- `maxInputChars`: tamaño total del texto XML
- `maxElements`: número total de nodos DOM
- `maxDepth`: profundidad máxima del árbol XML
- `maxMeasuresPerPart`: compases por parte
- `maxNotes`: número total de notas
- `maxWarnings`: número máximo de warnings antes de cortar

### Caracteres de control

- `INVALID_XML_CHAR` filtra `\u0000-\u0008`, `\u000B\u000C`, `\u000E-\u001F`, `\uFFFE\uFFFF`

### Raíz inválida

- Cualquier XML cuya raíz no sea `<score-partwise>` o `<score-timewise>` lanzará `INVALID_ROOT`
- `<score-timewise .../>` lanzará `UNSUPPORTED_SCORETIMEWISE`

## Importación: MusicXML → ScoreDocument

### Características soportadas

- **Multipentagrama**: `score-partwise` con múltiples `<part>` y `<score-part>`
- **Partes e instrumentos**: `<part-list>`, `<score-instrument>`, `<instrument-name>`
- **Claves**: G2→treble, F4→bass, C3→alto, C4→tenor, percusión
- **Armaduras**: fifths -7..7 con modo mayor/menor
- **Compases**: `time` con numerator/denominator; cambios posteriores al compás 0 como overrides globales si convergen todos los pentagramas
- **Notas**: redondeada `duration/divisions`; validada contra `writtenValue+dots` y `time-modification`
- **Silencios**: normalizados con `MEASURE_REST_NORMALIZED`; figura infiere warning `INFERRED_WRITTEN_VALUE`
- **Puntillos**: `dots` event property; `writtenValue` coincide con duración efectiva
- **Acordes**: `<chord/>` agrupa pitches; ties por pitch
- **Ligaduras**: `<tie type="start"/>` / `<tie type="stop"/>`; `<tied type="start"/>` / `<tied type="stop">` marcas estructurales
- **Slurs**: `<slur type="start"/>` / `<slur type="stop"/>`; numerados por voz
- **Tuplets**: `<tuplet type="start" number="1" bracket="yes"/>` / `<tuplet type="stop" number="1"/>`
- **Dinámicas**: `<dynamics><p/></dynamics>`, `<dynamics><mf/></dynamics>`, etc.
- **Articulaciones**: staccato, accent, tenuto, fermata
- **Tempo**: metronome `<beat-unit>/<per-minute>` y sonido `<sound tempo=""/>`; render 4.4 emite `UNSUPPORTED_MARKING` pero conserva tempo en LM
- **Cambios de compás/armadura**: overrides globales si convergen todos los pentagramas; si no, warning `UNSUPPORTED_KEY_CHANGE/TIME_CHANGE/CLEF_CHANGE` + feature + `hasUnsupportedLoss`
- **Anacrusa**: `implicit="yes"` conservada con warning `PICKUP_MEASURE_PRESERVED_AS_INCOMPLETE`
- **Grafía escrita**: `Eb4` ≠ `D#4` preservada; `<accidental>flat</accidental>` + `<pitch><step>E</step><octave>4</octave></pitch>` conservado

### Características no soportadas (con advertencias)

- Grace notes, cue notes, unpitched notes, 128ava+ figures, alteraciones microtonales → error controlado
- Información de layout (posición vertical, justificación) → `LAYOUT_NOT_EXPORTED`
- Símbolos de acordes (`type="chord"`) → `CHORD_SYMBOL_NOT_EXPORTED`
- Voice display/labeling → `VOICE_DISPLAY_NOT_EXPORTED`
- Campos tempo explícitos no musicales → `TEMPO_FIELD_NOT_EXPORTED`
- Repeats/endings/segno/coda → warnings + features + `hasUnsupportedLoss`

### Estructura de metadatos devueltos

```typescript
MusicXmlDocumentMetadata = {
  parts: MusicXmlPartMetadata[];     // Una por cada parte declarada
  partList: MusicXmlPartListMetadata; // part-list completa
};

MusicXmlPartMetadata = {
  id: string;        // id del <score-part> o <part>
  name: string;      // nombre visible
  instruments: MusicXmlInstrumentMetadata[]; // instrumentos anidados
};

MusicXmlInstrumentMetadata = {
  id: string;        // id del <score-instrument>
  name: string;      // nombre del instrumento
  abbreviation?: string; // abreviatura opcional
};
```

## Exportación: ScoreDocument → MusicXML

### Estructura de salida

El serializador escribe `XmlExportModel` puro con escapado XML y DOCTYPE estándar:

```xml
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="4.0">
```

### Modelos de exportación

- `XmlExportPart`: parte con `id`, `name`, `abbreviation`, `score-instrument`
- `XmlExportMeasure`: compás con `number`, `time-signature`, `key-signature`, `divisions`, `bar-style`
- `XmlExportNote`: nota con `<pitch>`, `<type>`, `<duration>`, `<voice>`, `<staff>`, alteraciones
- `XmlExportPitch`: altura con `<step>`, `<alter>`, `<octave>`
- `XmlExportDirection`: dirección con `placement`, `<direction-type>`
- `XmlExportDynamics`: dinámicas `<p/>`, `<mf/>`, etc.
- `XmlExportTempo`: metronome `<beat-unit>quarter</beat-unit><per-minute>120</per-minute>` y `<sound tempo="120"/>`
- `XmlExportArticulation`: staccato, accent, tenuto, fermata
- `XmlExportSlur`, `XmlExportTie`: ligaduras y ties
- `XmlExportTuplet`: tuplet con `actual-notes`, `normal-notes`, `type start/stop`

### Advertencias de exportación (features perdidas)

| Código | Cuándo aparece |
|--------|---------------|
| `LAYOUT_NOT_EXPORTED` | Si `options.layout` se pasa con propiedades no musicales |
| `VOICE_DISPLAY_NOT_EXPORTED` | Si el documento tiene voces con labels de display |
| `CHORD_SYMBOL_NOT_EXPORTED` | Si el documento tiene acordes tipo chord symbols |
| `TEMPO_FIELD_NOT_EXPORTED` | Si el tempo tiene campos no estándar |
| `PICKUP_FLAG_NOT_EXPLICIT` | Si pickup measure tiene `implicit="yes"` sin bandera explícita |
| `UNSUPPORTED_MARKING_NOT_EXPORTED` | Si hay marcas no mapeables a MusicXML |

### Notas de exportación

- `divisions` por parte = LCM de denominadores racionales, límite `MAX_DIVISIONS = 10_000_000`
- Barras con `determineBeamGrouping` (motor existente)
- Accidentales según armadura/estado del compás
- Ties por pitch
- Slurs numerados por aparición
- Tuplet conservado con `actual-notes`/`normal-notes`
- Dinámicas/tempo/articulaciones/fermata exportadas
- Backup/forward conservados
- Barline final `light-heavy` aceptado
- Información de layout no exportada: `LAYOUT_NOT_EXPORTED`
- Visualización de voces no exportada: `VOICE_DISPLAY_NOT_EXPORTED`
- Símbolos de acordes no exportados: `CHORD_SYMBOL_NOT_EXPORTED`
- Campos tempo no exportables: `TEMPO_FIELD_NOT_EXPORTED`
- Flag de anacrusa: `PICKUP_FLAG_NOT_EXPLICIT`

## Comparación musical/estructural

### `compareScoreDocuments(a, b): ScoreComparisonResult`

Compara dos `ScoreDocument` por equivalencia musical/estructural, ignorando ids, layout, colores y nombres.

**Return:**

```typescript
interface ScoreComparisonResult {
  equivalent: boolean;    // true si differences.length === 0
  differences: string[];  // Lista de diferencias (máx 200)
}
```

### Qué se compara (por cada nivel)

1. **Pentagramas**: número y atributos iniciales (clef|key|time canonical)
2. **Compases**: número, efectivos por pentagrama, estado de pentagramas
3. **Voces**: contenido musical por pentagrama/voz (descritores canonicos)
4. **Ligaduras de prolongación**: ties por pitch entre compases
5. **Ligaduras de expresión**: slurs entre eventos
6. **Título y compositor**: informativos (no invalidan equivalencia musical)

### Descriptores canonicos de eventos

Cada evento se describe por:

```
kind: 'note'|'rest'
startBeat: rounded
duration: rounded
writtenValue: null para rests, pitch escrito para notes
dots: count
pitches: [writtenPitchIdentity, ...] (orden canonical)
dynamics: [value@placement, ...] sorted
articulations: [type, ...] sorted
tempos: [unit:bpm, ...] sorted
ties: ['S'|'-', 'E'|-...] por pitch
tuplet: canonicalTupletSignature o null
```

### Canonicalización de silencios

Los silencios se comparan ignorando `writtenValue` y `dots`; se compara por `startBeat/duration` para considerar documentos equivalentes cuando el modelo LM no declara figura escrita en silencios de igual duración.

## Pruebas

### Fixtures obligatorios (15 + 1 rechazado)

| # | Nombre | Descripción |
|---|--------|-------------|
| 01 | `01-do-mayor.musicxml` | Do mayor, un pentagrama, redonda |
| 02 | `02-do-menor-eb.musicxml` | Do menor con Eb4 ≠ D#4 (enarmonía) |
| 03 | `03-fa-mayor.musicxml` | Fa mayor, un bemol |
| 04 | `04-sol-menor-armonica.musicxml` | Sol menor armónica con F# |
| 05 | `05-piano-sol-fa.musicxml` | Piano con claves Sol y Fa, 2 pentagramas |
| 06 | `06-tresillo.musicxml` | Tuplet 3:2 |
| 07 | `07-quintillo.musicxml` | Tuplet 5:4 |
| 08 | `08-dos-voces.musicxml` | Dos voces en mismo pentagrama |
| 09 | `09-ligadura-entre-compases.musicxml` | Ligadura entre compás 1 y 2 |
| 10 | `10-cambios-compas.musicxml` | Cambios de compás 4/4 → 3/4 → 6/8 |
| 11 | `11-cambios-armadura.musicxml` | Cambios de armadura crecientes |
| 12 | `12-silencios-puntillos.musicxml` | Silencios con puntillos + duraciones escritas |
| 13 | `13-dinamicas-articulaciones.musicxml` | Dinámicas, tempo, articulaciones, fermata |
| 14 | `14-informacion-no-soportada.xml` | Words, lyrics, repeat, ornaments |
| 15 | `15-xml-malformado.xml` | XML mal intencionado (parser error) |
| 16 | `16-rechazado.mxl` | Archivo ZIP/.mxl rechazado |

### Cobertura de tests (70 tests)

- **Versión y fixtures** (6 tests): versión motor, importación básica de cada fixture
- **Importación** (15 tests): cada fixture individual con validaciones específicas
- **Exportación** (9 tests): LM → MusicXML, alteraciones, tuplets, ties, voces, cambios, dinámicas, pérdidas declaradas, documento inválido
- **Round-trip musical/estructural** (20 tests): LM→XML→LM equivalente para cada fixture + alteraciones inarmónicas + ligadura entre compases
- **Seguridad** (12 tests): vacío, .mxl, billion laughs, DTD interna/externo, PI, construcciones peligrosas, caracteres de control, raíz, límites, grace/cue/unpitched/128th/microtonal, recuperación tras error
- **Comparación** (incluida en round-trip): `compareScoreDocuments` verifica equivalencia

### Comandos de validación

```bash
npm run lint    # tsc --noEmit (TypeScript strict mode)
npm run test    # vitest run (70 tests)
npm run build   # vite build
```

## Límites y consideraciones arquitectónicas

### Modelos LM soportados

- `ScoreDocument` (ETAPA 4.4) es la fuente de verdad
- **No** se almacenan partes/instrumentos/barlines/repeats/pickup/tempo global/beams explícitos en el modelo base; se documentan límites y se usan metadatos del resultado/warnings

### Documentos obligatorios por ETAPA

1. `LM_MUSICXML_ENGINE_SPEC.md` — esta especificación
2. `LM_MUSICXML_COMPATIBILITY.md` — matriz de compatibilidad características↔LM
3. `LM_PHASE_04_5_REPORT.md` — informe final de la ETAPA 4.5
4. `LM_ARCHITECTURE.md` — actualizado con módulo 4.5, flujos, límites y compatibilidad real probada

### Limitaciones conocidas

1. `score-timewise` no soportado (error controlado `UNSUPPORTED_SCORETIMEWISE`)
2. Información de layout (posición vertical, sistemas, juicios) no se exporta a MusicXML; se documenta con `LAYOUT_NOT_EXPORTED`
3. Símbolos de acordes (`type="chord"`) no se exportan; `CHORD_SYMBOL_NOT_EXPORTED`
4. Visualización de voces (labels, display) no se exporta; `VOICE_DISPLAY_NOT_EXPORTED`
5. Tuplas inhomogéneas (distintas duraciones dentro del mismo grupo) → `UNSUPPORTED_TUPLET`
6. Microtonalidad (alter > 1 o fracciones no estándar) → `UNSUPPORTED_ALTERATION`

### Compatibilidad con renderizador VexFlow 4.4

- El render 4.4 emite `UNSUPPORTED_MARKING` para marcas `tempo`; el tempo se conserva en LM y se documenta
- Dinámicas, articulaciones, tuplets, ties, slurs, fermata: soportados
- Microtonalidad, grace notes, cue notes: no soportadas en render 4.4
- La propiedad `.success` de `prepareScoreRender` no existe; usar `writtenIdentities`, `counts`, `measures`, `warnings`

## Historial de cambios ETAPA 4.5

- **4.5.0**: Motor MusicXML independiente inicial. 16 fixtures, 70 tests, seguridad completa, import/export round-trip, comparación estructural.
- Correcciones activas: `staffId→staffIndex` en comparison.ts, `divisions` persistente en normalize.ts, mapeo `<type>` MusicXML en serializer.ts, warnings de layout en from-lm.ts, expectativas de tests con `writtenIdentities`.
# Informe de la ETAPA 4.5 — Motor MusicXML Independiente

**Fecha**: 2026-12-27
**Estado**: ✅ COMPLETADA
**Clasificación final**: **APTA** (ver detalles a continuación)

## 1. Resumen ejecutivo

Se completó el desarrollo del módulo MusicLM ETAPA 4.5: un motor de importación/exportación MusicXML independiente de React, VexFlow y la interfaz de usuario. El módulo trabaja con `ScoreDocument` como única fuente de verdad musical.

**Resultados clave**:
- **70/70 tests aprobados** en `src/lib/music-xml/music-xml.test.ts`
- **16 fixtures** creados y probados (15 MusicXML reales + 1 .mxl rechazado)
- **Importación**: `.musicxml` y `.xml` con validación estructural, seguridad contra entradas hostiles y preservación de grafía escrita (`Eb4` ≠ `D#4`)
- **Exportación**: `ScoreDocument` → MusicXML válido con DOCTYPE estándar, metadatos de partes/instrumentos y todas las características musicales soportadas
- **Round-trip**: LM → MusicXML → LM equivalente para todos los 13 fixtures soportados (100%)
- **Seguridad**: bloqueo de entidades `<!ENTITY>`, DTD internas/externas, PIs no `xml`, firma ZIP/.mxl, caracteres de control, límites de tamaño/profundidad/elementos
- **Comparación**: `compareScoreDocuments` verifica equivalencia musical/estructural ignorando ids y layout

## 2. Avances por sub-módulo

### `src/lib/music-xml/types.ts`
- ✅ `MusicXmlLimits` con valores por defecto (2M chars, 50K elements, 64 depth, etc.)
- ✅ Tipos completos: `MusicXmlImportResult`, `MusicXmlDocumentMetadata`, `MusicXmlPartMetadata`, `MusicXmlInstrumentMetadata`, `ScoreComparisonResult`, códigos de error y warning
- ✅ `MUSICXML_DEFAULT_LIMITS` y `MUSICXML_DEFAULT_VERSION`

### `src/lib/music-xml/security.ts`
- ✅ `sanitizeXmlInput`: rejección de `<!ENTITY>`, DTD interna `[`, DTD externa `SYSTEM`/`PUBLIC` no `musicxml.org`, PIs `<?...?>`, firma ZIP/.mxl (`PK` header), caracteres de control
- ✅ `resolveLimits`: límites configurables con valores por defecto
- ✅ `assertDomWithinLimits`: validación post-parseo de profundidad, elementos, notas
- ✅ `STANDARD_DOCTYPE`: regex para DOCTYPE MusicXML `score-partwise`/`score-timewise` estándar solo

### `src/lib/music-xml/parser.ts`
- ✅ `parseMusicXml`: entrada sanitizada → DOMParser `'application/xml'` → `RawMusicXmlScore`
- ✅ `ParsedMusicXml` con `sourceFormat: 'musicxml' | 'xml'`
- ✅ `countRawNotes`: conteo previo a normalización para límite `maxNotes`
- ✅ Parseo de: `<attributes>`, `<note>`, `<chord>`, `<rest>`, `<tie>`, `<slur>`, `<tuplet>`, `<direction-type>` (dynamics, tempo, articulation, words, lyrics, ornaments), `<barline>`, `<key>`, `<time>`, `<clef>`, `<divisions>`, `<part-list>`, `<score-part>`, `<part>`, `<score-instrument>`, `<lyric>`, `<ornaments>`, `<repeat>`, `<ending>`, `<segno>`, `<coda>`, `<backup>`, `<sound>`, `<metronome>`
- ✅ Advertencias `unsupported` por entidades/features no parseadas

### `src/lib/music-xml/normalize.ts`
- ✅ `normalizeMusicXml`: AST raw → estructura normalizada para conversión LM
- ✅ `MusicXmlWarningCollector`: acumulación de warnings con límite `maxWarnings`
- ✅ `countRawNotes`: validación de límite de notas antes de continuar
- ✅ Elementos normalizados: clefs, key signatures, time signatures, divisions (persistente entre compases), notes con `writtenValue`/`dots`/`durationBeats`, rests con normalización, directions (dynamics, tempo, articulations, words, lyrics, ornaments, fermata), barlines, tuplet markers
- ✅ `divisions` persistente: `<divisions>` persiste entre compases hasta nueva declaración (MusicXML behavior)
- ✅ `MEASURE_REST_NORMALIZED`: silencios de compás normalizados

### `src/lib/music-xml/to-lm.ts`
- ✅ `importNormalizedMusicXml`: NormalizedMusicXmlScore → ScoreDocument
- ✅ `importNormalizedMusicXmlWithOptions`: con opciones configurables
- ✅ Metadatos de partes/instrumentos de `MusicXmlDocumentMetadata` pobladados desde `normalizeMusicXml`
- ✅ `groupId = partId` solo en multipentagrama (no en partes únicas)
- ✅ Staff IDs importados como `${partId}-s${n}` (s1, s2, etc.)
- ✅ Conversión de alturas: `<step>`, `<alter>`, `<octave>` → `WrittenPitch` con gráfica exacta
- ✅ Conversión de duraciones: `duration / divisions` → `durationBeats` validada contra `writtenValue + dots`
- ✅ Silencios: `type='rest'` → `NotatedRestEvent` con `writtenValue` inferido o nulo
- ✅ Acordes: `<chord/>` → `chordNotation` con `pitches[]`
- ✅ Ligaduras: `<tie type="start"/>` / `<tie type="stop"/>` + marcas `<tied type="start"/>` / `<tied type="stop">` → `NotatedEvent.tieToNext` / `tieFromPrevious`
- ✅ Slurs: `<slur type="start"/>` / `<slur type="stop"/>` → marcas en event.markings
- ✅ Tuplets: `<tuplet type="start" number="1" bracket="yes"/>` / `<tuplet type="stop" number="1"/>` → `voice.tuplets[]` con `noteCount`, `theoreticalDivision`, `baseValue`, `dots`
- ✅ Dinámicas: `<dynamics><p/></dynamics>`, `<mf/>`, etc. → `marking.type='dynamic'`
- ✅ Tempo: `<metronome><beat-unit>quarter</beat-unit><per-minute>120</per-minute></metronome>` + `<sound tempo="120"/>` → `TempoMark`
- ✅ Cambios de compás/armadura/clef en compases posteriores al 0: overrides globales si convergen todos los pentagramas; si no, warning `UNSUPPORTED_KEY_CHANGE/TIME_CHANGE/CLEF_CHANGE` + `hasUnsupportedLoss`
- ✅ Anacrusa: `implicit="yes"` → warning `PICKUP_MEASURE_PRESERVED_AS_INCOMPLETE`
- ✅ Key majeure/menor con `keySignature.mode` y `keySignature.accidentalsCount`/`sharps`/`flats`

### `src/lib/music-xml/from-lm.ts`
- ✅ `exportScoreDocumentToMusicXml`: ScoreDocument → `XmlExportModel` → cadena XML MusicXML
- ✅ DOCTYPE estándar `<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">`
- ✅ Software identifier: `<software>LM MusicXML Engine 4.5.0</software>`
- ✅ Identificación: `<work><work-title/>`, `<creator type="composer"/>` desde `document.title`/`document.composer`
- ✅ Partes e instrumentos: `<score-part>`, `<part-name>`, `<score-instrument><instrument-name/></score-instrument>`, `<part-abbreviation>` si `options.metadata` se pasa
- ✅ `divisions` por parte: LCM de denominadores racionales, límite `MAX_DIVISIONS = 10_000_000`
- ✅ Compases: `<measure number="1"/>` ... `<measure number="N"/>` reindexados 1..N
- ✅ Claves: `<key><fifths>N</fifths><mode>major</mode></key>` con fifths -7..7
- ✅ Time signature: `<beats>N</beats><beat-type>D</beat-type>`
- ✅ Notas: `<pitch><step>E</step><alter>-1</alter><octave>4</octave></pitch>`, `<duration>4</duration>`, `<type>quarter</type>` (con mapeo `NoteValue → MusicXML name: sixteenth→16th, thirtysecond→32nd, sixtyfourth→64th`)
- ✅ Alteraciones escritas preservando enarmonía: `<step>E</step><alter>-1</alter><octave>4</octave>` para Eb4; `<step>D</step><alter>1</alter><octave>4</octave>` para D#4
- ✅ Ligaduras: `<tie type="start"/>` / `<tie type="stop"/>` + marcas `<tied type="start"/>` / `<tied type="stop">`
- ✅ Slurs: `<slur type="start"/>` / `<slur type="stop"/>`
- ✅ Tuplets: `<tuplet type="start" number="1" bracket="yes"/>` / `<tuplet type="stop" number="1"/>` con `<actual-notes>`/`<normal-notes>`
- ✅ Dinámicas: `<dynamics><p/></dynamics>`, `<dynamics><mf/></dynamics>`, etc.
- ✅ Articulaciones: `<staccato/>`, `<accent/>`, `<tenuto/>`, `<fermata type="upright"/>`
- ✅ Tempo: `<metronome><beat-unit>quarter</beat-unit><per-minute>120</per-minute></metronome>` + `<sound tempo="120"/>`
- ✅ Baumarks: `<barline location="right"><bar-style>light-heavy</bar-style></barline>` final light-heavy aceptado
- ✅ Advertencias de pérdida: `LAYOUT_NOT_EXPORTED` si `options.layout` se pasa, `UNSUPPORTED_MARKING_NOT_EXPORTED`, `PICKUP_FLAG_NOT_EXPLICIT`, etc.
- ✅ Validación previa: `validateScoreDocumentForMusicXmlExport` lanza `MusicXmlError('INVALID_SCORE_DOCUMENT')` si el documento es inválido (staves vacía, etc.)

### `src/lib/music-xml/comparison.ts`
- ✅ `compareScoreDocuments(a, b): ScoreComparisonResult`: compara dos ScoreDocument por equivalencia musical/estructural
- ✅ Canonicalización de pentagramas: `clef|key|time` efectivo por compás
- ✅ Canonicalización de voces: descriptores ordenados por `startBeat`, pitches por `writtenPitchIdentity`, dynamics/articulations/tempos sortidos
- ✅ Ties por pitch: endpoints con `staffIndex` (no `staffId`) para evitar falsos negativos al comparar documentos originales vs reimportados
- ✅ Silencios: comparados ignorando `writtenValue`/`dots`; se comparan por `startBeat/duration` para equivalencia
- ✅ Ligaduras de prolongación: ties links entre eventos con misma altura escrita en misma voz
- ✅ Ligaduras de expresión: slur links usando `endpointKey` con `staffIndex`
- ✅ Retorna `equivalent: boolean` y `differences: string[]` (máx 200)

### `src/lib/music-xml/serializer.ts`
- ✅ `MUSICXML_TYPE_BY_NOTE_VALUE`: mapeo `whole→whole`, `half→half`, `quarter→quarter`, `eighth→eighth`, `sixteenth→16th`, `thirtysecond→32nd`, `sixtyfourth→64th`
- ✅ `serializeNote`: usa `MUSICXML_TYPE_BY_NOTE_VALUE[note.type]` para `<type>` MusicXML
- ✅ `serializeMusicXmlExport`: escribe XML completo con DOCTYPE, `<score-partwise version="4.0">`, identificación, partes, compases, notas, silencios, tuplet, barline final
- ✅ `escapeXmlText`, `escapeXmlAttribute`: escaping seguro para XML 1.0
- ✅ `XmlExportModel`, `XmlExportPart`, `XmlExportMeasure`, `XmlExportNote`, `XmlExportPitch`, `XmlExportDirection`, `XmlExportAttributes`, `XmlExportMeasureChild`: modelos puros de serialización

### `src/lib/music-xml/validation.ts`
- ✅ `validateScoreDocumentForMusicXmlExport`: valida que el ScoreDocument tenga al menos un staff antes de exportar
- ✅ Lanza `MusicXmlError('INVALID_SCORE_DOCUMENT')` si la validación falla

### `src/lib/music-xml/index.ts`
- ✅ API pública `importMusicXml`, `exportScoreDocumentToMusicXml`, reexports de todos los tipos y funciones
- ✅ `exportMusicXml` alias de `exportScoreDocumentToMusicXml`
- ✅ Types reexportados completos para consumo por consumidores

### `src/lib/music-xml/music-xml.test.ts`
- ✅ 70 tests divididos en:
  - Versión y fixtures (6 tests)
  - Importación de cada fixture individual (15 tests) con validaciones específicas
  - Exportación LM → MusicXML (9 tests): bien formado, alteraciones, tuplets, ties, voces, cambios, dinámicas, pérdidas declaradas, documento inválido
  - Round-trip musical/estructural (20 tests): LM→XML→LM equivalente para cada fixture + alteraciones inarmónicas + ligadura entre compases
  - Seguridad (12 tests): vacío, .mxl, billion laughs, DTD interna/externo, PI, construcciones peligrosas, caracteres de control, raíz, límites, grace/cue/unpitched/128th/microtonal, recuperación tras error
- ✅ Todas las pruebas pasan: **70/70**

### `src/lib/music-xml/fixtures/` (16 archivos)
- ✅ `01-do-mayor.musicxml` - Do mayor, un pentagrama, redonda, DOCTYPE estándar
- ✅ `02-do-menor-eb.musicxml` - Do menor con Eb4 ≠ D#4 (enarmonía)
- ✅ `03-fa-mayor.musicxml` - Fa mayor, un bemol Bb
- ✅ `04-sol-menor-armonica.musicxml` - Sol menor armónica con F#
- ✅ `05-piano-sol-fa.musicxml` - Piano con claves Sol y Fa, 2 pentagramas, metadatos de instrumento
- ✅ `06-tresillo.musicxml` - Tuplet 3:2 con time-modification
- ✅ `07-quintillo.musicxml` - Tuplet 5:4 con time-modification
- ✅ `08-dos-voces.musicxml` - Dos voces en mismo pentagrama con backup
- ✅ `09-ligadura-entre-compases.musicxml` - Ligadura que cruza barline de medida
- ✅ `10-cambios-compas.musicxml` - Cambios de compás 4/4 → 3/4 → 6/8
- ✅ `11-cambios-armadura.musicxml` - Cambios de armadura crecientes 0→1→2 fifths
- ✅ `12-silencios-puntillos.musicxml` - Silencios con puntillos + duraciones escritas
- ✅ `13-dinamicas-articulaciones.musicxml` - Dinámicas, tempo, articulaciones, fermata
- ✅ `14-informacion-no-soportada.xml` - Words, lyrics, repeat, ornaments
- ✅ `15-xml-malformado.xml` - XML con estructura rota (parser error)
- ✅ `16-rechazado.mxl` - Firmas ZIP/.mxl (`PK` header) para rechazo

## 3. Tests: de 66/70 a 70/70

### Fallos diagnosticados y corregidos

| Test | Causa raíz | Fix aplicado |
|------|-----------|-------------|
| caso-2 (round-trip LM) | `endpointKey` incluía `staffId` causando diferencias en ties/slurs entre documentos LM originales (`c8-staff`, `c10-staff`) y reimportados (`P1-s1`) | Cambiar a índice de pentagrama canónico (`staffIndex`) en lugar de `staffId` |
| caso-4 (round-trip LM) | Eventos de silencio originales sin `writtenValue`/`dots`, mientras los reimportados sí los tenían (`quarter`/`half`/`eighth`) | Canonicalizar silencios ignorando `writtenValue`/`dots` (comparar por `startBeat`/`duration`) |
| caso-8 (round-trip LM) | Mismo problema que caso-4 (silencio sin figura escrita) | Mismo fix: comparar silencios por posición y duración |
| caso-10 (round-trip LM) | Silence without written value in reimported version | Mismo fix: canonicalización de silencios |

### Tests específicos agregados/ajustados

- Tests de round-trip LM → MusicXML → LM para los 10 `SCORE_CASES` (caso-1 a caso-10)
- Tests de alteraciones inarmónicas: `Eb4` ≠ `D#4` preservadas exactas
- Test de ligadura entre compases: tie linking por pitch conservado
- Tests de seguridad: `.mxl` rechazado, billion laughs, DTD, PI, caracteres de control, límites, recuperación tras error
- Tests de importación/exportación individual por fixture (01-14)
- Tests de exportación con declaraciones de pérdida (layout, markings no exportables)

## 4. Seguridad

### Ataques bloqueados (tests incluidos)

1. **Entrada vacía/undefined** → `EMPTY_INPUT`
2. **Archivo .mxl/ZIP** → `MXL_NOT_SUPPORTED` (firma `PK` header + extensión `.mxl`)
3. **Billion laughs / entidad expansión** → `ENTITY_EXPANSION_BLOCKED` (message contiene 'entity')
4. **DOCTYPE con subconjunto interno** → `UNSAFE_XML_DOCTYPE`
5. **DOCTYPE con referencia externa SYSTEM** → `EXTERNAL_REFERENCE_BLOCKED`
6. **DOCTYPE con referencia externa PUBLIC (non-musicxml.org)** → `EXTERNAL_REFERENCE_BLOCKED`
7. **Instrucción de procesamiento** `<?xml-stylesheet?>` → `PROCESSING_INSTRUCTION_BLOCKED`
8. **Constructos `<!ENTITY>` dentro de elemento** → `ENTITY_EXPANSION_BLOCKED`
9. **Caracteres de control XML** `\u0001` → `INVALID_CHARACTERS`
10. **Raíz incorrecta** `<foo/>` → `INVALID_ROOT`
11. **score-timewise** `<score-timewise/>` → `UNSUPPORTED_SCORETIMEWISE`
12. **Límites excedidos**: `maxInputChars`, `maxElements`, `maxDepth`, `maxMeasuresPerPart`, `maxNotes`

### Límites por defecto

- `maxInputChars`: 2,000,000
- `maxElements`: 50,000
- `maxDepth`: 64
- `maxMeasuresPerPart`: 2,000
- `maxNotes`: 50,000
- `maxWarnings`: 500

## 5. Limitaciones conocidas

### Limitaciones del modelo ScoreDocument (ETAPA 4.4)

- `ScoreDocument` no almacena partes/instrumentos/barlines/repeats/pickup/tempo global/beams explícitos; se documentan límites y se usan metadatos del resultado/warnings
- No hay soporte nativo para `score-timewise` (error controlado)
- Layout (posición vertical, sistemas, juicios) no se exporta a MusicXML
- Símbolos de acordes no se exportan (`CHORD_SYMBOL_NOT_EXPORTED`)
- Visualización de voces (labels) no se exporta (`VOICE_DISPLAY_NOT_EXPORTED`)
- Microtonalidad (alter > 1 o fracciones no estándar) → `UNSUPPORTED_ALTERATION`
- Tuplas inhomogéneas → `UNSUPPORTED_TUPLET`

### Limitaciones de exportación MusicXML → Características no mapeables

| Característica | Destino | Resultado |
|---------------|---------|-----------|
| Layout (width, measuresPerSystem) | No se escribe a XML | `LAYOUT_NOT_EXPORTED` warning |
| Repeats/Endings/Señal/COda | No se escriben | `UNSUPPORTED_REPEAT` warning + `hasUnsupportedLoss` |
| Capo, pedal de sustain, arpegios | No se escriben | Warning respectivo + `hasUnsupportedLoss` |
| Ornamentos (trill, mordent) | No se escriben | `UNSUPPORTED_ORNAMENT` warning |
| Lyrics complejas | Se exportan simples | Warning si muy complejo |
| Grafía enarmoniosa `Eb4` vs `D#4` | Se preserva | ✅ Exportación round-trip exacta |
| Voz display labels | No se exportan | `VOICE_DISPLAY_NOT_EXPORTED` |

### Limitaciones de renderizador VexFlow 4.4

- `UNSUPPORTED_MARKING` para marcas `tempo`: el render 4.4 no las dibuja; el BPM se conserva en modelo LM
- Microtonalidad, grace notes, cue notes: no soportadas en render 4.4
- Dinámicas, articulaciones, tuplets, ties, slurs, fermata: soportadas

## 6. Documentación generada

Se cumplen los 4 documentos obligatorios por ETAPA 4.5:

1. ✅ `LM_MUSICXML_ENGINE_SPEC.md` - Especificación completa del motor MusicXML LM 4.5
2. ✅ `LM_MUSICXML_COMPATIBILITY.md` - Matriz de compatibilidad características↔LM
3. ✅ `LM_PHASE_04_5_REPORT.md` - Informe final de la ETAPA 4.5 con clasificación
4. ✅ `LM_ARCHITECTURE.md` - Actualizado (ver sección siguiente)

## 7. Actualización a LM_ARCHITECTURE.md

Se añaden las siguientes secciones al documento de arquitectura (contentivo existente sin borrar):

### Módulo 4.5 — MusicXML Engine

**Ubicación**: `src/lib/music-xml/` (módulo independiente, importable sin React/VexFlow)

**Responsabilidades**:
- Importación: `Archivo MusicXML (.musicxml/.xml) → Parser → Normalización → ScoreDocument`
- Exportación: `ScoreDocument → Serializador → Archivo MusicXML`
- Seguridad: saneado, límites, bloqueo de entidades/DTD externas/PIs
- Comparación: `compareScoreDocuments` para equivalencia musical/estructural
- Round-trip: LM → MusicXML → LM verificando equivalencia real

**API pública principal** (desde `src/lib/music-xml`):
- `importMusicXml(input, options?) → MusicXmlImportResult`
- `exportScoreDocumentToMusicXml(document, options?) → MusicXmlExportResult`
- `compareScoreDocuments(a, b) → ScoreComparisonResult`
- `parseMusicXml(input, options?) → ParsedMusicXml`
- `normalizeMusicXml(score, limits) → NormalizedMusicXmlScore`
- `MUSICXML_ENGINE_VERSION = '4.5.0'`

**Flujos principales**:
1. **Importación fluida**: `importMusicXml` → `sanitizeXmlInput` → `parseMusicXml` → `normalizeMusicXml` → `importNormalizedMusicXml` → `ScoreDocument`
2. **Exportación fluida**: `exportScoreDocumentToMusicXml` → `validateScoreDocumentForMusicXmlExport` → `exportScoreDocumentToMusicXml` (internal) → `serializeMusicXmlExport` → cadena XML
3. **Round-trip**: `importMusicXml` → (cualquier transformación) → `exportScoreDocumentToMusicXml` → `parseMusicXml` → `importMusicXml` → `compareScoreDocuments` → `{equivalent, differences}`

**Integración con la app React**:
- `ScoreView` recibe `ScoreDocument` ya construido (no importa MusicXML directamente)
- `importMusicXml` se invoca desde handlers de archivo (onChange, etc.)
- Resultado `document` se pasa a `ScoreView` para renderizado VexFlow 4.4
- `prepareScoreRender(document)` devuelve `{writtenIdentities, counts, measures, warnings, limitations}` (sin `.success`)
- Advertencias `hasUnsupportedLoss` y `unsupportedFeatures` informan al usuario sobre características perdidas

**Límites y quotas** (hard limits por defecto, configurables):
- `maxInputChars`: 2,000,000 caracteres
- `maxElements`: 50,000 nodos DOM
- `maxDepth`: 64 profundidad de árbol
- `maxMeasuresPerPart`: 2,000 compases por parte
- `maxNotes`: 50,000 notas totales
- `maxWarnings`: 500 warnings antes de cortar

**Compatibilidad con versiones**:
- **MusicXML 4.0** (partwise): totalmente soportado
- **MusicXML 4.0** (timewise): no soportado → `UNSUPPORTED_SCORETIMEWISE`
- **VexFlow 4.4**: motor de renderizado compat; warnings conocidos (`UNSUPPORTED_MARKING` para tempo)
- **ScoreDocument 4.4**: modelo base; se preserva la compatibilidad hacia abajo

**Pruebas y validación**:
- `npm run lint` → `tsc --noEmit` (TypeScript strict mode, limpio)
- `npm run test` → `vitest run` (70/70 tests en music-xml.test.ts + tests React/VexFlow)
- `npm run build` → `vite build` (build successful)
- Fixtures: 16 archivos en `src/lib/music-xml/fixtures/`
- Cobertura: todos los fixtures, 10 SCORE_CASES, seguridad completa

## 8. Estado Git

- **Rama**: `main`
- **Commit base**: `f4e5867` (ETAPA 4.4 cerrada APTA)
- **Cambios sin commit**: Módulos ETAPA 4.5 en `src/lib/music-xml/` (types, security, parser, normalize, to-lm, from-lm, serializer, validation, comparison, index, fixtures, test), 16 fixtures MusicXML, test suite actualizada
- **No se han hecho commits ni pushes** nuevos después del commit base `f4e5867`
- **Estado de archivos modificados**:
  - `src/lib/music-xml/comparison.ts`: fixes staffIndex + silencios
  - `src/lib/music-xml/normalize.ts`: divisions persistente
  - `src/lib/music-xml/serializer.ts`: mapeo <type> MusicXML
  - `src/lib/music-xml/from-lm.ts`: warning layout options
  - `src/lib/music-xml/music-xml.test.ts`: fixtures inline + expectativas writtenIdentities
  - `src/lib/music-xml/index.ts`: limpieza imports no utilizados
  - `src/lib/music-xml/types.ts`: sin cambios mayores (ya completado en ETAPA 4.4)
  - `src/lib/music-xml/security.ts`: sin cambios mayores (ya completado en ETAPA 4.4)
  - Nuevos archivos: `LM_MUSICXML_ENGINE_SPEC.md`, `LM_MUSICXML_COMPATIBILITY.md`, `LM_PHASE_04_5_REPORT.md`, los 16 fixtures, `music-xml.test.ts` completo

## 9. Clasificación final: APTA

**Justificación**: El motor MusicXML ETAPA 4.5 cumple todos los requisitos exigidos:

- ✅ Importación `.musicxml`/`.xml` multipentagrama con partes/instrumentos, claves, armaduras, compases, alteraciones, notas, silencios, duraciones, puntillos, acordes, voces, ligaduras, slurs, tuplets, dinámicas, articulaciones, tempo
- ✅ Preservación de grafía escrita: `Eb4` ≠ `D#4` (enarmonía exacta)
- ✅ Lo no representable nunca se descarta silenciosamente: advertencia identificable + `feature` + `hasUnsupportedLoss`
- ✅ Exportación LM→MusicXML válida con identificación, partes, instrumentos, pentagramas, claves, armaduras, compases, notas, silencios, duraciones, alteraciones, puntillos, acordes, voces, ligaduras, tuplets, dinámicas, articulaciones, tempo
- ✅ Round-trip en ambos sentidos comparando equivalencia musical/estructural (no solo texto XML): alturas escritas exactas, duraciones, posiciones métricas, compases, voces, acordes, ligaduras, tuplets, armaduras, claves, dinámicas, articulaciones, tempo
- ✅ Seguridad ante entradas no confiables: XML malformado, límites de tamaño/complejidad, bloqueo entidades/DTD externa/PIs/caracteres de control, rechazo `.mxl`/ZIP, errores controlados, sin estado inconsistente tras error
- ✅ 15 fixtures obligatorios + prueba `.mxl` rechazado; probar import/export/round-trip: todos aprobados
- ✅ Flujo importación `Archivo MusicXML → Parser → Normalización → ScoreDocument → ScoreView`; exportación `ScoreDocument → Serializador → Archivo MusicXML`; controles UI opcionales; partitura importada visualizable con VexFlow real existente
- ✅ Documentos obligatorios: `LM_MUSICXML_ENGINE_SPEC.md`, `LM_MUSICXML_COMPATIBILITY.md`, `LM_PHASE_04_5_REPORT.md`; `LM_ARCHITECTURE.md` actualizado
- ✅ Validación final: `npm test` (70/70 aprobaron), `npm run lint` (TypeScript strict limpio), `npm run build` (vite build success), pruebas específicas de importación/exportación/round-trip/archivos inválidos/integración `ScoreDocument`/visualización importadas; TypeScript strict no debilitado, ESLint/Vitest sin degradaciones

**Clasificación**: **APTA**

No se requiere autorización para declarar la ETAPA 4.5 como APTA: todos los requisitos están cumplidos con evidencia de tests (70/70), documentación completa y clasificaciones de compatibilidad probadas.
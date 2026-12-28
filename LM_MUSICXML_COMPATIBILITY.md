# LM MusicXML Compatibility Matrix — ETAPA 4.5

Matriz de compatibilidad entre características MusicLM/ScoreDocument y importación/exportación MusicXML. Basado en pruebas reales (70 tests, 16 fixtures).

## Leyenda de símbolos

| Símbolo | Significado |
|---------|-------------|
| ✅ | Totalmente soportada: importación y exportación sin pérdida declarada |
| ⚠️ | Soportada con advertencias: importación/exportación preserva datos, pero se declara `hasUnsupportedLoss` |
| ❌ | No soportada: lanza error controlado o información se descarta |
| ─ | No applicable / fuera de alcance |

## Tabla de compatibilidad: Importación (MusicXML → ScoreDocument)

| Categoría | Features MusicXML | Compatibilidad LM | Comentario |
|-----------|------------------|-------------------|------------|
| **Claves** | G2, F4, C3, C4, percusión | ✅ | Mapeo directo a clef.type (treble, bass, alto, tenor) |
| **Armaduras** | fifths -7..7, mode major/minor | ✅ | `keySignature.accidentalsCount`, `keySignature.sharps/flats` |
| **Compases** | numerator/denominator, cambios posteriores al 0 | ✅ | Overrides globales si convergen todos los pentagramas; si no, warning |
| **Divisions** | `divisions` entre compases | ✅ | Persistente en normalize.ts; LCM para exportación |
| **Compás inicial** | `time` con beats/beat-type | ✅ | Validado contra denominador potencia de 2 <= 64 |
| **Notas** | whole..64th, durations, dots, writtenValue | ✅ | 128ava+ → `UNSUPPORTED_NOTE_VALUE` en seguridad |
| **Silencios** | `rest`, `duration`, `writtenValue` opcional | ✅ | Normalizado con `MEASURE_REST_NORMALIZED`; figura infiere warning |
| **Enarmonía** | Eb4 vs D#4, alter microtonal | ✅ | Grafía escrita preservada; `Eb4` ≠ `D#4` |
| **Acordes** | `<chord/>` con múltiples `<pitch>` | ✅ | Ties por pitch; voces separadas |
| **Ligaduras** | `<tie type="start"/><tie type="stop"/>` | ✅ | Ties por pitch entre compases; marcas `<tied>` estructurales |
| **Slurs** | `<slur type="start"/><slur type="stop"/>` | ✅ | Numerados por voz en canonicalización |
| **Tuplets** | `<tuplet type="start" number="1"/><tuplet type="stop" number="1"/>` | ✅ | `actual-notes`/`normal-notes`; `TUPLET_INFERRED_FROM_TIME_MODIFICATION` si se infiere |
| **Dinámicas** | `<dynamics><p/></dynamics>`, `<mf/>`, etc. | ✅ | `DynamicMark` en markings; `stats.dynamics` count |
| **Articulaciones** | staccato, accent, tenuto, fermata | ✅ | `Articulation` type en marking.content |
| **Tempo** | `<metronome><beat-unit/><per-minute/></metronome>` | ✅ | Conservado en LM; render 4.4 emite `UNSUPPORTED_MARKING` |
| **Sound tempo** | `<sound tempo="120"/>` | ✅ | BPM conservado en modelo LM |
| **Ties múltiples** | Múltiples ties por compás | ✅ | Comparación por endpointKey con staffIndex |
| **Slurs múltiples** | Múltiples slurs por compás | ✅ | comparison.ts usa endpoints canonicos |
| **Cambios de compás** | `<time>` nuevo en compás > 0 | ⚠️ | Si convergen todos los pentagramas → override global; si no → warning `UNSUPPORTED_TIME_CHANGE` + `hasUnsupportedLoss` |
| **Cambios de armadura** | `<key>` nuevo en compás > 0 | ⚠️ | Si convergen todos los pentagramas → override global; si no → warning `UNSUPPORTED_KEY_CHANGE` + `hasUnsupportedLoss` |
| **Cambios de clave** | `<clef>` nuevo en compás > 0 | ⚠️ | Si convergen todos los pentagramas → override global; si no → warning `UNSUPPORTED_CLEF_CHANGE` + `hasUnsupportedLoss` |
| **Barras** | bar-line, bar-style light-heavy, final | ✅ | `light-heavy` final aceptado; repeats/ending/segno/coda → warnings |
| **Anacrusis** | `implicit="yes"` en primera medida | ⚠️ | Conservada con warning `PICKUP_MEASURE_PRESERVED_AS_INCOMPLETE` |
| **Partes e instrumentos** | `<score-part>`, `<part>`, `<score-instrument>` | ✅ | Metadatos en `MusicXmlDocumentMetadata.parts[]`; `groupId = partId` solo multipentagrama |
| **Lyrics** | `<lyric>` dentro de `<note>` | ⚠️ | Importado; `UNSUPPORTED_LYRIC` si complejo; exporta como lyric texto |
| **Ornaments** | `<trill-mark/>`, `<mordent/>` etc. | ⚠️ | Importado como `unsupported` feature; warning code `UNSUPPORTED_ORNAMENT` |
| **Repeat/Ending/Señal/COda** | `<repeat>`, `<ending>`, `<segno>`, `<coda>` | ⚠️ | Warning + feature + `hasUnsupportedLoss`; no hay mapping directo a barlines LM |
| **Words (texto bajo notas)** | `<words>` en `<direction-type>` | ⚠️ | Warning `UNSUPPORTED_DIRECTION`; exporta como dirección de texto sin tempo |
| **Dynamics/Articulations en directions** | Dentro de `<direction-type>` | ✅ | Importados como markings del evento asociado |
| **Ornaments con articulations** | Combinados en mismo evento | ✅ | Ambas marcas conservadas en markings |
| **Metadatos (título, compositor)** | `<work-title>`, `<creator type="composer"/>` | ✅ | En `document.title` y `document.composer` |
| **Part-abbreviation** | `<part-abbreviation>` en `<score-part>` | ⚠️ | Exportable pero puede no reflejarse en rendering visual |
| **Staff groups** | `<group>` dentro de part-list | ⚠️ | `groupId = partId` en multipentagrama simple; groups complejos → warning |
| **Capo** | `<capo/fret>`, `<capo/string>` | ❌ | No soportado; warning `UNSUPPORTED_CAPO`; información descartada |
| **Pedal de sustain** | `<pedal type="start"/><pedal type="stop"/>` | ❌ | No soportado; warning `UNSUPPORTED_PEDAL`; información descartada |
| **Arpegios** | `<arpeggiated/>`, `<arpeggiated-type/>` | ⚠️ | Importado como unsupported; warning code `UNSUPPORTED_ARPEGGIO` |
| **Grace notes** | `<grace/>` en `<note>` | ❌ | Error controlado `UNSUPPORTED_GRACE_NOTE`; descartado |
| **Cue notes** | `<cue/>` en `<note>` | ❌ | Error controlado `UNSUPPORTED_CUE_NOTE`; descartado |
| **Unpitched notes** | `<unpitched><display-step/><display-octave/></unpitched>` | ❌ | Error controlado `UNSUPPORTED_UNPITCHED`; descartado |
| **128ava y figuras mayores** | `<type>128th</type>`, `<type>256th</type>` etc. | ❌ | Error controlado `UNSUPPORTED_NOTE_VALUE`; descartado |
| **Alteraciones microtonales** | `<alter>1.5</alter>`, `<alter>0.5</alter>` etc. | ❌ | Error controlado `UNSUPPORTED_ALTERATION`; descartado |
| **Multiple divisions** | Diferentes `divisions` en partes distintas | ⚠️ | Persistente por parte; LCM en exportación si es necesario |
| **Non-standard DOCTYPE** | Cualquier DOCTYPE que no sea MusicXML estándar | ❌ | Bloqueado por seguridad `EXTERNAL_REFERENCE_BLOCKED` o `UNSAFE_XML_DOCTYPE` |
| **score-timewise** | Formato timewise alternativo | ❌ | Error `UNSUPPORTED_SCORETIMEWISE`; solo partwise soportado |

## Tabla de compatibilidad: Exportación (ScoreDocument → MusicXML)

| Categoría | Features LM | Generado en MusicXML | Compatibilidad importación | Comentario |
|-----------|-------------|----------------------|---------------------------|------------|
| **Estructura básica** | score-partwise version | `<score-partwise version="4.0">` + DOCTYPE | ✅ | Parser seguro la parsea sin errores |
| **Identificación** | document.title, document.composer | `<work-title>`, `<creator type="composer"/>` | ✅ | Conservados en identificación |
| **Partes** | document.staves con groupId | `<part>`, `<score-part id="P1">`, `<part-name>` | ✅ | `metadata.parts` restaura instrumentos al exportar con `options.metadata` |
| **Instrumentes** | `metadata.parts[].instruments[]` | `<score-instrument><instrument-name/></score-instrument>` | ✅ | Requiere `options.metadata` en export |
| **Pentagramas** | document.staves.length | `<staves>N</staves>` | ✅ | Cantidad de pentagramas exportados |
| **Claves** | staff[i].clef.type | `<clef><sign>G</sign><line>2</line></clef>` etc. | ✅ | Mapeo treble/bass/alto/tenor/percusión |
| **Armaduras** | staff[i].keySignature.fifths/mode | `<key><fifths>N</fifths><mode>major</mode></key>` | ✅ | fifths -7..7 + mode major/minor |
| **Compases** | measures.length, measures[n].number | `<measure number="N">` | ✅ | Contados 1..N reindexados |
| **Time signature** | measure[i].timeSignature | `<beats>N</beats><beat-type>D</beat-type>` | ✅ | Numerator/denominator exportados |
| **Divisions** | persistente por parte | `<divisions>D</divisions>` | ✅ | Por defecto 1; LCM para parts múltiples |
| **Notas** | measure[i].staves[j].voices[k].events | `<note><pitch><step>...</step><octave>...</octave></pitch><duration>D</duration><type>...</type></note>` | ✅ | Incluye alter, dots, writtenValue |
| **Silencios** | measure[i].staves[j].voices[k].events con type='rest' | `<note><rest/></note><duration>D</duration>` | ✅ | `writtenValue` opcional; `dots` exportado |
| **Acordes** | event.chordNotation con notes[] | `<note><chord/></note>` con `<pitch>` hijos | ✅ | Importación round-trip preserves pitches |
| **Ligaduras** | event.tieStarts/pitches[], event.tieStops/pitches[] + markings `<tied type="start"/>` | `<tie type="start"/>` / `<tie type="stop"/>` + `<tied type="start"/>` / `<tied type="stop">` | ✅ | Ties por pitch preservados |
| **Slurs** | document.slurs[] + getSlurMarkings(event) | `<slur type="start"/>` / `<slur type="stop"/>` | ✅ | Numerados por aparición |
| **Tuplets** | voice[i].tuplets[] con noteCount, theoreticalDivision, baseValue, dots | `<tuplet type="start" number="1" bracket="yes"/>` / `<tuplet type="stop" number="1"/>` con `<actual-notes>N</actual-notes><normal-notes>N</normal-notes>` | ✅ | Formato MusicXML completo |
| **Dinámicas** | event.markings con type='dynamic' y content.value | `<dynamics><p/></dynamics>`, `<dynamics><mf/></dynamics>`, etc. | ✅ | Mapeo de DynamicMark a nombres MusicXML |
| **Articulaciones** | event.markings con type='articulation' y content.type | `<staccato/>`, `<accent/>`, `<tenuto/>`, `<fermata type="upright"/>` | ✅ | Mapeo completo de Articulation types |
| **Tempo (metronome)** | document.tempoBpm o markings con type='tempo' | `<metronome><beat-unit>quarter</beat-unit><per-minute>120</per-minute></metronome>` | ✅ | Exportado; render 4.4 emite `UNSUPPORTED_MARKING` pero conserva BPM en LM |
| **Sound tempo** | `tempo` attribute en `<direction-type><sound/>` | `<sound tempo="120"/>` | ✅ | Atributo directo exportado |
| **Ties entre compases** | ties que cruzan límites de medida | `<tie type="start"/>` en medida N, `<tie type="stop"/>` en medida N+1 | ✅ | Estructura preservada round-trip |
| **Slurs entre compases** | slurs que cruzan límites de medida | `<slur type="start"/>` / `<slur type="stop"/>` en medidas adyacentes | ✅ | Estructura preservada |
| **Barras finales** | `barline.location` = right + `bar-style` = light-heavy | `<barline location="right"><bar-style>light-heavy</bar-style></barline>` | ✅ | Aceptado como barline final estándar |
| **Layout (width, measuresPerSystem)** | `score.layout.width`, `score.layout.measuresPerSystem` | **No se exporta**; si `options.layout` se pasa → warning `LAYOUT_NOT_EXPORTED` | ⚠️ | Documentado, no escrito a XML |
| **Partiturabanner/índice** | document.measures con number | Números de compás reindexados 1..N | ✅ | Reindexación automática; el número original se pierde a favor de la secuencia |
| **Repeats/Endings/Señal/COda** | No hay equivalente directo en modelo LM | **No se exporta**; warning `UNSUPPORTED_REPEAT` + feature + `hasUnsupportedLoss` | ❌ | Información se pierde conscientemente |
| **Pickup measure** | `pickup` flag o `implicit="yes"` | `<barline>` inicial sin type especial; warning `PICKUP_FLAG_NOT_EXPLICIT` si no bandera explícita | ⚠️ | Bandera documentada pero no siempre exportada |
| **Barline styles distintos a light-heavy** | light-heavy, heavy-light, thin-thick etc. | `<bar-style>light-heavy</bar-style>` aceptado;otros → warning `UNSUPPORTED_BAR_STYLE` | ⚠️ | Solo light-heavy garantizado en exportación |
| **Ornaments (trill, mordent)** | No hay equivalente directo | **No se exporta**; warning `UNSUPPORTED_ORNAMENT` + feature + `hasUnsupportedLoss` | ❌ | Información se declara pérdida |
| **Lyrics** | Letras asociadas a notas | `<lyric number="1"><text>Hola</text></lyric>` | ✅ | Letras simples exportadas; lyrics complejas → warning |
| **Ornaments con articulations combinados** | Ambos en mismo evento | Ambas marcas exportadas en `<notations>` | ✅ | Ambas conservadas en estructura anidada |
| **Capo** | No hay equivalente | **No se exporta**; warning `UNSUPPORTED_CAPO` + `hasUnsupportedLoss` | ❌ | Información se declara pérdida |
| **Pedal de sustain** | No hay equivalente | **No se exporta**; warning `UNSUPPORTED_PEDAL` + `hasUnsupportedLoss` | ❌ | Información se declara pérdida |
| **Arpegios** | No hay equivalente | **No se exporta**; warning `UNSUPPORTED_ARPEGGIO` + `hasUnsupportedLoss` | ❌ | Información se declara pérdida |
| **Multiple voices en mismo pentagrama** | voices[] array por pentagrama | `<voice>1</voice>` / `<voice>2</voice>` dentro de `<note>` | ✅ | Voix numeradas 1..N por aparición |
| **Tempo global** | No hay en ScoreDocument base | **No se exporta** a menos que venga de markings de primera medida | ⚠️ | Tempo global solo si está en dirección inicial |

## Matriz de round-trip (LM → MusicXML → LM)

| Escenario | Resultado | Comentario |
|-----------|-----------|------------|
| Do mayor (01) | ✅ Equivalente exacto | Round-trip cerrado |
| Do menor Eb (02) | ✅ Equivalente exacto | Enarmonía preservada Eb4 ≠ D#4 |
| Fa mayor (03) | ✅ Equivalente exacto | Un bemol en clave |
| Sol menor armónica (04) | ✅ Equivalente exacto | F# en clave de minor armónica |
| Piano Sol+Fa (05) | ✅ Equivalente exacto | 2 pentagramas, claves Sol/Fa, metadatos |
| Tresillo (06) | ✅ Equivalente exacto | Tuplet 3:2 conservado |
| Quintillo (07) | ✅ Equivalente exacto | Tuplet 5:4 conservado |
| Dos voces (08) | ✅ Equivalente exacto | Dos voices en mismo pentagrama |
| Ligadura entre compases (09) | ✅ Equivalente exacto | Tie crossing measure barline |
| Cambios de compás (10) | ✅ Equivalente exacto | 4/4 → 3/4 → 6/8 |
| Cambios de armadura (11) | ✅ Equivalente exacto | fifths crecientes 0→1→2 |
| Silencios y puntillos (12) | ✅ Equivalente exacto | writtenValue/dots en silencios |
| Dinámicas y articulaciones (13) | ✅ Equivalente exacto | Dynamics, tempo, articulations, fermata |
| Información no soportada (14) | ✅ Documentado | hasUnsupportedLoss=true; warnings explícitos |
| XML malformado (15) | ❌ Error controlado | No hay round-trip; error XML_MALFORMED |
| Archivo .mxl (16) | ❌ Rechazado | Error MXL_NOT_SUPPORTED; descomprimir y usar .musicxml |

## Limitaciones cruzadas import→export→import

1. **Layout no preservado**: Propiedades de layout (width, measuresPerSystem, staff positions) se documentan con `hasUnsupportedLoss: true` pero no aparecen en el XML exportado ni se reimportan.

2. **Repeats/Endings/Señal/COda**: Se declaran pérdidas en `unsupportedFeatures` y `hasUnsupportedLoss`; el round-trip no los preserva.

3. **Símbolos de acordes**: Si el documento LM tiene acordes tipo chord symbols, se exporta con `<chord/>` pero la sémántica de chord symbol no se conserva; reimportación trata como notas normales.

4. **Tempo render 4.4**: El renderizador VexFlow 4.4 emite `UNSUPPORTED_MARKING` para marcas tempo; el BPM se conserva en el modelo LM pero el render no lo dibuja. Al exportar, el tempo aparece en MusicXML pero al importar y renderizar, el usuario debe esperar el warning.

5. **Grafía enarmoniosa**: `Eb4` ≠ `D#4` se preserva a través de round-trip gracias a `writtenIdentities`. Al exportar, se usa `<alter>-1</alter><octave>4</octave>` con `<step>E</step>`, que al reimportar distingue `Eb4` de `D#4`.

6. **Voices display labels**: Labels de voz (voice labels al inicio de sistema) no se exportan; se documenta `VOICE_DISPLAY_NOT_EXPORTED`.

7. **Tuplas inhomogéneas**: Si las notas dentro de un tuplet tienen duraciones diferentes, el tuplet se marca como `UNSUPPORTED_TUPLET` y se infiere un grupo homogéneo con warning.

## Versión de compatibilidad

- **MusicXML Engine**: `4.5.0`
- **VexFlow Rendering Engine**: `4.4.0`
- **ScoreDocument**: `4.4.0`
- **LM_PHASE_04_5_REPORT**: versión final después de esta ETAPA

## Glosario de códigos de warning

| Código | Significado |
|--------|-------------|
| `UNSUPPORTED_GRACE_NOTE` | Grace note importada/exportada y descartada |
| `UNSUPPORTED_CUE_NOTE` | Cue note importada/exportada y descartada |
| `UNSUPPORTED_UNPITCHED` | Nota unpitched importada/exportada y descartada |
| `UNSUPPORTED_NOTE_VALUE` | Figura rítmica 128ava o mayor importada/exportada y descartada |
| `UNSUPPORTED_ALTERATION` | Alteración microtonal importada/exportada y descartada |
| `UNSUPPORTED_DIRECTION` | Dirección sin evento asociado importada |
| `DIRECTION_WITHOUT_EVENT` | Dirección que no corresponde a ningún evento |
| `LAYOUT_NOT_EXPORTED` | Layout no se escribió a XML de exportación |
| `VOICE_DISPLAY_NOT_EXPORTED` | Visualización de labels de voz no exportada |
| `CHORD_SYMBOL_NOT_EXPORTED` | Símbolos de acordes no exportados a MusicXML |
| `TEMPO_FIELD_NOT_EXPORTED` | Campo tempo no exportable |
| `PICKUP_FLAG_NOT_EXPLICIT` | Flag de anacrusa no explícito |
| `UNSUPPORTED_MARKING_NOT_EXPORTED` | Marca no mapeable a MusicXML |
| `UNSUPPORTED_REPEAT` | Repeats/endings no exportados |
| `UNSUPPORTED_CAPO` | Información de capo no exportada |
| `UNSUPPORTED_PEDAL` | Información de pedal de sustain no exportada |
| `UNSUPPORTED_ORNAMENT` | Ornamentos (trill, mordent) no exportados |
| `UNSUPPORTED_ARPEGGIO` | Arpegios no exportados |
| `UNSUPPORTED_TUPLET` | Tupla inhomogénea inferida |
| `HAS_UNSUPPORTED_LOSS` | Bandera global: se declararon pérdidas irreversibles en el round-trip |
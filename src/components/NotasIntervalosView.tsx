/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Módulo 1 — Notas e Intervalos (placeholder Fase 4).
 */

import { Screen } from '../types';
import { createNote, intervalBetween } from '../lib/music';

interface NotasIntervalosViewProps {
  onNavigate: (screen: Screen) => void;
}

export function NotasIntervalosView({ onNavigate }: NotasIntervalosViewProps) {
  const c = createNote('C', 4);
  const e = createNote('E', 4);
  const g = createNote('G', 4);
  const ivCE = intervalBetween(c, e);
  const ivCG = intervalBetween(c, g);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-2xl font-bold text-white">Notas e Intervalos</h2>
        <button onClick={() => onNavigate('home')} className="text-sm text-violet-400 hover:underline">
          ← Volver al inicio
        </button>
      </div>

      <div className="bg-zinc-900 rounded-xl p-6 border border-zinc-800">
        <h3 className="text-sm font-semibold text-violet-400 mb-4">Motor musical — ejemplo</h3>
        <div className="grid md:grid-cols-3 gap-4 text-sm">
          <div>
            <p className="text-zinc-400 text-xs uppercase tracking-wider">Nota C</p>
            <p className="text-white font-mono">{c.name} {c.octave} (MIDI {c.midi})</p>
          </div>
          <div>
            <p className="text-zinc-400 text-xs uppercase tracking-wider">Intervalo C → E</p>
            <p className="text-white font-mono">{ivCE.name} ({ivCE.semitones} st)</p>
          </div>
          <div>
            <p className="text-zinc-400 text-xs uppercase tracking-wider">Intervalo C → G</p>
            <p className="text-white font-mono">{ivCG.name} ({ivCG.semitones} st)</p>
          </div>
        </div>
      </div>

      <div className="mt-8 p-6 bg-zinc-900/50 rounded-xl border border-zinc-800/50">
        <p className="text-zinc-400 text-sm">
          Este módulo se completará en la <strong>Fase 4</strong> (desarrollo de herramientas musicales),
          con visualización en teclado y pentagrama, notación latina y anglosajona, y reproducción de audio.
        </p>
      </div>
    </div>
  );
}

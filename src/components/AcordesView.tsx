/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Módulo 2 — Constructor y Explorador de Acordes (placeholder Fase 4).
 */

import { Screen } from '../types';
import { buildChord } from '../lib/music';

interface AcordesViewProps {
  onNavigate: (screen: Screen) => void;
}

export function AcordesView({ onNavigate }: AcordesViewProps) {
  const cmaj = buildChord('C', 'major', 4);
  const cmaj7 = buildChord('C', 'maj7', 4);
  const dm7 = buildChord('D', 'm7', 4);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-2xl font-bold text-white">Constructor de Acordes</h2>
        <button onClick={() => onNavigate('home')} className="text-sm text-violet-400 hover:underline">
          ← Volver al inicio
        </button>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        {[cmaj, cmaj7, dm7].map((chord) => (
          <div key={chord.name} className="bg-zinc-900 rounded-xl p-5 border border-zinc-800">
            <h3 className="text-lg font-bold text-violet-300">{chord.name}</h3>
            <p className="text-zinc-400 text-sm font-mono mt-1">
              {chord.notes.map((n) => n.name).join(' ')}
            </p>
            <p className="text-xs text-zinc-500 mt-2">Cifrado: {chord.symbol}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 p-6 bg-zinc-900/50 rounded-xl border border-zinc-800/50">
        <p className="text-zinc-400 text-sm">
          Este módulo se completará en la <strong>Fase 4</strong>, con teclado de piano interactivo,
          diagrama de guitarra, pentagrama, inversiones y posiciones abiertas/cerradas.
        </p>
      </div>
    </div>
  );
}

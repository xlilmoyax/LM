/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Módulo 3 — Escalas y Modos (placeholder Fase 4).
 */

import { Screen } from '../types';
import { buildScale } from '../lib/music';

interface EscalasViewProps {
  onNavigate: (screen: Screen) => void;
}

export function EscalasView({ onNavigate }: EscalasViewProps) {
  const cMajor = buildScale('C', 'major', 4);
  const aMinor = buildScale('A', 'minor-natural', 4);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-2xl font-bold text-white">Escalas y Modos</h2>
        <button onClick={() => onNavigate('home')} className="text-sm text-violet-400 hover:underline">
          ← Volver al inicio
        </button>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-zinc-900 rounded-xl p-5 border border-zinc-800">
          <h3 className="text-lg font-bold text-violet-300">{cMajor.root.name} Mayor</h3>
          <p className="text-zinc-400 text-sm font-mono mt-1">{cMajor.notes.map((n) => n.name).join(' ')}</p>
          <p className="text-xs text-zinc-500 mt-2">Grados: {cMajor.degrees.join(' ')}</p>
        </div>
        <div className="bg-zinc-900 rounded-xl p-5 border border-zinc-800">
          <h3 className="text-lg font-bold text-violet-300">{aMinor.root.name} Menor Natural</h3>
          <p className="text-zinc-400 text-sm font-mono mt-1">{aMinor.notes.map((n) => n.name).join(' ')}</p>
          <p className="text-xs text-zinc-500 mt-2">Grados: {aMinor.degrees.join(' ')}</p>
        </div>
      </div>

      <div className="mt-8 p-6 bg-zinc-900/50 rounded-xl border border-zinc-800/50">
        <p className="text-zinc-400 text-sm">
          Este módulo se completará en la <strong>Fase 4</strong>, con todas las escalas del Documento Maestro,
          relación entre escalas, acordes construibles y reproducción sonora.
        </p>
      </div>
    </div>
  );
}

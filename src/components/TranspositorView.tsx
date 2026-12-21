/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Módulo 7 — Transpositor Musical (placeholder Fase 4).
 */

import { Screen } from '../types';

interface TranspositorViewProps {
  onNavigate: (screen: Screen) => void;
}

export function TranspositorView({ onNavigate }: TranspositorViewProps) {
  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-2xl font-bold text-white">Transpositor Musical</h2>
        <button onClick={() => onNavigate('home')} className="text-sm text-violet-400 hover:underline">
          ← Volver al inicio
        </button>
      </div>

      <div className="bg-zinc-900 rounded-xl p-8 border border-zinc-800 text-center">
        <div className="text-4xl mb-4">🔀</div>
        <h3 className="text-xl font-semibold text-white mb-2">Cambio de tonalidad</h3>
        <p className="text-sm text-zinc-400 max-w-md mx-auto">
          Transpone acordes y progresiones manteniendo las relaciones interválicas.
        </p>
      </div>
    </div>
  );
}

/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Módulo 5 — Constructor de Progresiones Armónicas (placeholder Fase 4).
 */

import { Screen } from '../types';

interface ProgresionesViewProps {
  onNavigate: (screen: Screen) => void;
}

export function ProgresionesView({ onNavigate }: ProgresionesViewProps) {
  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-2xl font-bold text-white">Progresiones Armónicas</h2>
        <button onClick={() => onNavigate('home')} className="text-sm text-violet-400 hover:underline">
          ← Volver al inicio
        </button>
      </div>

      <div className="bg-zinc-900 rounded-xl p-8 border border-zinc-800 text-center">
        <div className="text-4xl mb-4">🎼</div>
        <h3 className="text-xl font-semibold text-white mb-2">Editor visual de progresiones</h3>
        <p className="text-sm text-zinc-400 max-w-md mx-auto mb-6">
          Selecciona tonalidad, incorpora acordes por grados romanos, modifica inversiones y reproduce.
        </p>
        <button className="px-4 py-2 bg-violet-600 text-white rounded-md hover:bg-violet-500 disabled:opacity-50 disabled:cursor-not-allowed">
          Próximamente (Fase 4)
        </button>
      </div>
    </div>
  );
}

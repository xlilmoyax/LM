/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Módulo 4 — Círculo de Quintas (placeholder Fase 4).
 */

import { Screen } from '../types';

interface CirculoQuintasViewProps {
  onNavigate: (screen: Screen) => void;
}

export function CirculoQuintasView({ onNavigate }: CirculoQuintasViewProps) {
  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-2xl font-bold text-white">Círculo de Quintas</h2>
        <button onClick={() => onNavigate('home')} className="text-sm text-violet-400 hover:underline">
          ← Volver al inicio
        </button>
      </div>

      <div className="flex justify-center items-center min-h-[400px]">
        <div className="bg-zinc-900 rounded-full p-8 border border-zinc-800 flex flex-col items-center gap-4 text-center">
          <div className="text-4xl font-bold text-white">🔄</div>
          <h3 className="text-xl font-semibold text-white mb-2">Círculo interactivo</h3>
          <p className="text-sm text-zinc-400 max-w-xs">
            Tonalidades mayores y menores, armaduras de clave, relativos menores y acordes diatónicos.
          </p>
        </div>
      </div>

      <div className="mt-8 p-6 bg-zinc-900/50 rounded-xl border border-zinc-800/50">
        <p className="text-zinc-400 text-sm">
          Este módulo se completará en la <strong>Fase 4</strong>, con círculo interactivo, identificación
          de tonalidades y relaciones armónicas.
        </p>
      </div>
    </div>
  );
}

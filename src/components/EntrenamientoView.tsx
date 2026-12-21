/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Módulo 8 — Entrenamiento Auditivo (placeholder Fase 6).
 */

import { Screen } from '../types';

interface EntrenamientoViewProps {
  onNavigate: (screen: Screen) => void;
}

export function EntrenamientoView({ onNavigate }: EntrenamientoViewProps) {
  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-2xl font-bold text-white">Entrenamiento Auditivo</h2>
        <button onClick={() => onNavigate('home')} className="text-sm text-violet-400 hover:underline">
          ← Volver al inicio
        </button>
      </div>

      <div className="bg-zinc-900 rounded-xl p-8 border border-zinc-800 text-center">
        <div className="text-4xl mb-4">👂</div>
        <h3 className="text-xl font-semibold text-white mb-2">Ejercicios de oído relativo</h3>
        <p className="text-sm text-zinc-400 max-w-md mx-auto">
          Reconocimiento de intervalos, acordes, escalas y progresiones con seguimiento de progreso.
        </p>
      </div>
    </div>
  );
}

/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Vista de perfil de usuario (placeholder).
 */

import { Screen } from '../types';

interface PerfilViewProps {
  onNavigate: (screen: Screen) => void;
}

export function PerfilView({ onNavigate }: PerfilViewProps) {
  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="bg-zinc-900 rounded-xl p-8 border border-zinc-800 text-center">
        <div className="w-16 h-16 rounded-full bg-violet-600 flex items-center justify-center mx-auto mb-4 text-xl">
          U
        </div>
        <h2 className="text-xl font-bold text-white mb-1">Usuario</h2>
        <p className="text-sm text-zinc-400 mb-6">correo@ejemplo.com</p>

        <div className="text-left space-y-3">
          <div className="p-3 rounded bg-zinc-800 border border-zinc-800/50">
            <p className="text-xs text-zinc-500 uppercase tracking-wider mb-1">Nivel</p>
            <p className="text-sm text-white">Principiante</p>
          </div>
          <div className="p-3 rounded bg-zinc-800 border border-zinc-800/50">
            <p className="text-xs text-zinc-500 uppercase tracking-wider mb-1">Membresía</p>
            <p className="text-sm text-white">Ninguno</p>
          </div>
        </div>

        <div className="mt-8 flex gap-3">
          <button onClick={() => onNavigate('home')} className="flex-1 px-4 py-2 bg-zinc-800 text-white rounded-md hover:bg-zinc-700">
            Volver al inicio
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Vista de registro (placeholder — conectar con Supabase Auth).
 */

import { Screen } from '../types';

interface RegistroViewProps {
  onNavigate: (screen: Screen) => void;
}

export function RegistroView({ onNavigate }: RegistroViewProps) {
  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="bg-zinc-900 rounded-xl p-8 border border-zinc-800 text-center">
        <h2 className="text-2xl font-bold text-white mb-6">Crear cuenta</h2>
        <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
          <div className="text-left">
            <label className="block text-sm font-medium text-zinc-300 mb-1">Nombre completo</label>
            <input
              type="text"
              className="w-full px-3 py-2 rounded bg-zinc-800 border border-zinc-700 text-white focus:outline-none focus:border-violet-500"
              placeholder="Juan Pérez"
            />
          </div>
          <div className="text-left">
            <label className="block text-sm font-medium text-zinc-300 mb-1">Correo electrónico</label>
            <input
              type="email"
              className="w-full px-3 py-2 rounded bg-zinc-800 border border-zinc-700 text-white focus:outline-none focus:border-violet-500"
              placeholder="correo@ejemplo.com"
            />
          </div>
          <div className="text-left">
            <label className="block text-sm font-medium text-zinc-300 mb-1">Contraseña</label>
            <input
              type="password"
              className="w-full px-3 py-2 rounded bg-zinc-800 border border-zinc-700 text-white focus:outline-none focus:border-violet-500"
              placeholder="••••••••"
            />
          </div>
          <button
            type="submit"
            className="w-full px-4 py-2 bg-violet-600 text-white rounded-md font-medium hover:bg-violet-500 disabled:opacity-50 disabled:cursor-not-allowed"
            disabled
          >
            Crear cuenta
          </button>
        </form>
        <p className="mt-6 text-xs text-zinc-500">
          ¿Ya tienes cuenta?{' '}
          <button onClick={() => onNavigate('login')} className="text-violet-400 hover:underline font-medium">
            Inicia sesión
          </button>
        </p>
      </div>
    </div>
  );
}

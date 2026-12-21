/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Vista de inicio de sesión (placeholder — conectar con Supabase Auth).
 */

import { Screen } from '../types';

interface LoginViewProps {
  onNavigate: (screen: Screen) => void;
}

export function LoginView({ onNavigate }: LoginViewProps) {
  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="bg-zinc-900 rounded-xl p-8 border border-zinc-800 text-center">
        <h2 className="text-2xl font-bold text-white mb-6">Iniciar sesión</h2>
        <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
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
            Iniciar sesión
          </button>
        </form>
        <p className="mt-6 text-xs text-zinc-500">
          ¿No tienes cuenta?{' '}
          <button onClick={() => onNavigate('registro')} className="text-violet-400 hover:underline font-medium">
            Regístrate
          </button>
        </p>
        <p className="mt-2 text-xs text-zinc-500">
          Conectar con Supabase Auth en la siguiente fase.
        </p>
      </div>
    </div>
  );
}

/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Footer de LM.
 */

import { Screen } from '../types';

interface FooterProps {
  onNavigate: (screen: Screen) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-zinc-800 bg-zinc-950 mt-auto">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 text-sm text-zinc-500">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-zinc-300">LM</span>
            <span className="text-zinc-500">Teoría musical, acordes y armonía</span>
          </div>
          <div className="flex gap-6">
            <button
              onClick={() => onNavigate('home')}
              className="hover:text-violet-400 transition-colors"
            >
              Inicio
            </button>
            <button
              onClick={() => onNavigate('academia')}
              className="hover:text-violet-400 transition-colors"
            >
              Academia
            </button>
            <p className="text-xs">© 2026 LM — Plataforma de teoría musical</p>
          </div>
        </div>
      </div>
    </footer>
  );
}

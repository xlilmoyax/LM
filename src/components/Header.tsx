/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Header de LM — navegación principal.
 */

import { Screen } from '../types';
import { Logo } from './ui/Logo';

interface HeaderProps {
  currentScreen: Screen;
  onNavigate: (screen: Screen) => void;
  isLoggedIn: boolean;
}

export function Header({ currentScreen, onNavigate, isLoggedIn }: HeaderProps) {
  const navItems: Array<{ screen: Screen; label: string }> = [
    { screen: 'home', label: 'Inicio' },
    { screen: 'notas-intervalos', label: 'Notas e Intervalos' },
    { screen: 'acordes', label: 'Acordes' },
    { screen: 'escalas', label: 'Escalas y Modos' },
    { screen: 'circulo-quintas', label: 'Círculo de Quintas' },
    { screen: 'progresiones', label: 'Progresiones' },
    { screen: 'analizador', label: 'Analizador Armónico' },
    { screen: 'transpositor', label: 'Transpositor' },
    { screen: 'entrenamiento', label: 'Entrenamiento Auditivo' },
    { screen: 'academia', label: 'Academia' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-800 bg-zinc-950/80 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="font-bold text-xl tracking-tight text-white">LM</span>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium">
            {navItems.map((item) => (
              <button
                key={item.screen}
                onClick={() => onNavigate(item.screen)}
                className={`px-3 py-2 rounded-md transition-colors ${
                  currentScreen === item.screen
                    ? 'bg-violet-600 text-white'
                    : 'text-zinc-400 hover:text-violet-300 hover:bg-zinc-800'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            {isLoggedIn ? (
              <button
                onClick={() => onNavigate('perfil')}
                className="flex items-center gap-2 px-3 py-2 rounded-md bg-zinc-800 text-zinc-200 hover:bg-zinc-700 text-sm font-medium"
              >
                Perfil
              </button>
            ) : (
              <button
                onClick={() => onNavigate('login')}
                className="px-4 py-2 rounded-md bg-violet-600 text-white hover:bg-violet-500 text-sm font-medium transition-colors"
              >
                Iniciar sesión
              </button>
            )}
          </div>
        </div>

        {/* Navegación móvil */}
        <div className="md:hidden flex justify-between items-center py-3 border-t border-zinc-800">
          <button
            onClick={() => onNavigate('home')}
            className={`text-sm ${currentScreen === 'home' ? 'text-violet-400' : 'text-zinc-400'}`}
          >
            Inicio
          </button>
          <button
            onClick={() => onNavigate(isLoggedIn ? 'perfil' : 'login')}
            className={`text-sm ${currentScreen === 'perfil' || currentScreen === 'login' ? 'text-violet-400' : 'text-zinc-400'}`}
          >
            {isLoggedIn ? 'Perfil' : 'Sesión'}
          </button>
        </div>
      </div>
    </header>
  );
}

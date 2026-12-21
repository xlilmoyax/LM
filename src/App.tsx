/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Componente raíz de LM — Plataforma de teoría musical, acordes y armonía.
 * Router basado en hash con las pantallas definidas en el Documento Maestro v1.0.
 */

import { useState, useEffect } from 'react';
import { Screen } from './types';
import { isSupabaseConfigured, supabase } from './lib/supabaseClient';

/* Componentes (vistas) — se irán implementando por módulo según el plan de fases */
import { HomeView } from './components/HomeView';
import { NotasIntervalosView } from './components/NotasIntervalosView';
import { AcordesView } from './components/AcordesView';
import { EscalasView } from './components/EscalasView';
import { CirculoQuintasView } from './components/CirculoQuintasView';
import { ProgresionesView } from './components/ProgresionesView';
import { AnalizadorView } from './components/AnalizadorView';
import { TranspositorView } from './components/TranspositorView';
import { EntrenamientoView } from './components/EntrenamientoView';
import { AcademiaView } from './components/AcademiaView';
import { LoginView } from './components/LoginView';
import { RegistroView } from './components/RegistroView';
import { PerfilView } from './components/PerfilView';
import { Header } from './components/Header';
import { Footer } from './components/Footer';

const SCREEN_HASHES: Screen[] = [
  'home',
  'notas-intervalos',
  'acordes',
  'escalas',
  'circulo-quintas',
  'progresiones',
  'analizador',
  'transpositor',
  'entrenamiento',
  'academia',
  'login',
  'registro',
  'perfil',
];

function getScreenFromHash(hash: string): Screen {
  const normalized = hash.replace('#', '');
  return SCREEN_HASHES.includes(normalized as Screen) ? (normalized as Screen) : 'home';
}

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<Screen>(() => getScreenFromHash(window.location.hash));
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      setIsLoggedIn(Boolean(data.session));
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsLoggedIn(Boolean(session));
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  // Sincronizar estado de pantalla con el hash del navegador.
  useEffect(() => {
    const onHashChange = () => {
      const screen = getScreenFromHash(window.location.hash);
      setCurrentScreen(screen);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const desiredHash = `#${currentScreen}`;
    if (window.location.hash !== desiredHash) {
      history.replaceState(null, '', desiredHash);
    }
  }, [currentScreen]);

  const navigateTo = (screen: Screen) => {
    setCurrentScreen(screen);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (screen: Screen) => {
    if (screen === 'perfil' && !isLoggedIn) {
      navigateTo('login');
    } else {
      navigateTo(screen);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col selection:bg-violet-500 selection:text-zinc-950">
      <Header currentScreen={currentScreen} onNavigate={handleNavigate} isLoggedIn={isLoggedIn} />

      <main className="flex-grow">
        {currentScreen === 'home' && <HomeView onNavigate={handleNavigate} />}
        {currentScreen === 'notas-intervalos' && <NotasIntervalosView onNavigate={handleNavigate} />}
        {currentScreen === 'acordes' && <AcordesView onNavigate={handleNavigate} />}
        {currentScreen === 'escalas' && <EscalasView onNavigate={handleNavigate} />}
        {currentScreen === 'circulo-quintas' && <CirculoQuintasView onNavigate={handleNavigate} />}
        {currentScreen === 'progresiones' && <ProgresionesView onNavigate={handleNavigate} />}
        {currentScreen === 'analizador' && <AnalizadorView onNavigate={handleNavigate} />}
        {currentScreen === 'transpositor' && <TranspositorView onNavigate={handleNavigate} />}
        {currentScreen === 'entrenamiento' && <EntrenamientoView onNavigate={handleNavigate} />}
        {currentScreen === 'academia' && <AcademiaView onNavigate={handleNavigate} />}
        {currentScreen === 'login' && <LoginView onNavigate={handleNavigate} />}
        {currentScreen === 'registro' && <RegistroView onNavigate={handleNavigate} />}
        {currentScreen === 'perfil' && <PerfilView onNavigate={handleNavigate} />}
      </main>

      <Footer onNavigate={handleNavigate} />
    </div>
  );
}

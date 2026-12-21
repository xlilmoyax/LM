/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Vista de inicio de LM — demo del motor musical.
 */

import { Screen } from '../types';
import { buildScale, buildChord, createNote } from '../lib/music';

interface HomeViewProps {
  onNavigate: (screen: Screen) => void;
}

export function HomeView({ onNavigate }: HomeViewProps) {
  // Demo del motor musical (única fuente de verdad).
  const scale = buildScale('C', 'major', 4);
  const chord = buildChord('C', 'maj7', 4);
  const note = createNote('C', 4);

  const modules: Array<{ screen: Screen; title: string; desc: string }> = [
    { screen: 'notas-intervalos', title: 'Notas e Intervalos', desc: 'Explora las doce notas y sus relaciones interválicas.' },
    { screen: 'acordes', title: 'Constructor de Acordes', desc: 'Construye, invierte y escucha acordes de todo tipo.' },
    { screen: 'escalas', title: 'Escalas y Modos', desc: 'Mayor, menores, pentatónicas, blues y modos griegos.' },
    { screen: 'circulo-quintas', title: 'Círculo de Quintas', desc: 'Tonalidades, armaduras y acordes diatónicos.' },
    { screen: 'progresiones', title: 'Progresiones Armónicas', desc: 'Crea y experimenta con progresiones por grados.' },
    { screen: 'analizador', title: 'Analizador Armónico', desc: 'Ingresa acordes y obtén su análisis musical.' },
    { screen: 'transpositor', title: 'Transpositor', desc: 'Cambia progresiones de tonalidad manteniendo intervalos.' },
    { screen: 'entrenamiento', title: 'Entrenamiento Auditivo', desc: 'Reconocimiento de intervalos, acordes y escalas.' },
    { screen: 'academia', title: 'Academia Musical', desc: 'Cursos estructurados por niveles.' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="text-center mb-12">
        <h1 className="text-4xl md:text-5xl font-bold text-white mb-4 tracking-tight">
          LM
        </h1>
        <p className="text-lg text-zinc-400 max-w-2xl mx-auto">
          Plataforma integral de teoría musical, acordes y armonía. Aprende, comprende y aplica la música.
        </p>
      </div>

      {/* Demo del motor */}
      <div className="grid md:grid-cols-3 gap-6 mb-12">
        <div className="bg-zinc-900 rounded-xl p-6 border border-zinc-800">
          <h3 className="text-sm font-semibold text-violet-400 mb-2">Motor — Nota</h3>
          <p className="text-zinc-300 text-sm">{note.name} {note.octave} · MIDI {note.midi}</p>
        </div>
        <div className="bg-zinc-900 rounded-xl p-6 border border-zinc-800">
          <h3 className="text-sm font-semibold text-violet-400 mb-2">Motor — Escala</h3>
          <p className="text-zinc-300 text-sm">{scale.root.name} {scale.type} · {scale.notes.map((n) => n.name).join(' ')}</p>
        </div>
        <div className="bg-zinc-900 rounded-xl p-6 border border-zinc-800">
          <h3 className="text-sm font-semibold text-violet-400 mb-2">Motor — Acorde</h3>
          <p className="text-zinc-300 text-sm">{chord.name} · {chord.notes.map((n) => n.name).join(' ')}</p>
        </div>
      </div>

      {/* Módulos */}
      <h2 className="text-2xl font-bold text-white mb-8">Módulos</h2>
      <div className="grid md:grid-cols-3 lg:grid-cols-4 gap-6">
        {modules.map((m) => (
          <button
            key={m.screen}
            onClick={() => onNavigate(m.screen)}
            className="group bg-zinc-900 rounded-xl p-6 border border-zinc-800 hover:border-violet-500/50 hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <div className="w-10 h-10 rounded-lg bg-violet-600/10 flex items-center justify-center mb-4 group-hover:bg-violet-600/20 transition-colors">
              <span className="text-lg">🎵</span>
            </div>
            <h3 className="font-semibold text-white mb-1">{m.title}</h3>
            <p className="text-sm text-zinc-400">{m.desc}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Cliente de Supabase y mapeos snake_case <-> camelType.
 * Sigue la convención del proyecto: Supabase es la fuente autoritativa cuando responde.
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { RegisteredUser } from '../types';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

let supabaseInstance: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!supabaseInstance) {
    supabaseInstance = createClient(supabaseUrl!, supabaseAnonKey!);
  }
  return supabaseInstance;
}

export const supabase = getSupabase();

/* ==================== MAPEOS ==================== */

/**
 * Mapea una fila de la tabla `users` de Supabase (snake_case) a RegisteredUser (camelCase).
 */
export function mapRowToUser(row: any): RegisteredUser {
  return {
    id: row.id,
    fullname: row.fullname,
    email: row.email,
    level: row.level ?? 'beginner',
    membership: row.membership ?? 'ninguno',
    createdAt: row.created_at,
    favoriteChords: row.favorite_chords ?? [],
    savedProgressions: row.saved_progressions ?? [],
  };
}

/**
 * Mapea RegisteredUser a payload para insertar/actualizar en Supabase (snake_case).
 */
export function mapUserToRow(user: RegisteredUser): any {
  return {
    id: user.id,
    fullname: user.fullname,
    email: user.email,
    level: user.level,
    membership: user.membership,
    created_at: user.createdAt,
    favorite_chords: user.favoriteChords ?? [],
    saved_progressions: user.savedProgressions ?? [],
  };
}

/* ==================== HELPERS DE AUTENTICACIÓN ==================== */

export async function signIn(email: string, password: string) {
  if (!supabase) throw new Error('Supabase no está configurado.');
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  return { data, error };
}

export async function signUp(email: string, password: string, userData?: any) {
  if (!supabase) throw new Error('Supabase no está configurado.');
  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: userData } });
  return { data, error };
}

export async function signOut() {
  if (!supabase) throw new Error('Supabase no está configurado.');
  const { error } = await supabase.auth.signOut();
  return { error };
}

export async function getSession() {
  if (!supabase) return { data: { session: null }, error: null };
  const { data, error } = await supabase.auth.getSession();
  return { data, error };
}

export async function onAuthStateChange(callback: (event: string, session: any) => void) {
  if (!supabase) {
    return { data: { subscription: { unsubscribe: () => {} } as any } };
  }
  const { data } = supabase.auth.onAuthStateChange(callback);
  return { data };
}

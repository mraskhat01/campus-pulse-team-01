import { supabase, isConfigured } from './supabase.js';

export async function signUp(email, password) {
  if (!isConfigured) throw new Error('Сначала настройте файл .env.local и подключите Supabase.');
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
  return data;
}
export async function signIn(email, password) {
  if (!isConfigured) throw new Error('Сначала настройте файл .env.local и подключите Supabase.');
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}
export async function signOut() {
  if (!isConfigured) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
export async function getSession() {
  if (!isConfigured) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
}

import { supabase, isConfigured } from './supabase.js';

function requireClient() {
  if (!isConfigured) throw new Error('Supabase ещё не подключён. Заполните .env.local.');
}
export async function getEvents({ mine = false, userId = null } = {}) {
  requireClient();
  let query = supabase.from('events').select('*').order('starts_at', { ascending: true });
  if (mine) query = query.eq('creator_id', userId).order('created_at', { ascending: false });
  else query = query.eq('status', 'published');
  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}
export async function getMyMembership(eventId, userId) {
  requireClient();
  const { data, error } = await supabase.from('event_members').select('event_id').eq('event_id', eventId).eq('user_id', userId).maybeSingle();
  if (error) throw error;
  return Boolean(data);
}
export async function getMemberCount(eventId) {
  requireClient();
  const { data, error } = await supabase.rpc('get_event_member_count', { target_event_id: eventId });
  if (error) throw error;
  return Number(data ?? 0);
}
export async function saveEvent(payload, eventId = null) {
  requireClient();
  const result = eventId
    ? await supabase.from('events').update(payload).eq('id', eventId).select().single()
    : await supabase.from('events').insert(payload).select().single();
  if (result.error) throw result.error;
  return result.data;
}
export async function removeEvent(eventId) {
  requireClient();
  const { error } = await supabase.from('events').delete().eq('id', eventId);
  if (error) throw error;
}
export async function joinEvent(eventId, userId) {
  requireClient();
  const { error } = await supabase.from('event_members').insert({ event_id: eventId, user_id: userId });
  if (error) throw error;
}
export async function leaveEvent(eventId, userId) {
  requireClient();
  const { error } = await supabase.from('event_members').delete().eq('event_id', eventId).eq('user_id', userId);
  if (error) throw error;
}

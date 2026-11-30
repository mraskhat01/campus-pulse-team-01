import { supabase, isConfigured } from './supabase.js';
import { signUp, signIn, signOut, getSession } from './auth.js';
import { getEvents, getMyMembership, getMemberCount, saveEvent, removeEvent, joinEvent, leaveEvent } from './events.js';

const $ = (id) => document.getElementById(id);
let session = null;
let events = [];
let myEvents = [];
let selectedEvent = null;
let authMode = 'login';

const esc = (value = '') => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dateText = value => new Intl.DateTimeFormat('ru-RU', { dateStyle: 'long', timeStyle: 'short' }).format(new Date(value));
const message = (id, text = '', type = '') => { $(id).textContent = text; $(id).className = `form-message ${type}`; };

export async function initApp() {
  bindEvents();
  if (!isConfigured) {
    $('statusMessage').textContent = 'Демонстрационный интерфейс загружен. Для работы с реальными данными подключите Supabase по инструкции в README.';
    $('eventCount').textContent = 'Ожидает подключения';
    $('eventsGrid').innerHTML = `<div class="empty-state"><b>Подключите Supabase</b><p>После настройки базы данных здесь появятся реальные мероприятия.</p></div>`;
    return;
  }
  try {
    session = await getSession();
    updateSessionUI();
    supabase.auth.onAuthStateChange((_event, newSession) => {
      session = newSession;
      updateSessionUI();
      setTimeout(() => refreshAll(), 0);
    });
    await refreshAll();
  } catch (error) { showError(error); }
}
function bindEvents() {
  $('authOpen').addEventListener('click', () => openAuth('login'));
  $('logoutBtn').addEventListener('click', async () => { try { await signOut(); } catch (e) { showError(e); } });
  $('authSwitch').addEventListener('click', () => openAuth(authMode === 'login' ? 'signup' : 'login'));
  $('authForm').addEventListener('submit', handleAuth);
  $('eventForm').addEventListener('submit', handleSaveEvent);
  $('createEventBtn').addEventListener('click', () => openEventForm());
  $('retryBtn').addEventListener('click', refreshAll);
  ['searchInput','categoryFilter','sortSelect','futureOnly'].forEach(id => $(id).addEventListener('input', renderEvents));
  $('joinBtn').addEventListener('click', handleJoin);
  $('editBtn').addEventListener('click', () => openEventForm(selectedEvent));
  $('deleteBtn').addEventListener('click', handleDelete);
  document.querySelectorAll('[data-close]').forEach(btn => btn.addEventListener('click', () => $(btn.dataset.close).close()));
  ['authDialog','eventDialog','detailDialog'].forEach(id => $(id).addEventListener('click', e => { if (e.target === $(id)) $(id).close(); }));
}
function updateSessionUI() {
  const user = session?.user;
  $('sessionLabel').textContent = user ? user.email : 'Гость';
  $('authOpen').hidden = Boolean(user);
  $('logoutBtn').hidden = !user;
  $('myEventsLink').hidden = !user;
  $('my-events').hidden = !user;
}
async function refreshAll() {
  if (!isConfigured) return;
  $('statusMessage').textContent = 'Загружаем мероприятия…';
  try {
    events = await getEvents();
    myEvents = session?.user ? await getEvents({ mine: true, userId: session.user.id }) : [];
    $('statusMessage').textContent = '';
    renderEvents(); renderMyEvents();
  } catch (error) { $('statusMessage').textContent = `Не удалось загрузить данные: ${error.message}`; }
}
function renderEvents() {
  const search = $('searchInput').value.trim().toLowerCase();
  const category = $('categoryFilter').value;
  const futureOnly = $('futureOnly').checked;
  const sort = $('sortSelect').value;
  let list = events.filter(e => e.title.toLowerCase().includes(search) && (category === 'all' || e.category === category) && (!futureOnly || new Date(e.starts_at) >= new Date()));
  list.sort((a,b) => sort === 'latest' ? new Date(b.created_at) - new Date(a.created_at) : new Date(a.starts_at) - new Date(b.starts_at));
  $('eventCount').textContent = `${list.length} ${list.length === 1 ? 'событие' : 'событий'}`;
  $('eventsGrid').innerHTML = list.length ? list.map(cardHTML).join('') : `<div class="empty-state"><b>Пока ничего не найдено</b><p>Измените параметры поиска или загляните позже.</p></div>`;
  $('eventsGrid').querySelectorAll('[data-event]').forEach(btn => btn.addEventListener('click', () => openDetails(btn.dataset.event)));
}
function renderMyEvents() {
  $('myEventsGrid').innerHTML = myEvents.length ? myEvents.map(e => cardHTML(e, true)).join('') : `<div class="empty-state"><b>У вас пока нет событий</b><p>Создайте первое мероприятие.</p></div>`;
  $('myEventsGrid').querySelectorAll('[data-event]').forEach(btn => btn.addEventListener('click', () => openDetails(btn.dataset.event, true)));
}
function cardHTML(e, mine = false) {
  const count = '—';
  return `<article class="event-card"><div class="card-art ${esc(e.cover_style || 'violet')}"><span>${esc(e.category)}</span><b>✦</b></div><div class="card-content"><div class="card-date">${esc(dateText(e.starts_at))}</div><h3>${esc(e.title)}</h3><p>${esc(e.location)}</p><div class="card-bottom"><span>♧ Участники: в подробностях</span>${mine ? `<span class="status-pill">${esc(e.status)}</span>` : ''}<button class="arrow-button" data-event="${esc(e.id)}" data-mine="${mine}">Подробнее →</button></div></div></article>`;
}
function openAuth(mode) {
  authMode = mode;
  $('authTitle').textContent = mode === 'login' ? 'Вход в аккаунт' : 'Создать аккаунт';
  $('authSubmit').textContent = mode === 'login' ? 'Войти' : 'Зарегистрироваться';
  $('authSwitchText').textContent = mode === 'login' ? 'Нет аккаунта?' : 'Уже зарегистрированы?';
  $('authSwitch').textContent = mode === 'login' ? 'Зарегистрироваться' : 'Войти';
  $('authPassword').autocomplete = mode === 'login' ? 'current-password' : 'new-password';
  message('authMessage'); $('authDialog').showModal();
}
async function handleAuth(e) {
  e.preventDefault(); message('authMessage','Обрабатываем запрос…');
  try {
    const email = $('authEmail').value.trim(); const password = $('authPassword').value;
    const result = authMode === 'login' ? await signIn(email,password) : await signUp(email,password);
    if (authMode === 'signup' && !result.session) message('authMessage','Регистрация выполнена. Проверьте почту для подтверждения аккаунта.','success');
    else { session = result.session; $('authDialog').close(); updateSessionUI(); await refreshAll(); }
  } catch (error) { message('authMessage', error.message, 'error'); }
}
function openEventForm(event = null) {
  if (!session?.user) { openAuth('login'); return; }
  $('eventForm').reset(); $('eventId').value = event?.id || '';
  $('eventDialogTitle').textContent = event ? 'Редактировать событие' : 'Новое мероприятие';
  if (event) {
    $('eventTitle').value = event.title; $('eventDescription').value = event.description; $('eventCategory').value = event.category;
    const local = new Date(new Date(event.starts_at).getTime() - new Date().getTimezoneOffset()*60000).toISOString().slice(0,16);
    $('eventDate').value = local; $('eventLocation').value = event.location; $('eventCover').value = event.cover_style || 'violet'; $('eventStatus').value = event.status;
  }
  $('eventDate').min = new Date(Date.now() - new Date().getTimezoneOffset()*60000).toISOString().slice(0,16);
  message('eventMessage'); $('detailDialog').close(); $('eventDialog').showModal();
}
async function handleSaveEvent(e) {
  e.preventDefault();
  const id = $('eventId').value;
  const startsAt = new Date($('eventDate').value);
  if (startsAt <= new Date()) return message('eventMessage','Дата мероприятия должна быть в будущем.','error');
  const payload = { title: $('eventTitle').value.trim(), description: $('eventDescription').value.trim(), category: $('eventCategory').value, starts_at: startsAt.toISOString(), location: $('eventLocation').value.trim(), cover_style: $('eventCover').value, status: $('eventStatus').value };
  if (payload.title.length < 5 || payload.description.length < 15) return message('eventMessage','Проверьте длину названия и описания.','error');
  if (!id) payload.creator_id = session.user.id;
  try { await saveEvent(payload,id || null); $('eventDialog').close(); await refreshAll(); } catch (error) { message('eventMessage',error.message,'error'); }
}
async function openDetails(id, mine = false) {
  selectedEvent = [...events,...myEvents].find(e => e.id === id);
  if (!selectedEvent) return;
  $('detailCategory').textContent = selectedEvent.category; $('detailTitle').textContent = selectedEvent.title;
  $('detailDescription').textContent = selectedEvent.description; $('detailDate').textContent = `◷ ${dateText(selectedEvent.starts_at)}`;
  $('detailLocation').textContent = `⌖ ${selectedEvent.location}`;
  try {
    const count = await getMemberCount(id); $('detailMembers').textContent = `♧ ${count} участников`;
    const own = session?.user && selectedEvent.creator_id === session.user.id;
    const joined = session?.user ? await getMyMembership(id,session.user.id) : false;
    $('joinBtn').hidden = Boolean(own) || selectedEvent.status !== 'published';
    $('joinBtn').textContent = joined ? 'Отменить запись' : 'Записаться'; $('joinBtn').dataset.joined = String(joined);
    $('editBtn').hidden = !own; $('deleteBtn').hidden = !own;
    message('detailMessage', session?.user ? '' : 'Войдите, чтобы записаться на мероприятие.');
    $('detailDialog').showModal();
  } catch (error) { message('detailMessage',error.message,'error'); $('detailDialog').showModal(); }
}
async function handleJoin() {
  if (!session?.user) { $('detailDialog').close(); openAuth('login'); return; }
  try {
    if ($('joinBtn').dataset.joined === 'true') await leaveEvent(selectedEvent.id,session.user.id);
    else await joinEvent(selectedEvent.id,session.user.id);
    await refreshAll(); await openDetails(selectedEvent.id);
  } catch (error) { message('detailMessage',error.message,'error'); }
}
async function handleDelete() {
  if (!selectedEvent || !confirm('Удалить это мероприятие? Это действие нельзя отменить.')) return;
  try { await removeEvent(selectedEvent.id); $('detailDialog').close(); await refreshAll(); }
  catch (error) { message('detailMessage',error.message,'error'); }
}
function showError(error) { $('statusMessage').textContent = error?.message || 'Произошла неизвестная ошибка.'; }

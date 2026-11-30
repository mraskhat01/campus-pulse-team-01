# CAMPUS PULSE

Веб-приложение университетской афиши для практической работы №13. Стек: HTML, CSS, JavaScript ES Modules, Vite, Supabase Auth/PostgreSQL, GitHub Actions и GitHub Pages.

## Возможности
- Каталог опубликованных мероприятий, поиск, категория, сортировка и фильтр будущих событий.
- Регистрация, вход и выход через Supabase Auth.
- Создание, редактирование и удаление собственных событий.
- Запись и отмена записи на мероприятие; составной ключ не допускает дубликатов.
- Раздел «Мои события» со статусами draft / published / cancelled.
- SQL-политики RLS и триггер для серверной проверки записи.

## Требования
Node.js 20+, IntelliJ IDEA с поддержкой JavaScript/Node.js, аккаунты Supabase и GitHub.

## Установка и запуск
1. Откройте папку проекта в IntelliJ IDEA.
2. Откройте встроенный Terminal.
3. Выполните `npm install`.
4. Создайте проект в Supabase.
5. В Supabase → SQL Editor выполните `supabase/schema.sql`, затем `supabase/migrations/002_event_status.sql`.
6. В Settings → API скопируйте Project URL и публичный publishable/anon key.
7. Создайте в корне файл `.env.local` по образцу `.env.example` и вставьте значения:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_KEY
```

8. Выполните `npm run dev` и откройте адрес, который покажет Vite (обычно http://localhost:5173).
9. Для production-сборки выполните `npm run build`.

**Важно:** никогда не помещайте `service_role` или secret key в браузерный проект и не добавляйте `.env.local` в Git.

## GitHub
Создайте репозиторий `campus-pulse-individual`. Сохраните работу в `main`, а функциональные изменения делайте в отдельных ветках. Для индивидуального формата требования к парным PR и review из задания нужно согласовать с преподавателем; остальные пункты GitHub-процесса можно продемонстрировать самостоятельно.

Для GitHub Pages в настройках репозитория выберите Settings → Pages → Source: GitHub Actions. Workflow находится в `.github/workflows/deploy.yml`.

## Проверка
См. `TEST_REPORT.md`. Перед сдачей необходимо провести тесты в двух аккаунтах и приложить собственные скриншоты успешных результатов.

## Ограничения учебной версии
- После регистрации Supabase может потребовать подтверждение email.
- Приложение требует настроенного проекта Supabase; без `.env.local` показывается сообщение о необходимости подключения.
- В учебной индивидуальной работе PR/review/конфликт Git следует демонстрировать в соответствии с требованиями преподавателя.

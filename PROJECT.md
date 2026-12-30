# OneS News — устройство проекта

Независимый ежедневный дайджест публичных материалов вокруг мира 1С (в первую очередь для разработчиков).

**Сайт не принадлежит фирме «1С», не является её официальным ресурсом и не использует её эмблемы.**

Домен: `enterprisehub.dev`  
Стек: статический HTML/CSS/JS + JSON по дням на GitHub Pages. Без фреймворков и без серверной сборки контента.

---

## 1. Архитектура

```text
sources.yaml + agent/config.yaml
    │
    ▼
agent/run.py  (каталог источников → collect.py → raw JSON → write_day.py)
    │
    ├─► data/sources.json
    ├─► data/days/YYYY-MM-DD.json
    └─► data/index.json
              │
              ▼
     index.html + js/i18n.js + js/theme.js + js/consent.js + js/config.js + js/prefs.js + js/app.js
     settings.html + js/i18n.js + js/theme.js + js/consent.js + js/config.js + js/prefs.js + js/settings.js
     about.html → settings.html
     privacy.html → settings.html#privacy
              │
              ▼
        GitHub Pages
              │
              ▼
     agent/telegram_post.py  (после деплоя дня → канал)
```

- Вёрстка почти не меняется после запуска.
- Сборщик пишет **только** JSON в `data/` (и при необходимости `sources.yaml` / `agent/config.yaml`).
- Браузер сначала выбирает язык (`?lang=` / `ones-feed-language` / `ones-language` / язык браузера). Пустой выбор показывает оба языка, календарь — объединение `dates_by_language`; смена даты загружает один day-файл.
- Cursor не гоняется по расписанию: ежедневный прогон — GitHub Actions или скрипт на ПК.
- В канал `https://t.me/Ones_News` пишет только job `telegram` в `collect.yml`, после успешного деплоя. `python agent/run.py` канал не трогает.
- `agent/` на сайт не попадает: публичный набор файлов задаёт `.github/workflows/pages.yml`.

---

## 2. Дерево файлов

| Путь | Назначение |
|------|------------|
| `index.html` | Лента: дата, источник, поиск, карточки дня; в шапке ссылка «Настройки» |
| `settings.html` | Настройки: дисклеймер, источники (галочки), конфиденциальность |
| `about.html` | Редирект на `settings.html` |
| `privacy.html` | Редирект на `settings.html#privacy` |
| `css/styles.css` | Mobile-first стили |
| `js/config.js` | Словари: языки, типы источников |
| `js/i18n.js` | Локаль UI (`ru` / `en`), строки ленты и настроек |
| `js/theme.js` | Светлая / тёмная тема (`localStorage`) |
| `js/consent.js` | Баннер согласия; Яндекс.Метрика только после «Принять» |
| `js/prefs.js` | Скрытые источники, категории, группы видеохостингов и языки (`ones-hidden-sources`, `ones-hidden-types`, `ones-hidden-source-groups`, `ones-hidden-languages`); порядок карточек по источникам (`ones-source-order`) |
| `js/app.js` | Загрузка дня, фильтры, поиск, рендер |
| `js/settings.js` | Каталог источников и галочки на странице настроек |
| `package.json` | Playwright: `npm test` |
| `playwright.config.js` | Chromium, локальный `serve`, HTML-отчёт |
| `tests/` | E2E UI-тесты и фикстуры JSON |
| `favicon.svg` | Иконка вкладки |
| `favicon_600.png` | Иконка на домашнем экране iOS |
| `data/index.json` | Список дат и даты по языкам |
| `data/sources.json` | Публичный каталог включённых источников |
| `data/days/*.json` | Новости одного дня |
| `sources.yaml` | Источники сборщика по секциям site / telegram / video (видео — вложенные группы; браузер не читает) |
| `agent/config.yaml` | Часовой пояс, режим даты, лимиты |
| `agent/run.py` | Одна команда: сбор → day JSON |
| `agent/collect.py` | RSS, Telegram `/s/`, диспетчер Infostart, 1C:DN, 1ci_kb_docs и 1ci_kb_rn |
| `agent/collect_infostart.py` | Каталоги статей и инструментов Infostart + RSS |
| `agent/collect_1cdn.py` | HTML TechBlog 1C:DN (RSS блога пустой) |
| `agent/collect_1ci_kb.py` | Квартальные дайджесты Docs на kb.1ci.com (`fetch: 1ci_kb_docs`) |
| `agent/collect_1ci_rn.py` | Release Notes 1C:Drive на kb.1ci.com (`fetch: 1ci_kb_rn`) |
| `agent/state/` | Курсоры сборщиков (last_quarter / last_version); коммитится вместе с day JSON |
| `agent/common.py` | Пути, конфиг, дата, сниппеты |
| `agent/write_day.py` | day JSON, `index.json`, `sources.json` |
| `agent/requirements.txt` | Зависимости Python 3.12 |
| `agent/telegram_post.py` | Пост дня в Telegram-канал: сводка и отдельное сообщение на каждый источник, без Telegram-каналов. Повтор той же даты отправляется снова |
| `agent/test_telegram_post.py` | Формат сообщений без сети |
| `agent/cron/run.ps1` | Локальный запуск по расписанию Windows |
| `CNAME` | `enterprisehub.dev` для GitHub Pages |
| `.github/workflows/pages.yml` | Тесты Playwright, затем деплой статики (белый список файлов) |
| `.github/workflows/collect.yml` | Ежедневный сбор, тесты, деплой и пост в Telegram (01:01 МСК) |
| `LICENSE` | Условия использования |
| `PROJECT.md` | Этот документ (для человека и ИИ) |
| `README.md` | Короткий старт |

`agent/tmp/` — сырые дампы сборщика (`raw-*.json` и отладка). В git не входит (см. `.gitignore`).

---

## 3. Схема `data/index.json`

```json
{
  "site": "OneS News",
  "dates_by_language": {
    "ru": ["2026-08-16", "2026-08-15"],
    "en": ["2026-08-15"]
  }
}
```

| Поле | Тип | Правило |
|------|-----|---------|
| `site` | string | Имя сайта |
| `dates_by_language` | object | Код языка → даты `YYYY-MM-DD`, где есть хотя бы одна карточка этого языка (новые сверху). Должна существовать `data/days/{date}.json` |

**Язык ленты:** `?lang=ru|en` → `?lang=all` или `ones-feed-language=all` (оба языка, в адресе параметра `lang` нет) → иначе `ones-language` → `navigator.language` (`en*` → English, иначе русский). Интерфейс при «все языки» не переключается.  
**Дата при открытии:** дата этого режима из `ones-last-date` (`{ ru, en, all, … }` в `localStorage`, если день ещё есть) → иначе `?date=` (если есть в календаре) → иначе первая (свежайшая) дата. Для одного языка календарь — `dates_by_language[язык]`, для «все языки» — объединение дат нескрытых языков (новые сверху).

Лента читает только этот файл, не listing каталога `data/days/`.

При добавлении дня робот:

1. Создаёт `data/days/YYYY-MM-DD.json`.
2. Пересобирает `dates_by_language` по файлам в `data/days/` (новые сверху).

---

## 4. Схема `data/sources.json`

Публичный список включённых источников для страницы настроек. Пишется в начале `agent/run.py`, независимо от того, нашлись ли новости за день. Cron (`.github/workflows/collect.yml`) коммитит этот файл вместе с `data/days/` и `data/index.json`.

```json
{
  "sources": [
    {
      "name": "Habr 1C",
      "home": "https://habr.com/ru/hubs/1c/",
      "source_type": "site",
      "language": "ru"
    },
    {
      "name": "Okolo_1C",
      "home": "https://www.youtube.com/@Okolo_1C",
      "source_type": "video",
      "group": "YouTube",
      "language": "ru"
    }
  ]
}
```

| Поле | Тип | Описание |
|------|-----|----------|
| `name` | string | Имя источника |
| `home` | string | Публичная страница (не RSS) |
| `source_type` | enum | см. словари |
| `group` | string | Только у `video`: имя группы видеохостинга из ключа в `sources.yaml` (например `YouTube`). Сайты и Telegram поле не пишут |
| `language` | enum | см. словари |

В каталог попадают только `enabled: true` с заполненным `home`. RSS-адрес (`url`) сюда не пишется.

---

## 5. Схема `data/days/YYYY-MM-DD.json`

```json
{
  "date": "2026-08-16",
  "title": "Дайджест за 16 августа 2026",
  "items": [
    {
      "id": "2026-08-16-001",
      "title": "Заголовок",
      "summary": "2–4 предложения саммари",
      "url": "https://example.com/article",
      "author": "Автор или Не указан",
      "source_name": "Habr 1C",
      "source_type": "site",
      "language": "ru"
    }
  ]
}
```

| Поле item | Тип | Описание |
|-----------|-----|----------|
| `id` | string | Уникален в пределах дня, напр. `{date}-{nnn}` |
| `title` | string | Заголовок |
| `summary` | string | Саммари, не копипаст. Может быть пустым (короткий пост Telegram, текст уже в заголовке) |
| `url` | string | Ссылка на первоисточник |
| `author` | string | Автор или «Не указан» |
| `source_name` | string | Имя источника (`name` из `sources.yaml`). По нему фильтр и плашка на карточке. |
| `source_type` | enum | см. словари |
| `language` | enum | см. словари |

`date` в файле должен совпадать с именем файла.

---

## 6. Словари

### `source_type` (секции на странице, порядок фиксирован)

| Код | Секция UI |
|-----|-----------|
| `site` | Сайты |
| `telegram` | Telegram |
| `video` | Видеохостинги |
| `other` | Другое |

Пустые секции скрываются.

### `language` (сейчас)

| Код | Подпись |
|-----|---------|
| `ru` | Русский |
| `en` | English |

**Расширение языков:** добавить объект `{ code, label }` в массив `LANGUAGES` в `js/config.js` и упомянуть здесь. Формат day-JSON не меняется.

Актуальные значения для UI дублируются в `js/config.js` — при расхождении править оба места.

---

## 7. Как работает UI

1. Пикер языка в шапке (лента и настройки): «Все языки», затем `ru` и `en`. «Все языки» не меняет язык интерфейса (`ones-language`) и пишет `ones-feed-language=all`. Выбор `ru` или `en` переключает и интерфейс, и ленту и стирает `ones-feed-language`.
2. `GET data/index.json` → календарь из `dates_by_language[язык]` или из объединения дат, если язык не выбран. Запрос индекса и дня идёт с обходом кэша (`cache: 'no-store'` и уникальный query). При возврате на вкладку (`pageshow` из bfcache, `resume` после заморозки, `visibilitychange` после скрытия) индекс запрашивается заново и календарь пересобирается; выбранный день не сбрасывается на свежайший без нужды и лента не перезагружается, если день тот же.
3. Активная дата = запомненная дата **этого** режима из `ones-last-date` (ключ `all`, если язык не выбран; если день ещё в календаре), иначе `?date=` (если в списке), иначе первая дата.
4. `GET data/days/{date}.json` → `currentDay` в памяти; на ленте карточки выбранного языка или обоих, если язык не выбран. В режиме «все языки» на карточке есть плашка языка. Успешная загрузка дня пишет дату в `ones-last-date[язык|all]`.
5. Рендер секций по `source_type`. Если в `ones-source-order` порядок отличается от каталога, карточки внутри секции идут в этом порядке источников; несколько карточек одного источника сохраняют порядок файла дня. Без своего порядка карточки остаются как в файле дня.
6. Скрытые языки (`ones-hidden-languages`), источники (`ones-hidden-sources`), категории (`ones-hidden-types`) и группы видеохостингов (`ones-hidden-source-groups`) отфильтровываются **до** пикера и счётчиков. Фильтр «источник» **не** делает новых запросов. Пикер источника строится из уникальных `source_name` этого дня на выбранном языке, с заголовками по `source_type`; в раскрытом списке рядом с именем — число карточек. Плашка источника на карточке включает тот же фильтр.
7. Поиск по заголовку и саммари (в памяти). Недавние запросы — `localStorage` ключ `ones-search-history`.
8. Клик по ссылке заголовка (и средняя кнопка мыши) помечает карточку прочитанной: заголовок и описание приглушаются. Карта id: `ones-read` (до 500 записей, 90 дней).
9. Сердечко на карточке пишет статью в избранное (`ones-favorites`). Ключ — `url` (порядковый `id` при пересборке дня меняется). В записи снимок: заголовок, описание, ссылка, источник, язык, дата открытого дня и время сохранения. Не больше 300 записей, без срока хранения; при переполнении вытесняется самое старое по времени сохранения. Переключатель «Избранное» в панели фильтров показывает все сохранённые карточки за все дни на одной странице: группы по дате статьи, новые сверху, внутри дня — по типу источника, как на ленте. Поиск по заголовку и описанию на этой странице остаётся. Скрытые источники и язык ленты список не режут. Смена даты режим не сбрасывает; выключение переключателя возвращает открытый день.
10. Тема светлая/тёмная: `js/theme.js`, ключ `ones-theme` (иначе системная preference). Скрипт в `<head>` ставит тему и `html[lang]` до отрисовки.
11. Смена даты → новый fetch day-файла; строка поиска и фильтр источника сбрасываются; прокрутка — к началу дня; дата запоминается для текущего режима в `ones-last-date`. Язык и скрытые источники не сбрасываются. Смена языка → календарь перестраивается и открывается запомненная дата **нового** режима (если ещё есть), иначе свежайшая. «Все языки» включает все языковые группы, чтобы лента не осталась на одном языке. Ссылка `?lang=ru|en` включает этот язык (как пикер). Ссылка `?lang=all` включает все языки; после открытия параметр из адреса убирается, выбор остаётся в `ones-feed-language`.

`settings.html` («Настройки»): тот же пикер языка, дисклеймер, затем `GET data/sources.json` → группировка по `language`, внутри — по `source_type`, у видео ещё по `group`. Пустые языки, типы и группы скрываются. У языка — галочка на всю группу (`ones-hidden-languages`); по умолчанию включён только язык интерфейса, остальные можно отметить. Смена языка в шапке снова включает эту группу, пункт «Все языки» включает все группы, чтобы лента не оказалась пустой. Галочка у категории (`ones-hidden-types`), у группы видеохостинга (`ones-hidden-source-groups`) или у канала (`ones-hidden-sources`) снимает их с ленты. Стрелки у источника меняют порядок карточек в его разделе ленты (`ones-source-order`): выше в своём списке — раньше в разделе. Сдвиг только среди соседей того же списка (язык, тип, у видео ещё группа). «Сбросить порядок» возвращает порядок каталога и удаляет ключ; пока ключ не задан, лента не пересортирована. На ленте шестерёнка открывает ту же панель оверлеем (дата и место просмотра не сбрасываются); `settings.html` остаётся для прямой ссылки. `about.html` перенаправляет сюда.

Яндекс.Метрика не вшита в HTML. `js/consent.js` показывает баннер, пока нет выбора в `ones-consent`. Счётчик грузится только после «Принять» (без Вебвизора и ecommerce). «Отклонить» оставляет сайт рабочим. На `settings.html#privacy` выбор можно сменить. `privacy.html` перенаправляет туда.

Ленту за месяц не делаем.

---

## 8. Контракт для ИИ / робота

**Можно / нужно:**

- создавать/обновлять `data/days/YYYY-MM-DD.json`;
- обновлять `data/index.json` (`dates_by_language` по файлам в `data/days/`, новые сверху);
- обновлять `data/sources.json` из включённых записей `sources.yaml`;
- править `sources.yaml` и `agent/config.yaml`.

Workflow `.github/workflows/collect.yml` коммитит `data/days/`, `data/index.json` и `data/sources.json`, затем гоняет тесты и деплоит Pages.

**Не трогать без явной просьбы человека:**

- `index.html`, `about.html`, `settings.html`, `privacy.html`, `css/`, `js/` (кроме согласованного расширения словарей языков/типов);
- деплой-workflow, collect-workflow и `CNAME`.

**Контент:**

- только саммари + ссылка на источник;
- не схлопывать новости разных авторов на одну тему;
- не утверждать связь сайта с фирмой «1С»;
- `language` только из текущего словаря (`ru` | `en`, пока не расширили).

---

## 9. Чеклист нового дня

Обычный путь — скрипт:

```powershell
python agent/run.py
python agent/run.py --date 2026-08-17
```

Если за дату ничего не нашлось, файл дня **не** создаётся.

Ручной путь:

1. Записать `data/days/YYYY-MM-DD.json` по схеме.
2. В `data/index.json` вставить дату первой в нужные списки `dates_by_language`.
3. Проверить локально и запушить.

### Чеклист нового источника

1. Добавить запись в нужную секцию `sources.yaml` (`site` / `telegram` / `video`). Для YouTube можно скопировать отключённый шаблон `Example YouTube` в секции `video` (`enabled: false`) и подставить `channel_id`.
2. Указать `url`, `home`, `fetch`, `language`, `enabled: true`. `home` — публичная страница источника (для настроек), не RSS. Фильтр ленты берёт `name`.
3. Для сайта/YouTube — RSS; для публичного Telegram — `https://t.me/s/username` и `fetch: telegram_web` (скрипт листает `?before=`, берёт только оригинальные посты канала без чужих репостов). Заголовок — первая строка или предложение, до 100 символов; текст карточки — до `snippet_chars` (600), без дубля если весь пост уже в заголовке. Infostart — `fetch: infostart` (логика в `agent/collect_infostart.py`: каталоги статей и инструментов, без отчётов). TechBlog 1C:DN — `fetch: 1c_dn`, `language: en` (HTML-лента `/blog/`, RSS `/blog/rss/` без записей). 1C:Drive Docs Digest — `fetch: 1ci_kb_docs`, `language: en` (квартальные страницы kb.1ci.com; курсор `agent/state/1ci_drive_whats_new.json`, в карточку только заголовок Digest и первый абзац). 1C:Drive Release Notes — `fetch: 1ci_kb_rn`, `language: en` (версии `.../1.6.X/1_6_8_7/`; курсор `agent/state/1ci_drive_release_notes.json`, в карточку заголовок версии и intro первой feature; ловит следующую линию `1.7.X`). 1С:Зазеркалье — обычный `fetch: rss` (`https://wonderland.v8.1c.ru/rss`), отдельный скрипт не нужен. Все включённые источники собирает `python agent/run.py`. Диапазон дат: `python agent/run.py --from-date YYYY-MM-DD --to-date YYYY-MM-DD` (новые карточки источника дописываются, чужие источники в файле дня не затираются).
4. Прогнать `python agent/run.py --collect-only --date ...` и проверить `agent/tmp/raw-*.json`. Каталог `data/sources.json` обновляется в начале прогона даже без новостей за день.

---

## 10. Сбор дня

ИИ **не** ходит по сайтам. Скрипт забирает заголовок, ссылку, автора и короткий snippet. После unescape и обрезки «Читать далее» snippet идёт в `summary` карточки.

- `max_items` в `agent/config.yaml` — лимит **на источник**, не на весь день.

```text
sources.yaml + agent/config.yaml
        ↓
run.py сразу пишет data/sources.json (включённые источники с home)
        ↓
collect.py  →  agent/tmp/raw-YYYY-MM-DD.json
        ↓
очищенный snippet → summary
        ↓
write_day.py  →  data/days/YYYY-MM-DD.json + data/index.json
```

Дата:

- `agent/config.yaml`: `timezone`, `date_mode` (`yesterday` | `today` | `explicit`), `explicit_date`
- CLI `--date YYYY-MM-DD` перекрывает файл

Расписание: `.github/workflows/collect.yml` в 22:01 UTC (01:01 МСК). Запас на ПК: `agent/cron/run.ps1`.

---

## 11. Деплой

- Хостинг: GitHub Pages. В `_site` попадают только публичные файлы (HTML, CSS, JS, `data/`, иконки, README/PROJECT, `CNAME`). `agent/`, `tests/` и `sources.yaml` на сайт не попадают. Падение тестов блокирует деплой; HTML-отчёт — артефакт job `test`.
- Домен: `enterprisehub.dev` (`CNAME` + DNS у регистратора на IP GitHub Pages).
- Обычный push в `main` и PR: `.github/workflows/pages.yml` (тесты, затем деплой).
- Расписание и ручной сбор: `.github/workflows/collect.yml` — collect → test → deploy → telegram в одном прогоне (push бота сам по себе деплой не запускает). Повторный запуск берёт текущий `main`, а не SHA исходного прогона: иначе коммит дня уже в ветке и `git push` падает, хотя первая попытка сайт и канал уже обновила.

### Telegram-канал

После успешного прогона бот публикует в `https://t.me/Ones_News` сводку по сайтам и видеохостингам (число материалов по каждому источнику, имя — ссылка на `home`, слева полоска `█`, длина по корню из числа материалов, самая длинная — у самого полного источника дня), затем отдельное сообщение на каждый такой источник: заголовки со ссылками и пустая строка между ними. Материалы Telegram-каналов в пост не входят, на сайте этот раздел остаётся. Внизу сводки ссылка на день в цитате: `https://enterprisehub.dev/?date=YYYY-MM-DD`. Повторная сборка того же дня отправляет сообщения снова. Если в сборке нет новых файлов, уходит день этой сборки. Поле `post_date` публикует указанную дату вдобавок к новому дню.

Секреты Actions, не в git: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` (`@Ones_News`). Если их нет, шаг пишет это в лог и не роняет сбор. Ручной прогон: Actions → Collect daily digest → поле `post_date`. Локально без отправки: `python agent/telegram_post.py --date YYYY-MM-DD --dry-run`. На сайте ссылка на канал берётся из `TELEGRAM_CHANNEL` в `js/config.js`.

Локальный просмотр: любой статический сервер из корня, например `npx --yes serve .`  
(нужен HTTP: `fetch` JSON не работает с `file://`).

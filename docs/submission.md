# ZecVote: материалы для сдачи (категория Governance & Coordination)

Дедлайн: 20 декабря, 23:59 по Алматы.

## Перед сдачей (это делаете вы)

1. Открыть репозиторий https://github.com/ironstars219-ui/zecvote для всех: Settings, внизу Danger Zone, Change visibility, Public. Сейчас он приватный, код уже загружен.
2. Выложить видео в тему «Zcash Build Weekend Submissions» с текстом ниже. Видео лежит на Google Диске в папке «Ролики Claude»: откройте файл ZecVote, «Отправить копию», Telegram.
3. Заполнить закреплённую форму (ответы ниже).

## Текст поста для Telegram (RU)

ZecVote: тайное голосование на Zcash

Категория: Governance & Coordination

Организатор создаёт опрос и раздаёт участникам одноразовые коды. Каждый голосует защищённым переводом 0.0001 ZEC на адрес опроса: выбор лежит в зашифрованном memo по стандарту ZIP-321. Сеть не показывает, кто и как проголосовал, а организатор не знает, чей это голос.

Подсчёт открытый: любой проверяет итог по опубликованному манифесту и списку квитанций, а голосующий видит, что его голос учтён. Повторы, чужие коды и голоса из других опросов отбрасываются.

Работает в браузере без сервера и без ключей, есть CLI. 12 тестов проходят. Только testnet.

Код (MIT): https://github.com/ironstars219-ui/zecvote
Видео без озвучки, с субтитрами. Сделано с помощью Claude, подробно в README.

## Telegram post (EN)

ZecVote: private polls on Zcash

Category: Governance & Coordination

An organizer creates a poll and hands out one-time ballot codes. Each voter sends a shielded 0.0001 ZEC transfer to the poll address with the choice inside an encrypted ZIP-321 memo. The chain doesn't show who voted or how, and the organizer can't link a ballot to a person.

The tally is public: anyone can re-check the result from the published manifest and receipt list, and each voter can confirm their own vote was counted. Duplicates, unknown codes and ballots for other polls are rejected.

Runs in the browser with no server and no keys, plus a CLI. 12 tests pass. Testnet only.

Code (MIT): https://github.com/ironstars219-ui/zecvote
Video has captions, no voice-over. Built with help from Claude, details in the README.

## Ответы для формы

- **Название проекта:** ZecVote
- **Основная категория:** Governance & Coordination
- **Челлендж:** нет
- **Команда:** Raim Gaziev (один участник)
- **Ссылка на репозиторий:** https://github.com/ironstars219-ui/zecvote
- **Хеш коммита:** 3040109f47b3a7df084952127453023bfdafebfd
- **Видео:** ссылка на ваш пост в Telegram
- **Короткое описание (EN):** ZecVote runs private polls for communities, DAOs and student councils on Zcash. The organizer publishes a manifest (question, options, poll address, hashes of one-time ballot codes) and hands out codes. Voters cast a ballot as a shielded transfer whose encrypted memo holds the poll id, option and code. Anyone can recompute the tally from the memos; each voter checks their receipt, and nobody can tell who voted for what.
- **Как используется Zcash (EN):** Ballots are ZIP-321 payment requests to a shielded (Sapling/Unified) address; the vote lives in the encrypted memo (`ZV1|poll|option|code`), so the sender, amount and choice stay private. The organizer shares a viewing key or memo export for an independent recount (selective disclosure). Transparent addresses are refused. The tally parses memos from wallet exports, zcash-cli hex or JSON and rejects duplicates, unknown codes, bad options and other polls.
- **Использование ИИ (EN):** The idea and the requirements are mine. Code, tests, the demo video and docs were written during the weekend with major help from Claude (Anthropic); I reviewed them and can explain each part (see docs/how-it-works-ru.md). The address and ZIP-321 helpers in src/zcash.js are shared with my other entry, ZecBonus. QR codes use the MIT library qrcode-generator.
- **Работа до хакатона (EN):** None. All ZecVote code was written during Zcash Build Weekend.
- **Ограничения (EN, если спросят):** The demo tally uses generated memos shaped like a wallet export; no real testnet transactions were sent in the video. One code is one vote, so coercion resistance depends on how codes are handed out.

## Это знаете только вы

- Телефон и email, с которыми регистрировались
- Ваш ник в Telegram, если форма спросит

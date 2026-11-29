# Серверга ўрнатиш (production)

Иккита йўл бор:

- **А. Render** — сервер бошқариш шарт эмас, `main`'га ҳар бир ўзгариш қўшилганда сайт ўзи янгиланади.
- **Б. VPS + Docker** — арзонроқ ва тўлиқ эркинлик, лекин серверни ўзингиз бошқарасиз.

Иккала ҳолатда ҳам Amazon буюртмалари илованинг ўзида ҳар 15 дақиқада синхронланади
(`ORDER_SYNC_INTERVAL_MINUTES`).

> Нега Vercel эмас? Vercel'да файл тизими вақтинчалик: SQLite база ва юкланган суратлар
> сақланмайди.

---

# А. Render

Репозиторийда `render.yaml` (Render Blueprint) бор: хизмат, диск ва созламаларни Render шу файлдан олади.

1. https://render.com'да GitHub орқали рўйхатдан ўтинг.
2. **New → Blueprint** → `uzbek-amazon-bridge` репозиторийини танланг.
3. Render `sync: false` белгиланган қийматларни сўрайди:
   - `ADMIN_PHONE` — админ телефон рақами (`+998...`);
   - `PUBLIC_BASE_URL` — ҳозирча `https://uzbridge.onrender.com` (хизмат номи бўйича; кейин ўз доменингизга алмаштирасиз);
   - `ANTHROPIC_API_KEY`, `SPAPI_*` — ҳозирча бўш қолдирса бўлади (MOCK режим).
4. **Apply** — Render образни йиғади ва ишга туширади (биринчи марта 5–10 дақиқа).
5. Сайт очилгач, биринчи бўлиб `ADMIN_PHONE` рақами билан рўйхатдан ўтинг.

Муҳим:

- Тариф **starter** (пулли): база ва суратлар **диск**да сақланади. Free тарифда диск йўқ —
  ҳар қайта ишга тушишда маълумотлар ўчиб кетади, шунинг учун free тарифни ишлатманг.
- Диск уланган хизмат янгиланаётганда бир неча сония ишламай туради — бу нормал.
- Ўз доменингиз: Render → хизмат → **Settings → Custom Domains**, кейин `PUBLIC_BASE_URL`'ни янгиланг.
- Калитларни кейин ўзгартириш: Render → хизмат → **Environment**.

---

# Б. VPS + Docker

Сервер ичида:

- **app** — Next.js илова, SQLite база ва юкланган суратлар `app-data` volume'ида;
- **caddy** — HTTPS (Let's Encrypt сертификатини ўзи олади ва янгилайди).

## 1. Сервер ва домен

- VPS: Ubuntu 24.04, камида 1 vCPU / 2 GB RAM / 20 GB диск
  (Hetzner, DigitalOcean ёки Ўзбекистондаги провайдер).
- Домен (масалан `uzbridge.uz`): DNS'да **A ёзув** → серверингиз IP манзили.
  DNS тарқалишини кутинг (`ping uzbridge.uz` IP'ни кўрсатиши керак).

## 2. Docker ўрнатиш

```bash
curl -fsSL https://get.docker.com | sh
```

## 3. Кодни олиш ва созлаш

```bash
git clone https://github.com/ShamsQamar2016/uzbek-amazon-bridge.git
cd uzbek-amazon-bridge
cp .env.example .env
nano .env
```

`.env`'да албатта тўлдиринг:

| Ўзгарувчи | Қиймат |
|---|---|
| `DOMAIN` | `uzbridge.uz` |
| `PUBLIC_BASE_URL` | `https://uzbridge.uz` |
| `SESSION_SECRET` | `openssl rand -hex 32` чиқарган сатр |
| `ADMIN_PHONE` | админ телефон рақами |
| `USD_UZS_RATE` | жорий курс |
| `ANTHROPIC_API_KEY` | AI таржима учун (ихтиёрий) |
| `SPAPI_*` | Amazon'га улаш учун (бўлмаса MOCK режим) |

`DATABASE_URL` ва `UPLOAD_DIR`'ни ўзгартирманг — Docker ўзи белгилайди.

## 4. Ишга тушириш

```bash
docker compose up -d --build
```

Бир-икки дақиқадан кейин `https://uzbridge.uz` очилади. Биринчи бўлиб `ADMIN_PHONE` рақами
билан рўйхатдан ўтинг — у админ бўлади.

Текшириш:

```bash
docker compose ps
docker compose logs -f app
curl https://uzbridge.uz/api/health
```

## 5. Янгилаш

```bash
git pull
docker compose up -d --build
```

База схемаси ўзгарган бўлса, илова ишга тушаётганда миграцияларни ўзи қўллайди.

## 6. Захира нусха (backup)

```bash
docker compose exec app node -e "require('fs').copyFileSync('/app/data/db.sqlite','/app/data/backup.sqlite')"
docker compose cp app:/app/data ./backup-$(date +%F)
```

Захирани мунтазам бошқа жойга (масалан, бошқа сервер ёки булут) кўчириб туринг.

## 7. Хавфсизлик

- Серверда фақат 22, 80, 443 портлари очиқ бўлсин (`ufw allow OpenSSH; ufw allow 80; ufw allow 443; ufw enable`).
- `.env` файлини ҳеч қачон GitHub'га юкламанг (у `.gitignore`'да).

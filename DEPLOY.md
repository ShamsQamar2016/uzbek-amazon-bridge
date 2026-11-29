# Серверга ўрнатиш (production)

Сайт битта VPS серверда Docker орқали ишлайди:

- **app** — Next.js илова, SQLite база ва юкланган суратлар `app-data` volume'ида;
- **caddy** — HTTPS (Let's Encrypt сертификатини ўзи олади ва янгилайди);
- **cron** — ҳар 15 дақиқада Amazon буюртмаларини синхронлайди.

> Нега Vercel эмас? Vercel'да файл тизими вақтинчалик: SQLite база ва юкланган суратлар
> сақланмайди. VPS'да ҳаммаси битта жойда, оддий ва арзон.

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
| `CRON_SECRET` | `openssl rand -hex 32` чиқарган бошқа сатр |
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

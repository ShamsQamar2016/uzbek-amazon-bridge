#!/bin/sh
# Маълумотлар папкасини (volume ёки Render диски) node фойдаланувчисига бериб,
# иловани root ҳуқуқисиз ишга туширади.
set -e
DATA_DIR="$(dirname "${DATABASE_URL#file:}")"
mkdir -p "$DATA_DIR" "${UPLOAD_DIR:-/app/data/uploads}"
if [ "$(id -u)" = "0" ]; then
  chown -R node:node "$DATA_DIR" "${UPLOAD_DIR:-/app/data/uploads}"
  exec setpriv --reuid=node --regid=node --init-groups "$0" "$@"
fi
node_modules/.bin/prisma migrate deploy
exec node_modules/.bin/next start -H 0.0.0.0 -p "${PORT:-3000}"

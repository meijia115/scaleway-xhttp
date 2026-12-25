#!/bin/sh
set -eu

if [ -z "${UUID:-}" ]; then
  echo "ERROR: Environment variable UUID is required." >&2
  exit 1
fi

PORT="${PORT:-8080}"
XHTTP_PATH="${XHTTP_PATH:-/static-v3-default}"
XHTTP_MODE="${XHTTP_MODE:-auto}"
LOG_LEVEL="${LOG_LEVEL:-warning}"

# 自动补齐路径开头的斜杠
case "$XHTTP_PATH" in
  /*) ;;
  *) XHTTP_PATH="/$XHTTP_PATH" ;;
esac

sed \
  -e "s|__PORT__|${PORT}|g" \
  -e "s|__UUID__|${UUID}|g" \
  -e "s|__XHTTP_PATH__|${XHTTP_PATH}|g" \
  -e "s|__XHTTP_MODE__|${XHTTP_MODE}|g" \
  -e "s|__LOG_LEVEL__|${LOG_LEVEL}|g" \
  /etc/xray/config.json.template > /tmp/config.json

exec /usr/local/bin/xray run -c /tmp/config.json

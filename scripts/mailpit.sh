#!/bin/sh
# The dev and demo mail catcher: Mailpit in Docker. nodo-4 sends every email through its HTTP
# send API (POST /api/v1/send, datasource/mailer.yaml); nothing goes out to real mailboxes.
# Caught mail: http://127.0.0.1:8025 (web UI) or GET http://127.0.0.1:8025/api/v1/messages.
#
#   scripts/mailpit.sh          start it (creates the container the first time)
#   scripts/mailpit.sh stop     stop it (sends then fail, which is how to test a failure)
#
# Then set the local profile's secrets once, in Vantage's Project Secrets (never in a file you
# commit): SECRET_MAILER_URL=http://127.0.0.1:8025 and SECRET_MAILER_TOKEN=<any text; Mailpit
# ignores it, a production provider needs its real API key>.
set -eu
NAME=nodo-mailpit
case "${1:-start}" in
  stop)
    docker stop "$NAME" >/dev/null && echo "$NAME stopped" ;;
  start)
    if docker container inspect "$NAME" >/dev/null 2>&1; then
      docker start "$NAME" >/dev/null
    else
      # Bound to 127.0.0.1 only: the UI and API have no password. SMTP (1025) is unused.
      docker run -d --name "$NAME" --restart unless-stopped \
        -p 127.0.0.1:8025:8025 -p 127.0.0.1:1025:1025 \
        axllent/mailpit >/dev/null
    fi
    echo "$NAME running: http://127.0.0.1:8025" ;;
  *)
    echo "usage: $0 [start|stop]" >&2; exit 2 ;;
esac

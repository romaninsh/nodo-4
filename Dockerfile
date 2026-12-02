# syntax=docker/dockerfile:1
# The nodo staff web app (api/nodo.yaml with web/nodo) on vantage-server, for Cloud Run (nodo-vg):
#   docker build --platform linux/amd64 -t nodo .
# Odoo's database comes from SECRET_ODOO_URL at run time (VANTAGE_PROFILE=prod); the image holds
# no data except an empty sign-in sessions file, so sign-ins are lost on every restart.
ARG WEB_DEV=romaninsh/vantage-web-dev:1.8
ARG SERVER=romaninsh/vantage-server:1.16.6
ARG API=nodo

# The built site is plain files, so this stage runs natively even when the image is for another platform.
FROM --platform=$BUILDPLATFORM ${WEB_DEV} AS web
ARG API
COPY --chown=node:node web/${API} /app
RUN node /opt/vantage/entrypoint/main.mjs build --out /app/out

# datasource/sessions.yaml (sqlite:data/sessions.db): built from tests/schema.sql, as ingress.sh does.
FROM --platform=$BUILDPLATFORM alpine:3.22 AS sessions
RUN apk add --no-cache sqlite
COPY tests/schema.sql /tmp/schema.sql
RUN mkdir /data && sqlite3 /data/sessions.db < /tmp/schema.sql

FROM ${SERVER}
ARG API
COPY application.yaml /app/project/application.yaml
COPY datasource /app/project/datasource
COPY table /app/project/table
COPY api /app/project/api
# Every write the web app makes is an action (api/nodo.yaml `actions:` and row actions); no page
# row actions, so no page/. The actions `import` helpers from lib/.
COPY action /app/project/action
COPY lib /app/project/lib
COPY --from=web /app/out /app/web
# The server's own user writes the sessions file and SQLite's journal beside it.
COPY --from=sessions --chown=vantage:vantage /data /app/project/data
ENV VANTAGE_API=${API}
CMD ["--static", "/app/web"]

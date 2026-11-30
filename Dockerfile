# syntax=docker/dockerfile:1

# ---------- Stage 1 (packager): zip the Chrome extension ----------
FROM alpine:3.20 AS packager
RUN apk add --no-cache zip
WORKDIR /src
COPY extension/ ./extension/
# manifest.json must sit at the zip root so "Load unpacked" works after unzipping
RUN mkdir -p /out && cd extension && zip -r -9 -q /out/bol-tantra-extension.zip . -x "*.DS_Store"

# ---------- Stage 2 (runner): portal + direct download link ----------
FROM nginx:alpine AS runner
COPY web-host/ /usr/share/nginx/html/
COPY --from=packager /out/bol-tantra-extension.zip /usr/share/nginx/html/bol-tantra-extension.zip
EXPOSE 80
# 127.0.0.1 (not "localhost") avoids IPv6 resolution surprises inside Alpine; also verifies the zip is served
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q --spider http://127.0.0.1/ && wget -q --spider http://127.0.0.1/bol-tantra-extension.zip || exit 1
FROM nginx:1.27-alpine
# Mock "Jan Seva Kendra" portal is the main screen; the extension folder is served for easy download.
COPY web-host/ /usr/share/nginx/html/
COPY extension/ /usr/share/nginx/html/extension/
EXPOSE 80

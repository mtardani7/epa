FROM nginx:1.27-alpine
COPY backend/public /var/www/html/public
RUN mkdir -p /var/www/html/storage/app/public \
    && ln -s /var/www/html/storage/app/public /var/www/html/public/storage
COPY docker/epa-backend.conf /etc/nginx/conf.d/default.conf

# Un solo servicio Node: la API sirve tambien la web (mismo origen = cookies y CORS sin dolor).
# Lo normal es `docker compose up -d --build` (ver docker-compose.yml y docs/02-despliegue.md).
# Los datos (SQLite y copias de seguridad) viven en el volumen /data.

FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-alpine AS runtime
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    TRUST_PROXY=1 \
    DATABASE_URL=file:/data/piso.db \
    BACKUP_DIR=/data/backups
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
# Solo las dependencias de produccion de la API (el paquete compartido ya va dentro de dist/server.js).
RUN npm ci --omit=dev --workspace=@piso/api && npm cache clean --force
COPY --from=build /app/apps/api/dist apps/api/dist
COPY --from=build /app/apps/api/drizzle apps/api/drizzle
COPY --from=build /app/apps/web/dist apps/web/dist
RUN mkdir -p /data/backups && chown -R node:node /data
VOLUME /data
USER node
WORKDIR /app/apps/api
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/v1/health').then(r=>r.json()).then(b=>process.exit(b.db==='up'?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/server.js"]

FROM node:22-alpine

WORKDIR /app

# Variables de Vite inyectadas en tiempo de build (Railway las pasa como build args)
ARG VITE_API_URL=/api
ARG VITE_DEMO_PASSWORD

COPY backend/package*.json ./backend/
RUN npm ci --prefix backend

COPY Frontend/package*.json ./Frontend/
RUN npm ci --prefix Frontend

COPY Frontend ./Frontend
RUN npm run build --prefix Frontend

COPY backend ./backend

ENV NODE_ENV=production
EXPOSE 3000

CMD ["sh", "-c", "npm run migrate --prefix backend && (npm run seed --prefix backend || true) && (npm run admin:login --prefix backend || true) && npm start --prefix backend"]

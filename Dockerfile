FROM node:22-alpine

WORKDIR /app

COPY backend/package*.json ./backend/
RUN npm ci --omit=dev --prefix backend

COPY backend ./backend
COPY Frontend/public/landing ./Frontend/public/landing

ENV NODE_ENV=production
EXPOSE 3000

CMD ["npm", "start", "--prefix", "backend"]

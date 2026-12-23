FROM node:22-alpine
WORKDIR /app
COPY package.json ./package.json
COPY apps/mini-app/package.json ./apps/mini-app/package.json
COPY apps/backend/package.json ./apps/backend/package.json
COPY apps/bot/package.json ./apps/bot/package.json
COPY packages/shared/package.json ./packages/shared/package.json
RUN npm install
COPY apps/backend ./apps/backend
COPY packages/shared ./packages/shared
RUN npm run build --workspace @paxtaobod/backend
ENV NODE_ENV=production
CMD ["npm","run","start","--workspace","@paxtaobod/backend"]

# One container: Express API + Next.js pages on $PORT. Needs DATABASE_URL, JWT_SECRET, FILE_SIGNING_SECRET.
FROM node:22-slim
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json server.js ./
COPY backend/package*.json backend/
RUN cd backend && npm ci --include=dev
COPY frontend/package*.json frontend/
RUN cd frontend && npm ci --include=dev
COPY backend backend
COPY frontend frontend
RUN cd backend && npx prisma generate && npm run build && cd ../frontend && npm run build
ENV PORT=8000
EXPOSE 8000
CMD ["npm", "run", "start:render"]

FROM node:20.18.1-alpine
WORKDIR /app
COPY . .
WORKDIR /app/backend
RUN npm ci
CMD ["npm", "start"]

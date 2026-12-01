FROM node:24-alpine
WORKDIR /app
COPY package.json server.mjs index.html ./
COPY scripts ./scripts
COPY assets ./assets
COPY shared ./shared
COPY sketches ./sketches
COPY vendor ./vendor
ENV HOST=0.0.0.0 PORT=8000
EXPOSE 8000
USER node
CMD ["node", "server.mjs"]

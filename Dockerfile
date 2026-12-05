FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates poppler-utils tesseract-ocr tesseract-ocr-eng tesseract-ocr-ara tesseract-ocr-ben && rm -rf /var/lib/apt/lists/*
WORKDIR /opt/launcher
COPY run-sealed.mjs app.sealed ./
USER node
ENV NODE_ENV=production
ENV HOST=0.0.0.0
EXPOSE 3000
CMD ["node", "run-sealed.mjs"]

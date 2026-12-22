# コンテナイメージ(アーキテクチャ設計書 1章、REQ-111)。ベースイメージはダイジェストで固定する(CICD-SEC-8)
# 1段目でビルドし、2段目には本番の依存関係・ビルド結果・マイグレーションだけを含める。
# 依存関係のインストールスクリプトは実行しない(--ignore-scripts)。better-sqlite3 は同梱のビルド済みバイナリ(prebuilds)を
# 使うためコンパイルは不要で、インストール時に任意のコードを実行させないことでサプライチェーンの危険も減らす
FROM node:26-trixie-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build

FROM node:26-trixie-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e
LABEL org.opencontainers.image.source="https://github.com/kikuty/aidd-ticketing-poc"
LABEL org.opencontainers.image.description="DS-930 に沿った AI 駆動開発の検証用の、架空のチケット発券システム"
LABEL org.opencontainers.image.licenses="MIT"
ENV NODE_ENV=production \
    PORT=3000 \
    DATABASE_PATH=/app/data/app.db
WORKDIR /app
COPY package.json package-lock.json ./
# 実行時に不要な npm・corepack は、依存関係のインストールの後に削除する(npm が同梱するパッケージの脆弱性を持ち込まない)
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force \
    && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
              /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
COPY --from=build /app/dist ./dist
COPY drizzle ./drizzle
# DB ファイルの置き場所だけを、実行する利用者(node、非 root)が書き込めるようにする
RUN mkdir -p /app/data && chown node:node /app/data
USER node
EXPOSE 3000
# SESSION_SECRET は起動時に環境変数で与える(イメージに含めない。REQ-106)。
# Cookie に常に Secure を付けるため、ブラウザからは localhost で開くか、TLS を終端するプラットフォーム等の背後に置く(2.3)。
# 初期データ(利用者・公演)の登録は、起動後に node dist/db/init-cli.js で行う
CMD ["node", "dist/server.js"]

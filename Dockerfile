# 仮の実装(テストの失敗の確認用)。起動はするが HTTP を受け付けない
FROM node:26-trixie-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e
WORKDIR /app
CMD ["node", "-e", "setInterval(() => {}, 1000)"]

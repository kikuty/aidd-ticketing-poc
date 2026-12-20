// 仮の実装:関数の署名だけを持ち、誤った値を返す
export interface Config {
  sessionSecret: Buffer;
  databasePath: string;
  port: number;
}

export function loadConfig(_env: Record<string, string | undefined>): Config {
  return { sessionSecret: Buffer.alloc(0), databasePath: "", port: 0 };
}

// 仮の実装:関数の署名だけを持ち、誤った値を返す
import type { Database } from "../db/client.js";

export const SESSION_TIMEOUT_MS = 300_000;

export interface Session {
  idHash: string;
  userId: number | null;
  csrfToken: string;
}

export interface SessionStoreDeps {
  db: Database["db"];
  secret: Buffer;
  now: () => number;
}

export function createSessionStore(_deps: SessionStoreDeps) {
  const session: Session = { idHash: "", userId: null, csrfToken: "" };
  return {
    start: (): { cookie: string; session: Session } => ({ cookie: "x.y", session }),
    load: (_cookie: string | undefined): Session | null => null,
    regenerate: (_old: Session | null, userId: number): { cookie: string; session: Session } => ({
      cookie: "x.y",
      session: { ...session, userId },
    }),
    destroy: (_session: Session): void => {},
  };
}

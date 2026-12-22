// セッションの管理(アーキテクチャ設計書 6章、ADR-0002)
// セッション ID は256ビットの乱数とし、DB にはその SHA-256 のハッシュ値だけを保存する。
// Cookie の値は「セッション ID.署名」とし、署名は SESSION_SECRET を鍵とする HMAC-SHA256 とする
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import type { Database } from "../db/client.js";
import { sessions } from "../db/schema.js";

// 最後のリクエストからこの時間を超えたセッションは失効する(REQ-006)
export const SESSION_TIMEOUT_MS = 300_000;

const RANDOM_BYTES = 32;
// 32バイトの乱数と HMAC-SHA256 の出力は、いずれも Base64URL で43文字になる
const COOKIE_FORMAT = /^([A-Za-z0-9_-]{43})\.([A-Za-z0-9_-]{43})$/;

export interface Session {
  idHash: string;
  userId: number | null;
  csrfToken: string;
}

// 販売画面へ戻すときに、セッションに保存して1回だけ表示するメッセージ(アーキテクチャ設計書 4章 R5・R6)
const FLASH_IDS = ["M03", "M04", "M05", "M06", "M09"] as const;
export type FlashId = (typeof FLASH_IDS)[number];
const isFlashId = (value: string | null): value is FlashId => FLASH_IDS.some((id) => id === value);
export interface Flash {
  id: FlashId;
  value: number | null;
}

export interface SessionStoreDeps {
  db: Database["db"];
  secret: Buffer;
  // 現在時刻(UNIX 時間のミリ秒)。テストでは失効の判定のために差し替える
  now: () => number;
}

const hashId = (id: string) => createHash("sha256").update(id).digest("hex");
const sign = (secret: Buffer, id: string) => createHmac("sha256", secret).update(id).digest("base64url");

// 署名を確かめ、正しい場合に限りセッション ID を返す
function verifyCookie(secret: Buffer, cookie: string | undefined): string | null {
  const match = COOKIE_FORMAT.exec(cookie ?? "");
  if (!match) return null;
  const [, id, signature] = match as unknown as [string, string, string];
  // 比較にかかる時間から一致した位置を推測されないよう、一定時間で比較する(長さは形式の確認で揃っている)
  return timingSafeEqual(Buffer.from(signature), Buffer.from(sign(secret, id))) ? id : null;
}

// フォームで送信された CSRF トークンが、セッションの CSRF トークンと一致するかを一定時間で確かめる(REQ-103)
export function isValidCsrfToken(session: Session, token: string): boolean {
  const expected = Buffer.from(session.csrfToken);
  const actual = Buffer.from(token);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function createSessionStore({ db, secret, now }: SessionStoreDeps) {
  const byHash = (idHash: string) => eq(sessions.idHash, idHash);

  // 新しいセッションを発行する。userId が null の場合は、ログイン前(匿名)のセッションとする
  function issue(userId: number | null): { cookie: string; session: Session } {
    const id = randomBytes(RANDOM_BYTES).toString("base64url");
    const session: Session = { idHash: hashId(id), userId, csrfToken: randomBytes(RANDOM_BYTES).toString("base64url") };
    const time = now();
    db.insert(sessions).values({ ...session, createdAt: time, lastAccessedAt: time }).run();
    return { cookie: `${id}.${sign(secret, id)}`, session };
  }

  return {
    start: () => issue(null),

    // Cookie の値からセッションを読み込む。失効したセッションは削除し、未ログインとして扱う
    load(cookie: string | undefined): Session | null {
      const id = verifyCookie(secret, cookie);
      if (!id) return null;
      const idHash = hashId(id);
      const row = db.select().from(sessions).where(byHash(idHash)).get();
      if (!row) return null;
      const time = now();
      if (time - row.lastAccessedAt > SESSION_TIMEOUT_MS) {
        db.delete(sessions).where(byHash(idHash)).run();
        return null;
      }
      db.update(sessions).set({ lastAccessedAt: time }).where(byHash(idHash)).run();
      return { idHash, userId: row.userId, csrfToken: row.csrfToken };
    },

    // ログインの成功時に、古いセッションを削除して新しいセッションを発行する(セッション固定の防止、REQ-102)
    regenerate(old: Session | null, userId: number): { cookie: string; session: Session } {
      if (old) db.delete(sessions).where(byHash(old.idHash)).run();
      return issue(userId);
    },

    destroy(session: Session): void {
      db.delete(sessions).where(byHash(session.idHash)).run();
    },

    // 販売画面へ戻すときのメッセージを保存する。後から保存したもので上書きする
    setFlash(session: Session, id: FlashId, value: number | null = null): void {
      db.update(sessions).set({ flashCode: id, flashValue: value }).where(byHash(session.idHash)).run();
    },

    // 完了の記録(直近に確定した購入の購入トークン)があるかを確かめる(4章 R10)
    hasCompleted(session: Session): boolean {
      const row = db.select({ token: sessions.completedToken }).from(sessions).where(byHash(session.idHash)).get();
      return row?.token != null;
    },

    // 表示していないメッセージがあるかを確かめる(#54 A2)
    hasFlash(session: Session): boolean {
      const row = db.select({ id: sessions.flashCode }).from(sessions).where(byHash(session.idHash)).get();
      return row?.id != null;
    },

    // 完了の記録を消去する(4章 R5)
    clearCompleted(session: Session): void {
      db.update(sessions).set({ completedToken: null }).where(byHash(session.idHash)).run();
    },

    // 保存したメッセージを取り出して消去する(1回だけ表示する。TC-088)
    takeFlash(session: Session): Flash | null {
      const row = db
        .select({ id: sessions.flashCode, value: sessions.flashValue })
        .from(sessions)
        .where(byHash(session.idHash))
        .get();
      if (!row || !isFlashId(row.id)) return null;
      db.update(sessions).set({ flashCode: null, flashValue: null }).where(byHash(session.idHash)).run();
      return { id: row.id, value: row.value };
    },
  };
}

export type SessionStore = ReturnType<typeof createSessionStore>;

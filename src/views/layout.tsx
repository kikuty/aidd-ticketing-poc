// 画面の共通部品(アーキテクチャ設計書 3章)。仮の実装:正しい署名で、誤った内容を返す
import type { Child } from "hono/jsx";

export interface LoginUser {
  loginId: string;
  csrfToken: string;
}

export function Document(props: { title: string; children?: Child }) {
  return <>{props.children}</>;
}

export function AppLayout(props: { title: string; user: LoginUser; current?: "history"; children?: Child }) {
  return <>{props.children}</>;
}

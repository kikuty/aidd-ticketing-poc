// 完了画面(アーキテクチャ設計書 3章)。見た目は確定済みの画面案に従う
import { MESSAGES } from "../domain/messages.js";
import { AppLayout, type LoginUser } from "./layout.js";

export function CompletePage({ user }: { user: LoginUser }) {
  return (
    <AppLayout title="購入の完了" user={user}>
      <div class="card center">
        <div class="done-icon">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#197a4b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </div>
        <h1>{MESSAGES.M10}</h1>
        <a href="/sales" class="button">
          販売画面へ戻る
        </a>
      </div>
    </AppLayout>
  );
}

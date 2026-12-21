// 購入履歴画面(アーキテクチャ設計書 3章)。見た目は確定済みの画面案に従う
import { formatPurchasedAt, formatYen } from "../domain/format.js";
import { MESSAGES } from "../domain/messages.js";
import type { PurchaseHistoryRow } from "../services/history.js";
import { AppLayout, type LoginUser } from "./layout.js";

export function HistoryPage({ user, rows }: { user: LoginUser; rows: PurchaseHistoryRow[] }) {
  return (
    <AppLayout title="購入履歴" user={user} current="history">
      <div class="page-head">
        <div class="page-title">
          <h1>購入履歴</h1>
          <p class="lead">新しい順に表示しています。</p>
        </div>
        <a href="/sales" class="back-link">
          販売画面へ戻る
        </a>
      </div>
      {rows.length === 0 ? (
        <p class="empty">{MESSAGES.M07}</p>
      ) : (
        <div class="history">
          <table>
            <caption class="visually-hidden">購入履歴(新しい順)</caption>
            <thead>
              <tr>
                <th scope="col">購入日時</th>
                <th scope="col">公演</th>
                <th scope="col">券種</th>
                <th scope="col">枚数</th>
                <th scope="col">合計金額</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr>
                  <td>{formatPurchasedAt(new Date(row.purchasedAt))}</td>
                  <td>{row.showName}</td>
                  <td>{row.ticketTypeName}</td>
                  <td class="num">{row.quantity}枚</td>
                  <td class="num">{formatYen(row.totalPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppLayout>
  );
}

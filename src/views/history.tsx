// 購入履歴画面(アーキテクチャ設計書 3章)。仮の実装
import type { PurchaseHistoryRow } from "../services/history.js";
import { AppLayout, type LoginUser } from "./layout.js";

export function HistoryPage({ user, rows }: { user: LoginUser; rows: PurchaseHistoryRow[] }) {
  return (
    <AppLayout title="購入履歴" user={user} current="history">
      <h1>購入履歴</h1>
      <table>
        <tbody>
          {rows.map((row) => (
            <tr>
              <td>{row.showName}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </AppLayout>
  );
}

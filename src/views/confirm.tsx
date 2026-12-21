// 確認画面(アーキテクチャ設計書 3章)。見た目は確定済みの画面案に従う。
// 合計金額は「25,000円 × 2枚」の形式で単価と枚数を併記する(REQ-011)
import { formatYen } from "../domain/format.js";
import { calcTotal } from "../domain/purchase.js";
import type { PendingPurchase } from "../services/sales.js";
import { AppLayout, type LoginUser } from "./layout.js";

export function ConfirmPage({
  user,
  purchase,
}: {
  user: LoginUser;
  purchase: PendingPurchase;
}) {
  // 購入トークンと CSRF トークンを送るフォーム(戻る、購入を確定する)
  const hidden = (
    <>
      <input type="hidden" name="csrfToken" value={user.csrfToken} />
      <input
        type="hidden"
        name="purchaseToken"
        value={purchase.purchaseToken}
      />
    </>
  );
  return (
    <AppLayout title="購入内容の確認" user={user}>
      <div class="narrow">
        <div class="page-title">
          <h1>購入内容の確認</h1>
          <p class="lead">
            内容を確認し、よろしければ「購入を確定する」を押してください。
          </p>
        </div>
        <section class="summary" aria-label="購入内容">
          <dl>
            <div>
              <dt>公演</dt>
              <dd>{purchase.showName}</dd>
            </div>
            <div>
              <dt>券種</dt>
              <dd>{purchase.ticketTypeName}</dd>
            </div>
            <div>
              <dt>枚数</dt>
              <dd>{purchase.quantity}枚</dd>
            </div>
          </dl>
          <div class="total">
            <span class="total-label">合計金額</span>
            <span class="total-value">
              <span class="total-detail">
                {formatYen(purchase.unitPrice)} × {purchase.quantity}枚
              </span>
              <span class="total-amount">
                {formatYen(calcTotal(purchase.unitPrice, purchase.quantity))}
              </span>
            </span>
          </div>
        </section>
        <div class="actions">
          <form method="post" action="/purchase/cancel">
            {hidden}
            <button type="submit" class="button button-secondary">
              戻る
            </button>
          </form>
          <form method="post" action="/purchase/commit">
            {hidden}
            <button type="submit" class="button">
              購入を確定する
            </button>
          </form>
        </div>
      </div>
    </AppLayout>
  );
}

// 販売画面(アーキテクチャ設計書 3章)。見た目は確定済みの画面案に従う。
// 選択欄は、公演ごとにまとめた券種のラジオボタン(値は「公演 ID-券種 ID」)と、枚数の選択肢(1〜4枚)で構成する。
// 各入力項目に label 要素を関連付け、売り切れは文字で示す(REQ-107)
import { formatYen } from "../domain/format.js";
import { MAX_TICKETS_PER_PERFORMANCE } from "../domain/purchase.js";
import type { SalesShow } from "../services/sales.js";
import { AppLayout, type LoginUser } from "./layout.js";

const QUANTITIES = Array.from({ length: MAX_TICKETS_PER_PERFORMANCE }, (_, i) => i + 1);

export function SalesPage({ user, shows, message }: { user: LoginUser; shows: SalesShow[]; message?: string | undefined }) {
  return (
    <AppLayout title="販売" user={user}>
      <div class="page-title">
        <h1>チケットを選ぶ</h1>
        <p class="lead">
          公演と券種を1つ選び、枚数を選んでください。1つの公演で購入できるのは{MAX_TICKETS_PER_PERFORMANCE}枚までです。
        </p>
      </div>
      {message ? (
        <p role="alert" class="alert">
          <strong>エラー:</strong>
          {message}
        </p>
      ) : null}
      <form method="post" action="/purchase/confirm">
        <input type="hidden" name="csrfToken" value={user.csrfToken} />
        <div class="shows">
          {shows.map((show) => (
            <fieldset class="show">
              <legend>{show.name}</legend>
              {show.ticketTypes.map((type) => {
                const value = `${show.id}-${type.id}`;
                const soldOut = type.remaining === 0;
                return (
                  <label for={`t-${value}`} class="ticket">
                    <input type="radio" id={`t-${value}`} name="selection" value={value} disabled={soldOut} />
                    <span class="ticket-body">
                      <span class="ticket-name">{type.name}</span>
                      {soldOut ? <span class="sold-out">売り切れ</span> : <span class="remaining">残り{type.remaining}席</span>}
                    </span>
                    <span class="price">{formatYen(type.price)}</span>
                  </label>
                );
              })}
            </fieldset>
          ))}
        </div>
        <div class="order">
          <div class="field">
            <label for="quantity">枚数</label>
            <select id="quantity" name="quantity">
              <option value="">選んでください</option>
              {QUANTITIES.map((n) => (
                <option value={String(n)}>{n}枚</option>
              ))}
            </select>
          </div>
          <button type="submit" class="button">
            確認へ進む
          </button>
        </div>
      </form>
    </AppLayout>
  );
}

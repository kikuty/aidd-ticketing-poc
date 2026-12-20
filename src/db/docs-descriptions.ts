// テーブル定義書に載せる、表と列の意味(データモデル 3章から転記)。SQLite は列の説明を保存できないため、ここに記載する
// 表の順序は、テーブル定義書での掲載順とする。スキーマとの抜け・余分は、生成時に検出する
import type { Descriptions } from "./docs.js";

export const DESCRIPTIONS: Descriptions = {
  users: {
    label: "購入者",
    columns: {
      id: "購入者 ID",
      login_id: "ユーザーID(例:user1)。大文字・小文字を区別する",
      password_hash: "パスワードのハッシュ値。形式は pbkdf2_sha256$<反復回数>$<ソルト(Base64)>$<ハッシュ値(Base64)>(ADR-0003)",
    },
  },
  shows: {
    label: "公演",
    columns: { id: "公演 ID", name: "公演名(例:公演A)", display_order: "販売画面での表示順" },
  },
  ticket_types: {
    label: "券種",
    columns: {
      id: "券種 ID",
      show_id: "公演 ID",
      name: "券種名(例:S席)",
      price: "料金(円)",
      remaining: "残席(枚)",
      display_order: "公演内での表示順",
    },
  },
  purchases: {
    label: "購入",
    columns: {
      id: "購入 ID",
      user_id: "購入者 ID",
      ticket_type_id: "券種 ID。公演は券種から定まる",
      quantity: "枚数",
      unit_price: "購入時点の料金(円)",
      total_price: "合計金額(円)",
      purchased_at: "購入日時(UTC、ミリ秒)",
      purchase_token: "購入トークン。同じ購入の二重の確定を防ぐ(ADR-0004)",
    },
  },
  sessions: {
    label: "セッション",
    columns: {
      id_hash: "セッション ID の SHA-256 のハッシュ値(16進数)。セッション ID そのものは保存しない",
      user_id: "ログイン中の購入者 ID。NULL はログイン前(匿名)",
      csrf_token: "CSRF トークン",
      created_at: "作成日時(UTC、ミリ秒)",
      last_accessed_at: "最終アクセス日時(UTC、ミリ秒)。5分の失効の判定に用いる",
      completed_token: "直近に確定した購入の購入トークン。完了画面の表示と二重送信の判定に用いる",
      flash_code: "次の販売画面で表示するメッセージの ID(例:M05)",
      flash_value: "メッセージに埋め込む数値(残席、購入済みの枚数)",
    },
  },
  pending_purchases: {
    label: "確認中の選択",
    columns: {
      purchase_token: "購入トークン(128ビットの乱数の16進数)。確定時に purchases.purchase_token へ引き継ぐ",
      session_id_hash: "選択したセッション",
      ticket_type_id: "選択した券種 ID",
      quantity: "選択した枚数",
      created_at: "作成日時(UTC、ミリ秒)",
    },
  },
};

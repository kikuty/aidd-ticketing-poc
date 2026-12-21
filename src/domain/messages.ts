// 画面に表示するメッセージ(アーキテクチャ設計書 7.2)。後続の Issue で、使う画面の実装に合わせて追加する
export const MESSAGES = {
  M01: "ユーザーIDまたはパスワードが正しくありません。",
  M02: "ユーザーIDとパスワードを入力してください。",
  M03: "公演・券種と枚数を選んでください。",
  M04: "選択の内容が正しくありません。もう一度選んでください。",
  M05: "残席が不足しているため購入できません。(残席:{n}枚)",
  M06: "1つの公演で購入できるのは4枚までです。(購入済み:{n}枚)",
  M08: "画面の有効期限が切れました。もう一度操作してください。",
  M09: "この購入はすでに処理されたか、無効になっています。もう一度選んでください。",
  M10: "購入が完了しました。",
  M12: "ページが見つかりません。",
} as const;

export type MessageId = keyof typeof MESSAGES;

// メッセージの「{n}」を数値に置き換えた文言を返す(M05 の残席、M06 の購入済みの枚数)
export function messageText(id: MessageId, value: number | null = null): string {
  return MESSAGES[id].replace("{n}", String(value ?? ""));
}

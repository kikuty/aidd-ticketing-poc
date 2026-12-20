// 画面に表示するメッセージ(アーキテクチャ設計書 7.2)。後続の Issue で、使う画面の実装に合わせて追加する
export const MESSAGES = {
  M01: "ユーザーIDまたはパスワードが正しくありません。",
  M02: "ユーザーIDとパスワードを入力してください。",
  M08: "画面の有効期限が切れました。もう一度操作してください。",
  // 仮の実装:誤った文言
  M12: "",
} as const;

export type MessageId = keyof typeof MESSAGES;

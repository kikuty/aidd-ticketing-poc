// 仮の実装(Red の確認用):署名だけを用意し、常に誤った値を返す
export function hashPassword(_password: string, _iterations = 600_000): string {
  return "";
}
export function verifyPassword(_password: string, _stored: string): boolean {
  return true;
}

// 共通のスタイルシート(アーキテクチャ設計書 3章)。デジタル庁デザインシステムのデザイントークンの値を参照して手書きする
export const APP_CSS = `:root{--key:#0017c1;--key-hover:#00118f;--text:#1a1a1a;--sub:#4d4d4d;--bg:#f2f2f2;--line:#e6e6e6;--input:#767676;--error:#ce0000;--error-bg:#fdeeee;--success:#197a4b;--success-bg:#e6f5ec;--focus:#ffd43d}
*{box-sizing:border-box}
body{margin:0;font-family:"Noto Sans JP","Hiragino Sans","Yu Gothic UI",Meiryo,sans-serif;color:var(--text);background:var(--bg);line-height:1.6}
a{color:var(--key)}a:hover{color:var(--key-hover)}
button,input,select{font:inherit}
:focus-visible{outline:2px solid var(--text);outline-offset:2px;box-shadow:0 0 0 4px var(--focus)}
h1{margin:0;font-size:24px;line-height:1.4}
.brand{display:flex;align-items:center;gap:10px;font-size:17px;font-weight:700;letter-spacing:.02em}
.login{min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;padding:48px 16px}
.login .brand{font-size:20px}
.card{width:100%;background:#fff;border:1px solid var(--line);border-radius:12px;padding:40px 32px;display:flex;flex-direction:column;gap:24px}
.login .card{max-width:400px}
.card.center{max-width:560px;margin:24px auto 0;padding:48px 32px;align-items:center;text-align:center;gap:16px}
.card.center h1{font-size:24px;line-height:1.5}
.center .button{margin-top:16px}
.kicker{margin:0;font-size:14px;font-weight:700;color:var(--sub);letter-spacing:.08em}
.form{display:flex;flex-direction:column;gap:20px;margin:0}
.field{display:flex;flex-direction:column;gap:8px}
label{font-weight:700}
input[type=text],input[type=password],select{height:48px;padding:0 14px;border:1px solid var(--input);border-radius:8px;background:#fff;color:var(--text);font-size:16px}
.button{display:inline-flex;align-items:center;justify-content:center;height:52px;padding:0 32px;border:none;border-radius:8px;background:var(--key);color:#fff;font-weight:700;text-decoration:none;cursor:pointer}
.button:hover{background:var(--key-hover);color:#fff}
.button-outline{height:36px;padding:0 16px;border:1px solid var(--key);border-radius:8px;background:#fff;color:var(--key);font-size:14px;font-weight:500;cursor:pointer}
.alert{margin:0;padding:12px 14px;border:1px solid var(--error);border-radius:8px;background:var(--error-bg);color:var(--error);font-size:14px}
header{background:#fff;border-bottom:1px solid var(--line)}
.header-inner{max-width:1040px;margin:0 auto;padding:0 24px;min-height:64px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px}
.header-nav{display:flex;flex-wrap:wrap;align-items:center;gap:20px;font-size:14px}
.header-nav form{margin:0}
.header-nav a{font-weight:500}
.header-nav a[aria-current=page]{color:var(--text);text-decoration:none}
.user{color:var(--sub)}
.content{max-width:1040px;margin:0 auto;padding:40px 24px 56px;display:flex;flex-direction:column;gap:28px}
.content h1{font-size:28px}
.lead{margin:0;color:var(--sub)}
`;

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
.page-title{display:flex;flex-direction:column;gap:8px}
.content form{margin:0;display:flex;flex-direction:column;gap:28px}
.shows{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px;align-items:start}
.show{margin:0;padding:20px;border:1px solid var(--line);border-radius:12px;background:#fff;display:flex;flex-direction:column;gap:10px;min-width:0}
.show legend{float:left;width:100%;padding:0;margin:0 0 6px;font-size:18px;font-weight:700}
.ticket{display:flex;align-items:center;gap:12px;min-height:56px;padding:8px 14px;border:1px solid var(--line);border-radius:8px;background:#fff;font-weight:400;cursor:pointer}
.ticket:has(input:checked){border:2px solid var(--key);padding:7px 13px}
.ticket:has(input:disabled){background:var(--bg);cursor:not-allowed}
.ticket input{width:20px;height:20px;margin:0;accent-color:var(--key)}
.ticket-body{flex:1;display:flex;flex-direction:column;gap:2px}
.ticket-name,.price{font-weight:700}
.remaining{font-size:13px;color:var(--sub)}
.sold-out{align-self:flex-start;display:inline-flex;align-items:center;height:24px;padding:0 8px;border-radius:4px;background:var(--line);color:var(--sub);font-size:13px;font-weight:700}
.order{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:20px;padding:20px 24px;background:#fff;border:1px solid var(--line);border-radius:12px}
.order select{min-width:200px}
.order .button{padding:0 40px}
.narrow{width:100%;max-width:560px;margin:0 auto;display:flex;flex-direction:column;gap:24px}
.summary{background:#fff;border:1px solid var(--line);border-radius:12px;padding:8px 28px 24px}
.summary dl{margin:0}
.summary dl div{display:flex;justify-content:space-between;align-items:baseline;gap:16px;padding:16px 0;border-bottom:1px solid var(--line)}
.summary dl div:last-child{border-bottom:none}
.summary dt{color:var(--sub)}
.summary dd{margin:0;font-weight:700}
.total{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-top:8px;padding:20px;background:#e8f1fe;border-radius:8px}
.total-label{font-weight:700}
.total-value{display:flex;flex-direction:column;align-items:flex-end;gap:2px}
.total-detail{font-size:14px;color:var(--sub)}
.total-amount{font-size:32px;font-weight:700;color:var(--key);letter-spacing:.01em}
.actions{display:flex;flex-wrap:wrap;gap:16px;justify-content:flex-end}
.content .actions form{margin:0;flex:1 1 160px;display:flex;flex-direction:row;gap:0}
.actions .button{flex:1}
.button-secondary{border:1px solid var(--key);background:#fff;color:var(--key)}
.page-head{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:16px}
.back-link{font-weight:500}
.empty{margin:0;padding:32px 24px;background:#fff;border:1px solid var(--line);border-radius:12px;color:var(--sub);text-align:center}
.history{background:#fff;border:1px solid var(--line);border-radius:12px;overflow-x:auto}
.history table{width:100%;border-collapse:collapse;text-align:left}
.history th{padding:14px 20px;font-size:14px;color:var(--sub);font-weight:700;background:#f8f8fb;border-bottom:1px solid var(--line);white-space:nowrap}
.history td{padding:16px 20px;border-bottom:1px solid var(--line);white-space:nowrap}
.history tr:last-child td{border-bottom:none}
.history .num{text-align:right}
.visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.done-icon{width:72px;height:72px;border-radius:50%;background:#e6f5ec;display:flex;align-items:center;justify-content:center}
.button-secondary:hover{background:#e8f1fe;color:var(--key)}
`;

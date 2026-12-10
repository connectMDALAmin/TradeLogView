// Branded HTML emails (table layout and inline styles so they look right in Gmail, Outlook and phones).
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const F = 'Inter,Segoe UI,Arial,sans-serif';

function shell(site: string, title: string, inner: string, why: string) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#f4f6f5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f5;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
<tr><td style="padding:0 4px 18px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td><img src="${site}/icon-96.png" width="34" height="34" alt="TradeLogView" style="display:block;border-radius:8px;border:0"></td>
<td style="padding-left:10px;font:800 18px ${F};color:#121a20">TradeLog<span style="color:#0b7a62">View</span></td></tr></table></td></tr>
<tr><td style="background:#ffffff;border:1px solid #e4e8ea;border-radius:16px;padding:34px 32px">${inner}</td></tr>
<tr><td style="padding:20px 8px 0;font:12px/1.6 ${F};color:#8a949e;text-align:center">${why}<br>
Questions? Reply to this email or write to <a href="mailto:support@tradelogview.com" style="color:#66727f">support@tradelogview.com</a><br>
© ${new Date().getFullYear()} TradeLogView · <a href="${site}" style="color:#66727f">tradelogview.com</a></td></tr>
</table></td></tr></table></body></html>`;
}

const button = (href: string, label: string) => `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:10px;background:#0b7a62">
<a href="${href}" style="display:inline-block;padding:14px 26px;font:700 15px ${F};color:#ffffff;text-decoration:none;border-radius:10px">${label}</a></td></tr></table>`;
const backup = (href: string, hours: string) => `<p style="margin:22px 0 0;font:13px/1.6 ${F};color:#66727f">This link expires in ${hours}. If the button doesn’t work, copy this link into your browser:<br><a href="${href}" style="color:#0b7a62;word-break:break-all">${esc(href)}</a></p>`;

export function verifyEmail(site: string, name: string, link: string) {
  const hi = name ? `Hi ${esc(name.split(' ')[0])}, welcome` : 'Welcome';
  const steps = [['Import trades from your broker CSV or MT4/MT5'], ['See your win rate, profit factor and P&amp;L calendar'], ['Write your first journal entry']];
  const inner = `<h1 style="margin:0 0 10px;font:800 24px/1.25 ${F};color:#121a20">Confirm your email</h1>
<p style="margin:0 0 22px;font:15px/1.6 ${F};color:#4a5560">${hi} to TradeLogView. Please confirm this is your email address so we can keep your trading journal safe.</p>
${button(link, 'Confirm email address')}${backup(link, '3 days')}
<hr style="border:0;border-top:1px solid #e4e8ea;margin:26px 0">
<p style="margin:0 0 8px;font:700 14px ${F};color:#121a20">What you can do next</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="font:14px/1.5 ${F};color:#4a5560">${steps.map((s, i) => `<tr><td style="padding:3px 10px 3px 0;color:#0b7a62;font-weight:800">${i + 1}</td><td>${s[0]}</td></tr>`).join('')}</table>`;
  return {
    subject: 'Confirm your email for TradeLogView',
    html: shell(site, 'Confirm your email', inner, 'You received this email because someone signed up for TradeLogView with this address. If it wasn’t you, you can safely ignore it.'),
    text: `${hi} to TradeLogView.\n\nConfirm your email address: ${link}\n\nThis link expires in 3 days. If you didn't sign up, ignore this email.\n\nTradeLogView · ${site}`,
  };
}

export function resetEmail(site: string, link: string) {
  const inner = `<h1 style="margin:0 0 10px;font:800 24px/1.25 ${F};color:#121a20">Reset your password</h1>
<p style="margin:0 0 22px;font:15px/1.6 ${F};color:#4a5560">We got a request to reset the password for your TradeLogView account. Choose a new one with the button below.</p>
${button(link, 'Choose a new password')}${backup(link, '1 hour')}`;
  return {
    subject: 'Reset your TradeLogView password',
    html: shell(site, 'Reset your password', inner, 'If you didn’t ask to reset your password, you can ignore this email: your password stays the same.'),
    text: `Reset your TradeLogView password: ${link}\n\nThis link expires in 1 hour. If you didn't ask for this, ignore this email.\n\nTradeLogView · ${site}`,
  };
}

/** A plain message from the team (one member or a campaign). Text paragraphs only; links become clickable. */
export function messageEmail(site: string, subject: string, body: string, name: string, unsub?: string) {
  const text = body.replace(/\{name\}/g, (name || '').split(' ')[0] || 'there');
  const paras = text.split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px;font:15px/1.6 ${F};color:#2b343c">${esc(p).replace(/\n/g, '<br>').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#0b7a62">$1</a>')}</p>`).join('');
  const inner = `<h1 style="margin:0 0 16px;font:800 22px/1.3 ${F};color:#121a20">${esc(subject)}</h1>${paras}`;
  const why = unsub ? `You get these emails because you have a TradeLogView account. <a href="${unsub}" style="color:#66727f">Unsubscribe</a>` : 'This message was sent to you by the TradeLogView team.';
  return { subject, html: shell(site, subject, inner, why), text: text + (unsub ? `\n\nUnsubscribe: ${unsub}` : '') + `\n\nTradeLogView · ${site}` };
}

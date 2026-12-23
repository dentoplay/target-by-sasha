// Sends a booking to Telegram. Set TG_BOT_TOKEN and TG_CHAT_ID in Netlify → Site settings → Environment variables.
const esc = s => String(s ?? '').slice(0, 200).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

export default async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  let d;
  try { d = await req.json(); } catch { return new Response('Bad request', { status: 400 }); }

  if (d.website) return new Response('ok'); // honeypot: bots fill hidden field
  if (!d.name || !/\d{9,}/.test(String(d.phone || '').replace(/\D/g, '')) || !/^\d{4}-\d\d-\d\d$/.test(d.date) || !/^\d\d:\d\d$/.test(d.time)) {
    return new Response('Bad request', { status: 400 });
  }

  const { TG_BOT_TOKEN, TG_CHAT_ID } = process.env;
  if (!TG_BOT_TOKEN || !TG_CHAT_ID) return new Response('Not configured', { status: 500 });

  const digits = String(d.phone).replace(/\D/g, '');
  const text =
`<b>📞 Новая запись на звонок</b>

<b>Когда:</b> ${esc(d.when)} (${esc(d.date)} ${esc(d.time)}, Израиль)
<b>Имя:</b> ${esc(d.name)}
<b>Телефон:</b> ${esc(d.phone)}
<b>Ниша:</b> ${esc(d.niche) || '—'}

WhatsApp: https://wa.me/${digits}`;

  const r = await fetch(`https://api.telegram.org/bot${TG_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: TG_CHAT_ID, text, parse_mode: 'HTML', disable_web_page_preview: true }),
  });
  return new Response(r.ok ? 'ok' : 'telegram error', { status: r.ok ? 200 : 502 });
};

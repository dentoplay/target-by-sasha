// Sends a booking to Sasha's Telegram. Netlify env vars: TG_BOT_TOKEN, TG_CHAT_ID.
// Optional email confirmation to the client via Resend: RESEND_API_KEY, MAIL_FROM (e.g. "Саша <hello@targetbysasha.com>").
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

  const channels = { telegram: 'Telegram', whatsapp: 'WhatsApp', email: 'Почта' };
  if (!channels[d.channel]) return new Response('Bad request', { status: 400 });
  const email = String(d.email || '').trim();
  if (d.channel === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return new Response('Bad request', { status: 400 });
  const digits = String(d.phone).replace(/\D/g, '');
  const text =
`<b>📅 Новая запись на созвон (Zoom)</b>

<b>Когда:</b> ${esc(d.when)} (${esc(d.date)} ${esc(d.time)}, Израиль)
<b>Имя:</b> ${esc(d.name)}
<b>Телефон:</b> ${esc(d.phone)}
<b>Email:</b> ${esc(email) || '—'}
<b>Ниша:</b> ${esc(d.niche) || '—'}
<b>Подтверждение и Zoom прислать в:</b> ${channels[d.channel]}

WhatsApp: https://wa.me/${digits}`;

  const r = await fetch(`https://api.telegram.org/bot${TG_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: TG_CHAT_ID, text, parse_mode: 'HTML', disable_web_page_preview: true }),
  });
  if (!r.ok) return new Response('telegram error', { status: 502 });

  const { RESEND_API_KEY, MAIL_FROM } = process.env;
  if (d.channel === 'email' && RESEND_API_KEY && MAIL_FROM) {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: MAIL_FROM,
        to: email,
        subject: `Созвон с Сашей: ${String(d.when).slice(0, 60)}`,
        html: `<p>Здравствуйте, ${esc(d.name)}!</p><p>Вы записаны на созвон <b>${esc(d.when)}</b> по израильскому времени.</p><p>Ссылку на Zoom пришлю перед встречей.</p><p>Саша · Target By Sasha<br>Telegram: t.me/Sanya_Target · WhatsApp: +972 55-259-7599</p>`,
      }),
    }).catch(() => {});
  }
  return new Response('ok');
};

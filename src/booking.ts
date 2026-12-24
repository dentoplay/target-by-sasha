// Working hours in Israel time. Day: 0=Sun … 6=Sat. null = day off.
const HOURS: Record<number, [number, number] | null> = {
  0: [10, 19], 1: [10, 19], 2: [10, 19], 3: [10, 19], 4: [10, 19],
  5: [10, 13], 6: null,
};
const STEP_MIN = 30;
const DAYS_AHEAD = 14;
const MIN_LEAD_MIN = 120; // earliest slot: 2 hours from now
const TZ = 'Asia/Jerusalem';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const daysEl = $('days'), timesEl = $('times'), summary = $('summary');
const submit = $<HTMLButtonElement>('submit'), status = $('status');
const form = $<HTMLFormElement>('bookForm');

// "Now" in Israel, as wall-clock parts
const nowParts = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day, min: +p.hour * 60 + +p.minute };
};

const pad = (n: number) => String(n).padStart(2, '0');
const fmtTime = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
const weekday = new Intl.DateTimeFormat('ru-RU', { weekday: 'short', timeZone: 'UTC' });
const longDate = new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const dayMonth = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' });

type Day = { iso: string; date: Date; slots: number[] };
const days: Day[] = [];
{
  const now = nowParts();
  for (let i = 0; days.length < 10 && i < DAYS_AHEAD; i++) {
    const date = new Date(Date.UTC(now.y, now.m - 1, now.d + i));
    const hours = HOURS[date.getUTCDay()];
    if (!hours) continue;
    const slots: number[] = [];
    for (let t = hours[0] * 60; t < hours[1] * 60; t += STEP_MIN) {
      if (i === 0 && t < now.min + MIN_LEAD_MIN) continue;
      slots.push(t);
    }
    if (slots.length) days.push({ iso: date.toISOString().slice(0, 10), date, slots });
  }
}

let picked: { day?: Day; time?: number } = {};
let channel = '';
const channelsEl = $('channels');
const CH_NAME: Record<string, string> = { telegram: 'Telegram', whatsapp: 'WhatsApp', email: 'почту' };

const radio = (btn: HTMLButtonElement, group: HTMLElement) => {
  group.querySelectorAll('[role=radio]').forEach(b => b.setAttribute('aria-checked', String(b === btn)));
};

daysEl.innerHTML = days.map((d, i) =>
  `<button type="button" role="radio" aria-checked="false" class="bk-day" data-i="${i}">
     <small>${weekday.format(d.date)}</small><b>${d.date.getUTCDate()}</b><small>${d.date.toLocaleString('ru-RU', { month: 'short', timeZone: 'UTC' })}</small>
   </button>`).join('');

daysEl.addEventListener('click', e => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.bk-day');
  if (!btn) return;
  radio(btn, daysEl);
  picked = { day: days[+btn.dataset.i!] };
  timesEl.innerHTML = picked.day!.slots.map(t =>
    `<button type="button" role="radio" aria-checked="false" class="bk-time" data-t="${t}">${fmtTime(t)}</button>`).join('');
  update();
});

timesEl.addEventListener('click', e => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.bk-time');
  if (!btn) return;
  radio(btn, timesEl);
  picked.time = +btn.dataset.t!;
  update();
});

channelsEl.addEventListener('click', e => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.bk-ch');
  if (!btn) return;
  radio(btn, channelsEl);
  channel = btn.dataset.ch!;
  $('emailWrap').hidden = channel !== 'email';
  if (channel === 'email') $<HTMLInputElement>('email').focus();
  update();
});

const val = (id: string) => ($<HTMLInputElement>(id).value || '').trim();
const phoneOk = () => val('phone').replace(/\D/g, '').length >= 9;
const emailOk = () => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val('email'));

function update() {
  const { day, time } = picked;
  summary.textContent = day && time !== undefined
    ? `📅 ${longDate.format(day.date)}, ${fmtTime(time)} (время Израиля)`
    : day ? 'Теперь выберите время' : 'Выберите день и время';
  if (day && time !== undefined && !channel) summary.textContent += ' · выберите, куда прислать подтверждение';
  if (channel === 'email' && !emailOk()) summary.textContent += ' · укажите email';
  submit.disabled = !(day && time !== undefined && val('name') && phoneOk() && channel && (channel !== 'email' || emailOk()));
}
form.addEventListener('input', update);

form.addEventListener('submit', async e => {
  e.preventDefault();
  if (submit.disabled) return;
  status.textContent = '';
  submit.disabled = true;
  submit.firstChild!.textContent = 'Отправляю… ';
  const when = `${longDate.format(picked.day!.date)}, ${fmtTime(picked.time!)}`;
  try {
    const res = await fetch('/.netlify/functions/book', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: val('name'), phone: val('phone'), email: val('email'), niche: val('niche'), website: val('website'), channel,
        date: picked.day!.iso, time: fmtTime(picked.time!), when,
      }),
    });
    if (!res.ok) throw new Error(String(res.status));
    form.hidden = true;
    const d = picked.day!, t = picked.time!;
    const whenShort = `${dayMonth.format(d.date)} (${weekday.format(d.date)}) в ${fmtTime(t)}`;
    const msg = `Здравствуйте! Я ${val('name')}, записался(ась) на созвон ${whenShort} по израильскому времени. Пришлите, пожалуйста, ссылку на Zoom.`;
    const confirmBtn = $<HTMLAnchorElement>('confirmBtn');
    if (channel === 'email') {
      $('doneText').textContent = `Созвон ${whenShort} по израильскому времени. Подтверждение и ссылку на Zoom пришлю на ${val('email')}.`;
      confirmBtn.hidden = true;
    } else {
      $('doneText').textContent = `Созвон ${whenShort} по израильскому времени. Нажмите кнопку ниже и отправьте сообщение — в этот чат я пришлю подтверждение и ссылку на Zoom.`;
      confirmBtn.href = channel === 'whatsapp'
        ? `https://wa.me/972552597599?text=${encodeURIComponent(msg)}`
        : `https://t.me/Sanya_Target?text=${encodeURIComponent(msg)}`;
      confirmBtn.firstChild!.textContent = `Получить подтверждение в ${CH_NAME[channel]} `;
    }
    const stamp = (min: number) => `${d.iso.replace(/-/g, '')}T${pad(Math.floor(min / 60))}${pad(min % 60)}00`;
    $<HTMLAnchorElement>('gcalBtn').href = 'https://calendar.google.com/calendar/render?action=TEMPLATE'
      + `&text=${encodeURIComponent('Созвон с Сашей (таргет) — Zoom')}`
      + `&dates=${stamp(t)}/${stamp(t + 15)}&ctz=${encodeURIComponent(TZ)}`
      + `&details=${encodeURIComponent('Ссылку на Zoom Саша пришлёт перед встречей.')}`;
    $('done').hidden = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch {
    status.innerHTML = 'Не получилось отправить. Напишите, пожалуйста, в <a href="https://t.me/Sanya_Target">Telegram</a> или <a href="https://wa.me/972552597599">WhatsApp</a>.';
    submit.firstChild!.textContent = 'Записаться на созвон ';
    update();
  }
});

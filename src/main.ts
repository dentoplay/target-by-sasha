import './styles.css';
import './cases';

document.querySelectorAll<HTMLButtonElement>('.case-more').forEach(button => {
  button.addEventListener('click', () => {
    const details = button.nextElementSibling as HTMLElement | null;
    if (!details) return;
    details.hidden = !details.hidden;
    button.setAttribute('aria-expanded', String(!details.hidden));
    button.innerHTML = details.hidden
      ? 'Подробнее о кейсе <span>↗</span>'
      : 'Свернуть кейс <span>↑</span>';
  });
});

const counters = [...document.querySelectorAll<HTMLElement>('[data-count]')];
if (counters.length && 'IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const format = (value: number, decimals: number) =>
    value.toLocaleString('ru-RU', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  const run = (el: HTMLElement) => {
    const target = Number(el.dataset.count);
    const decimals = (el.dataset.count?.split('.')[1] ?? '').length;
    const suffix = el.dataset.suffix ?? '';
    const start = performance.now();
    const duration = 1400;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = format(target * eased, decimals) + suffix;
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);
      run(entry.target as HTMLElement);
    });
  }, { threshold: 0.6 });
  counters.forEach(el => observer.observe(el));
}

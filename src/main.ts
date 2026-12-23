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

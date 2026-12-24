document.querySelectorAll<HTMLElement>('[data-open]').forEach(button => {
  const dialog = document.getElementById(button.dataset.open!) as HTMLDialogElement;
  button.addEventListener('click', () => { dialog.showModal(); dialog.scrollTop = 0; });
  // A click on the backdrop lands on the dialog itself, outside its box.
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
});

// Phone action bar: hidden while the hero or the final call to action is on screen.
const bar = document.getElementById('bar')!;
const onScreen = new Set<Element>();
const observer = new IntersectionObserver(entries => {
  entries.forEach(e => e.isIntersecting ? onScreen.add(e.target) : onScreen.delete(e.target));
  bar.classList.toggle('show', onScreen.size === 0);
  bar.inert = onScreen.size > 0;
});
[document.querySelector('.hero'), document.getElementById('contact')].forEach(el => el && observer.observe(el));

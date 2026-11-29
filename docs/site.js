(() => {
  'use strict';
  document.documentElement.classList.add('js');
  const menu = document.querySelector('.menu-toggle');
  const nav = document.getElementById('navigation');
  menu.hidden = false;
  const closeMenu = () => { menu.setAttribute('aria-expanded', 'false'); nav.classList.remove('is-open'); };
  menu.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
  });
  nav.addEventListener('click', event => { if (event.target.closest('a')) closeMenu(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && nav.classList.contains('is-open')) { closeMenu(); menu.focus(); } });

  const hero = document.querySelector('.hero-video');
  const motion = document.querySelector('.motion-toggle');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let backgroundWanted = !reducedMotion.matches && !navigator.connection?.saveData;
  let heroVisible = true;
  let playingBeforeDialog = false;
  let dialogOpen = false;
  motion.hidden = false;
  function updateMotionLabel() {
    const playing = !hero.paused;
    motion.querySelector('[data-motion-icon]').textContent = playing ? 'Ⅱ' : '▶';
    motion.querySelector('[data-motion-label]').textContent = playing ? 'Pause' : 'Play';
    motion.setAttribute('aria-label', playing ? 'Pause background video' : 'Play background video');
  }
  function syncBackground() {
    if (backgroundWanted && heroVisible && !document.hidden && !dialogOpen) {
      if (!hero.getAttribute('src')) hero.src = hero.dataset.src;
      hero.play().catch(error => {
        if (error.name !== 'AbortError') backgroundWanted = false;
        updateMotionLabel();
      });
    } else hero.pause();
  }
  hero.addEventListener('play', updateMotionLabel);
  hero.addEventListener('pause', updateMotionLabel);
  hero.addEventListener('error', () => { backgroundWanted = false; motion.hidden = true; });
  motion.addEventListener('click', () => { backgroundWanted = hero.paused; syncBackground(); });
  reducedMotion.addEventListener('change', () => { backgroundWanted = !reducedMotion.matches && !navigator.connection?.saveData; syncBackground(); });
  document.addEventListener('visibilitychange', syncBackground);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => { heroVisible = entries[0].isIntersecting; syncBackground(); }, {threshold: 0.1}).observe(hero);
  } else syncBackground();

  const dialog = document.querySelector('.video-dialog');
  const preview = dialog.querySelector('video');
  const watch = document.querySelector('[data-watch]');
  if (typeof dialog.showModal === 'function') {
    watch.addEventListener('click', event => {
      event.preventDefault();
      playingBeforeDialog = backgroundWanted;
      dialogOpen = true;
      syncBackground();
      if (!preview.getAttribute('src')) preview.src = preview.dataset.previewSrc;
      dialog.showModal();
      preview.play().catch(() => {});
    });
    dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => {
      preview.pause();
      dialogOpen = false;
      backgroundWanted = playingBeforeDialog && !reducedMotion.matches;
      syncBackground();
      watch.focus();
    });
  }
})();

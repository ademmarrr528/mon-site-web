/* =========================================================
   PORTFOLIO ADEM MARINE — script principal
   1. Contenu : projets, menu, galerie à explorer, sélection,
      réseaux, liens… (fonctionne même sans les animations)
   2. Animations : écran de chargement, nom qui s'écrit, sphère,
      frise horizontale, animations au scroll (GSAP + ScrollTrigger
      + SplitText) et défilement fluide (Lenis).
   ========================================================= */
(function () {
  'use strict';

  const root = document.documentElement;
  const allProjets = window.PROJETS || [];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const motion = !!(window.gsap && window.ScrollTrigger && window.SplitText) && !reduceMotion;

  let lenis = null;

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const pad = (n) => String(n).padStart(2, '0');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));


  /* =======================================================
     1. CONTENU
     ======================================================= */

  /* ---------- Visionneuse (projets + galerie) ---------- */
  // Un projet avec une « galerie » affiche toutes ses images les unes sous les autres
  const viewer = $('#viewer');
  const viewerInner = $('.viewer__inner', viewer);
  function openViewer(p) {
    const items = p.galerie && p.galerie.length ? p.galerie : [{ image: p.image }];
    const gallery = items.length > 1;
    viewerInner.classList.toggle('is-gallery', gallery);
    viewerInner.innerHTML = (gallery ? `<header class="viewer__head"><p class="viewer__title">${esc(p.titre)}</p><p class="viewer__type">${esc(p.type)} · ${esc(p.annee)}</p></header>` : '')
      + items.map((it) => `<figure class="viewer__fig"><img class="viewer__img" src="${esc(it.image)}" alt="${esc(p.titre)}, ${esc(it.legende || p.type)}">${it.legende ? `<figcaption>${esc(it.legende)}</figcaption>` : ''}</figure>`).join('');
    viewerInner.scrollTop = 0;
    if (typeof viewer.showModal === 'function') viewer.showModal(); else viewer.setAttribute('open', '');
    if (lenis) lenis.stop();
  }
  $('.viewer__close', viewer).addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', (e) => {
    if (e.target === viewer || e.target === viewerInner || e.target.classList.contains('viewer__fig')) viewer.close();
  });
  viewer.addEventListener('close', () => { if (lenis) lenis.start(); });

  /* ---------- Projets : le projet au centre, les autres en tambour sur les côtés ---------- */
  const categories = { affiche: 'Affiche', print: 'Print', edition: 'Édition', bannieres: 'Bannières web', web: 'Concept web' };
  const showcase = $('.showcase');
  const screensBox = $('.showcase__screens', showcase);
  const titleIn = $('.showcase__title-in', showcase);
  const countEl = $('.showcase__count', showcase);
  const typeEl = $('.showcase__type', showcase);
  const bar = $('.showcase__bar', showcase);
  // Images qui défilent dans l'écran central, comme une vidéo du projet
  const shotsOf = (p) => (p.galerie && p.galerie.length > 1 ? p.galerie.map((g) => g.image) : [p.apercu || p.image]);
  screensBox.innerHTML = allProjets.map((p, i) => `<div class="showcase__screen" style="--c:${esc(p.couleur)}" data-index="${i}">${shotsOf(p).map((src, k) => `<span class="showcase__shot${src === p.apercu ? '' : ' showcase__shot--poster'}"${k ? ' style="visibility:hidden"' : ''}><img src="${esc(src)}" alt="${k ? '' : `${esc(p.titre)}, ${esc(p.type)}`}" loading="lazy"></span>`).join('')}</div>`).join('');
  const screens = $$('.showcase__screen', screensBox);
  bar.innerHTML = allProjets.map((p, i) => `<li><button type="button" data-index="${i}" aria-label="Projet ${i + 1} : ${esc(p.titre)}"></button></li>`).join('');
  const barItems = $$('li', bar);
  const cardHTML = allProjets.map((p, i) => `<button class="showcase__card${p.apercu ? '' : ' is-poster'}" type="button" tabindex="-1" data-index="${i}" style="--c:${esc(p.couleur)}"><img src="${esc(p.apercu || p.image)}" alt="" loading="lazy" draggable="false"></button>`).join('');
  $$('.showcase__col', showcase).forEach((col) => { col.innerHTML = cardHTML; });
  const cards = $$('.showcase__card', showcase);

  let current = -1;
  let shotIndex = 0;
  let titleTl = null;
  function showProject(i, dir = 1) {
    if (i === current) return;
    const p = allProjets[i];
    const prev = screens[current];
    current = i;
    shotIndex = 0;
    const next = screens[i];
    $$('.showcase__shot', next).forEach((shot, k) => { shot.style.visibility = k ? 'hidden' : 'visible'; if (window.gsap) gsap.set(shot, { yPercent: 0, clearProps: 'filter' }); });
    next.classList.add('is-active');
    countEl.textContent = pad(i + 1);
    typeEl.textContent = `${categories[p.categorie] || p.categorie} · ${p.annee}`;
    barItems.forEach((li, k) => { li.classList.toggle('is-active', k === i); li.classList.toggle('is-done', k < i); });
    cards.forEach((c) => c.classList.toggle('is-active', Number(c.dataset.index) === i));
    if (window.gsap && motion && prev) {
      // scroll rapide : on range tous les autres écrans pour qu'il n'en reste que deux
      screens.forEach((sc) => {
        if (sc === next || sc === prev) return;
        gsap.killTweensOf(sc);
        sc.classList.remove('is-active');
        gsap.set(sc, { clearProps: 'zIndex,clipPath,transform' });
      });
      gsap.killTweensOf([next, prev]);
      gsap.set(next, { zIndex: 2 }); gsap.set(prev, { zIndex: 1, clipPath: 'inset(0% 0% 0% 0%)' });
      gsap.fromTo(next, { clipPath: dir > 0 ? 'inset(100% 0% 0% 0%)' : 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.75, ease: 'expo.inOut', onComplete: () => { if (prev !== screens[current]) prev.classList.remove('is-active'); } });
      gsap.fromTo(prev, { yPercent: 0 }, { yPercent: dir > 0 ? -12 : 12, duration: 0.75, ease: 'expo.inOut', onComplete: () => gsap.set(prev, { yPercent: 0 }) });
      if (titleTl) titleTl.kill();
      titleTl = gsap.timeline()
        .to(titleIn, { yPercent: dir > 0 ? -105 : 105, duration: 0.28, ease: 'power2.in' })
        .call(() => { titleIn.textContent = allProjets[current].titre; })
        .fromTo(titleIn, { yPercent: dir > 0 ? 105 : -105 }, { yPercent: 0, duration: 0.6, ease: 'expo.out', immediateRender: false });
    } else {
      if (prev) prev.classList.remove('is-active');
      titleIn.textContent = p.titre;
    }
  }
  showProject(0);
  // l'écran du projet en cours fait défiler ses images toutes seules
  let showcaseVisible = false;
  if ('IntersectionObserver' in window) new IntersectionObserver((e) => { showcaseVisible = e[0].isIntersecting; }).observe(showcase);
  if (!reduceMotion) {
    setInterval(() => {
      if (!showcaseVisible || !window.gsap) return;
      const shots = $$('.showcase__shot', screens[current]);
      if (shots.length < 2) return;
      const from = shots[shotIndex];
      shotIndex = (shotIndex + 1) % shots.length;
      const to = shots[shotIndex];
      to.style.visibility = 'visible';
      gsap.set(to, { zIndex: 2 }); gsap.set(from, { zIndex: 1 });
      gsap.fromTo(to, { yPercent: 100 }, { yPercent: 0, duration: 0.9, ease: 'expo.inOut' });
      gsap.to(from, { yPercent: -30, filter: 'brightness(0.5)', duration: 0.9, ease: 'expo.inOut', onComplete: () => { from.style.visibility = 'hidden'; gsap.set(from, { yPercent: 0, clearProps: 'filter' }); } });
    }, 2600);
  }
  let goToProject = (i) => showProject(i, i > current ? 1 : -1);   // remplacé par le scroll quand les animations sont actives
  showcase.addEventListener('click', (e) => {
    const pick = e.target.closest('.showcase__card, .showcase__bar button');
    if (pick) { goToProject(Number(pick.dataset.index)); return; }
    if (e.target.closest('.showcase__frame')) openViewer(allProjets[current]);
  });

  /* ---------- Outils : les logos tourbillonnent puis se rangent ---------- */
  // Pour ajouter ou retirer un outil, modifie cette liste (ab = lettres de l'icône, bg = fond, fg = lettres)
  const outils = [
    { nom: 'Photoshop', ab: 'Ps', bg: '#001e36', fg: '#31a8ff' },
    { nom: 'Illustrator', ab: 'Ai', bg: '#330000', fg: '#ff9a00' },
    { nom: 'InDesign', ab: 'Id', bg: '#49021f', fg: '#ff3366' },
    { nom: 'After Effects', ab: 'Ae', bg: '#00005b', fg: '#d291ff' },
    { nom: 'Premiere Pro', ab: 'Pr', bg: '#00005b', fg: '#9999ff' },
    { nom: 'Lightroom', ab: 'Lr', bg: '#001e36', fg: '#74c0ff' },
    { nom: 'Figma', figma: true, bg: '#1e1e1e' },
    { nom: 'Canva', ab: 'Canva', bg: 'linear-gradient(135deg, #00c4cc, #7d2ae8)', fg: '#ffffff', small: true },
  ];
  const figmaSVG = '<svg viewBox="0 0 38 57" aria-hidden="true"><path fill="#1abcfe" d="M19 28.5a9.5 9.5 0 1 1 19 0 9.5 9.5 0 0 1-19 0z"/><path fill="#0acf83" d="M0 47.5A9.5 9.5 0 0 1 9.5 38H19v9.5a9.5 9.5 0 1 1-19 0z"/><path fill="#ff7262" d="M19 0v19h9.5a9.5 9.5 0 1 0 0-19H19z"/><path fill="#f24e1e" d="M0 9.5A9.5 9.5 0 0 0 9.5 19H19V0H9.5A9.5 9.5 0 0 0 0 9.5z"/><path fill="#a259ff" d="M0 28.5A9.5 9.5 0 0 0 9.5 38H19V19H9.5A9.5 9.5 0 0 0 0 28.5z"/></svg>';
  const toolTile = (o, dup) => `<div class="tool${dup ? ' is-dup' : ''}"${dup ? ' aria-hidden="true"' : ''}><span class="tool__icon" style="background:${o.bg};color:${o.fg || '#fff'}">${o.figma ? figmaSVG : `<b${o.small ? ' class="is-small"' : ''}>${esc(o.ab)}</b>`}</span><span class="tool__name">${esc(o.nom)}</span></div>`;
  const TOOL_COPIES = 5;   // chaque logo apparaît 5 fois dans le tourbillon, puis seul l'original reste
  $('.tools__swirl').innerHTML = outils.map((o) => toolTile(o, false)).join('')
    + Array.from({ length: TOOL_COPIES - 1 }, () => outils.map((o) => toolTile(o, true)).join('')).join('');
  const toolEls = $$('.tool');

  /* ---------- Sélection : les affiches défilent dans le cadre ---------- */
  const reelBox = $('.reel__slides');
  reelBox.innerHTML = allProjets.map((p, i) => `<div class="reel-slide${i === 0 ? ' is-active' : ''}" style="--c:${esc(p.couleur)}"><img src="${esc(p.image)}" alt="" loading="lazy" width="640" height="960"></div>`).join('');
  const reelSlides = $$('.reel-slide', reelBox);
  let reelIndex = 0;
  if (!reduceMotion && reelSlides.length > 1) {
    setInterval(() => {
      reelSlides[reelIndex].classList.remove('is-active');
      reelIndex = (reelIndex + 1) % reelSlides.length;
      reelSlides[reelIndex].classList.add('is-active');
    }, 850);
  }

  /* ---------- Menu façon lookbook ---------- */
  const header = $('.header');
  const qmenu = $('.qmenu');
  const qToggle = $('.qmenu__toggle', qmenu);
  const qBg = $('.qmenu__bg', qmenu);
  const qList = $('.qmenu__list', qmenu);
  const qItems = $$('.qmenu__item', qmenu);
  const qRoll = $('.qmenu__roll', qmenu);
  let menuOpen = false;
  let closedSize = null;
  let closeTimer;

  function setCurrent(i) {
    qRoll.style.transform = `translateY(${-1.2 * i}em)`;
    qItems.forEach((item, k) => item.classList.toggle('is-current', k === i));
  }
  setCurrent(0);

  function openMenu() {
    clearTimeout(closeTimer);
    if (menuOpen) return;
    menuOpen = true;
    closedSize = { w: qToggle.offsetWidth, h: qToggle.offsetHeight };
    qmenu.classList.add('is-open');
    qToggle.setAttribute('aria-expanded', 'true');
    const W = qList.offsetWidth;
    const H = closedSize.h + qList.offsetHeight;
    if (window.gsap) {
      gsap.killTweensOf([qBg, qToggle, qItems]);
      gsap.fromTo(qToggle, { width: closedSize.w }, { width: W, duration: 0.5, ease: 'expo.out' });
      gsap.fromTo(qBg, { width: closedSize.w, height: closedSize.h }, { width: W, height: H, duration: 0.55, ease: 'expo.out' });
      gsap.fromTo(qItems, { autoAlpha: 0, y: -8 }, { autoAlpha: 1, y: 0, duration: 0.45, stagger: 0.035, ease: 'expo.out', delay: 0.06 });
      gsap.fromTo($$('.qmenu__thumb', qmenu), { scale: 0.7 }, { scale: 1, duration: 0.6, stagger: 0.035, ease: 'expo.out', delay: 0.06 });
    } else {
      qToggle.style.width = `${W}px`;
      qBg.style.width = `${W}px`;
      qBg.style.height = `${H}px`;
    }
  }

  function closeMenu() {
    if (!menuOpen) return;
    menuOpen = false;
    qToggle.setAttribute('aria-expanded', 'false');
    const done = () => {
      qmenu.classList.remove('is-open');
      if (window.gsap) gsap.set([qBg, qToggle], { clearProps: 'width,height' });
      else { qToggle.style.width = ''; qBg.style.width = ''; qBg.style.height = ''; }
    };
    if (window.gsap) {
      gsap.killTweensOf([qBg, qToggle, qItems]);
      gsap.to(qItems, { autoAlpha: 0, y: -6, duration: 0.2, stagger: { each: 0.02, from: 'end' }, ease: 'power2.in' });
      gsap.to(qToggle, { width: closedSize.w, duration: 0.45, ease: 'expo.inOut', delay: 0.1 });
      gsap.to(qBg, { width: closedSize.w, height: closedSize.h, duration: 0.45, ease: 'expo.inOut', delay: 0.1, onComplete: done });
    } else {
      done();
    }
  }

  qToggle.addEventListener('click', () => (menuOpen ? closeMenu() : openMenu()));
  if (finePointer) {
    qmenu.addEventListener('mouseenter', openMenu);
    qmenu.addEventListener('mouseleave', () => { closeTimer = setTimeout(closeMenu, 160); });
  }
  document.addEventListener('click', (e) => { if (menuOpen && !qmenu.contains(e.target)) closeMenu(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menuOpen) { closeMenu(); qToggle.focus(); }
  });
  qItems.forEach((item) => item.addEventListener('click', () => closeMenu()));

  /* ---------- Liens internes : défilement doux ---------- */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.classList.contains('skip-link')) return;
    const id = a.getAttribute('href');
    const target = id.length > 1 ? $(id) : null;
    if (!target) return;
    e.preventDefault();
    const spacer = target.parentElement.classList.contains('pin-spacer') ? target.parentElement : target;
    if (lenis) lenis.scrollTo(spacer, { duration: 1.6 });
    else spacer.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  });

  /* ---------- Réseaux : éventail de cartes (façon landonorris.com) ---------- */
  // Place de chaque carte, du centre vers les bords : décalage x et y (en largeurs de carte) et rotation
  const FAN = [[0, 0, 0], [0.7, 0.09, 8], [1.28, 0.3, 16], [1.74, 0.6, 24]];
  const fan = $('.socials__fan');
  const fanPicks = [6, 2, 8, 0, 4, 9, 1].filter((i) => i < allProjets.length);
  const mid = (fanPicks.length - 1) / 2;
  fan.innerHTML = fanPicks.map((idx, i) => {
    const k = i - mid;
    const [x, y, r] = FAN[Math.min(FAN.length - 1, Math.round(Math.abs(k)))];
    const sign = Math.sign(k);
    const p = allProjets[idx];
    return `<button class="socials__card" type="button" data-index="${idx}" style="--x:${sign * x};--y:${y};--r:${sign * r};z-index:${10 - Math.round(Math.abs(k))}" aria-label="Voir ${esc(p.titre)}"><span class="socials__card-in"><img src="${esc(p.image)}" alt="" loading="lazy" width="640" height="960" draggable="false"></span></button>`;
  }).join('');
  const fanCards = $$('.socials__card', fan);
  fan.addEventListener('click', (e) => {
    const card = e.target.closest('.socials__card');
    if (card) openViewer(allProjets[Number(card.dataset.index)]);
  });
  // Survol : la carte grossit et les voisines s'écartent
  function spreadFan(hovered) {
    fanCards.forEach((card, i) => {
      const d = hovered < 0 ? 0 : i - hovered;
      const push = d === 0 ? 0 : Math.sign(d) * Math.max(0, 0.26 - (Math.abs(d) - 1) * 0.07);
      card.style.setProperty('--push', `calc(var(--cw) * ${push.toFixed(3)})`);
      card.style.setProperty('--zoom', d === 0 && hovered >= 0 ? '1.08' : '1');
    });
  }
  if (finePointer) {
    fanCards.forEach((card, i) => card.addEventListener('mouseenter', () => spreadFan(i)));
    fan.addEventListener('mouseleave', () => spreadFan(-1));
  }
  // La petite icône change toute seule (manette, ballon, casque, crayon)
  const socialIcons = $$('.socials__icon');
  let iconIndex = 0;
  if (!reduceMotion && socialIcons.length > 1) {
    setInterval(() => {
      socialIcons[iconIndex].classList.remove('is-active');
      iconIndex = (iconIndex + 1) % socialIcons.length;
      socialIcons[iconIndex].classList.add('is-active');
    }, 1500);
  }

  /* ---------- Liste de l'accueil qui défile toute seule ---------- */
  const heroList = $('.hero__list');
  if (!reduceMotion && heroList) {
    setInterval(() => {
      const first = heroList.firstElementChild;
      const h = first.offsetHeight;
      if (window.gsap) {
        gsap.to(heroList.children, { y: -h, duration: 0.8, ease: 'expo.inOut', onComplete: () => { heroList.appendChild(first); gsap.set(heroList.children, { y: 0 }); } });
      } else {
        heroList.appendChild(first);
      }
    }, 1800);
  }

  /* ---------- Nom de l'accueil : le cadre SVG épouse le texte ---------- */
  const heroSvg = $('.hero__svg');
  function fitHeroName() {
    try {
      const bb = heroSvg.getBBox();
      if (bb.width) heroSvg.setAttribute('viewBox', `${(bb.x - 4).toFixed(1)} ${(bb.y - 4).toFixed(1)} ${(bb.width + 8).toFixed(1)} ${(bb.height + 8).toFixed(1)}`);
    } catch (err) { /* SVG pas encore affiché */ }
  }

  fitHeroName();
  if (document.fonts) document.fonts.ready.then(() => { fitHeroName(); });

  /* ---------- Galerie à explorer (façon duda.works) ---------- */
  const explore = $('.explore');
  const canvas = $('.explore__canvas');
  const plane = $('.explore__plane');
  const gallery = { cards: [], cols: 0, rows: 0, cellW: 0, cellH: 0, x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, visible: false };

  function buildGallery() {
    const W = canvas.clientWidth || window.innerWidth;
    const H = canvas.clientHeight || window.innerHeight;
    const cw = Math.max(118, Math.min(210, W * 0.13));
    gallery.cellW = cw * 1.55;
    gallery.cellH = cw * 1.5 * 1.28;
    gallery.cols = Math.ceil(W / gallery.cellW) + 2;
    gallery.rows = Math.ceil(H / gallery.cellH) + 2;
    plane.style.setProperty('--cw', `${cw}px`);
    const n = allProjets.length;
    let html = '';
    gallery.cards = [];
    for (let r = 0; r < gallery.rows; r++) {
      for (let c = 0; c < gallery.cols; c++) {
        const idx = (c * 3 + r * 7) % n;
        const p = allProjets[idx];
        html += `<button class="explore__card" type="button" tabindex="-1" data-index="${idx}" aria-label="${esc(p.titre)}"><img src="${esc(p.image)}" alt="" loading="lazy" width="640" height="960" draggable="false"></button>`;
        gallery.cards.push({ c, r, rot: ((c * 37 + r * 53) % 11) - 5 });
      }
    }
    plane.innerHTML = html;
    $$('.explore__card', plane).forEach((el, i) => { gallery.cards[i].el = el; });
    renderGallery(true);
  }

  function renderGallery(force) {
    if (!gallery.visible && !force) return;
    gallery.x += (gallery.tx - gallery.x) * 0.09;
    gallery.y += (gallery.ty - gallery.y) * 0.09;
    const vx = gallery.tx - gallery.x;
    const vy = gallery.ty - gallery.y;
    const totalW = gallery.cols * gallery.cellW;
    const totalH = gallery.rows * gallery.cellH;
    for (const card of gallery.cards) {
      let x = card.c * gallery.cellW + gallery.x;
      let y = card.r * gallery.cellH + gallery.y + (card.c % 2 ? gallery.cellH * 0.45 : 0);
      x = (((x % totalW) + totalW) % totalW) - gallery.cellW;
      y = (((y % totalH) + totalH) % totalH) - gallery.cellH;
      card.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${card.rot}deg)`;
    }
    const tiltX = Math.max(-12, Math.min(12, vy * 0.05));
    const tiltY = Math.max(-12, Math.min(12, -vx * 0.05));
    plane.style.transform = `rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`;
  }

  (function loop() {
    if (gallery.visible && !drag.active && !reduceMotion) gallery.tx -= 0.35; // lente dérive quand on ne touche à rien
    renderGallery(false);
    requestAnimationFrame(loop);
  })();

  const drag = { active: false, moved: 0, lastX: 0, lastY: 0, vx: 0, vy: 0, id: null };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    drag.active = true; drag.moved = 0; drag.id = e.pointerId;
    drag.lastX = e.clientX; drag.lastY = e.clientY; drag.vx = 0; drag.vy = 0;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('is-dragging');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag.active || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.lastX;
    const dy = e.pointerType === 'touch' ? 0 : e.clientY - drag.lastY;
    drag.lastX = e.clientX; drag.lastY = e.clientY;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    drag.vx = dx; drag.vy = dy;
    gallery.tx += dx * 1.15;
    gallery.ty += dy * 1.15;
    if (drag.moved > 6) explore.classList.add('has-dragged');
  });
  function endDrag(e) {
    if (!drag.active) return;
    drag.active = false;
    canvas.classList.remove('is-dragging');
    gallery.tx += drag.vx * 14;
    gallery.ty += drag.vy * 14;
    if (drag.moved < 6 && e.type === 'pointerup') {
      const hit = document.elementFromPoint(e.clientX, e.clientY);
      const card = hit && hit.closest('.explore__card');
      if (card) openViewer(allProjets[Number(card.dataset.index)]);
    }
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('keydown', (e) => {
    const step = 160;
    if (e.key === 'ArrowLeft') gallery.tx += step;
    else if (e.key === 'ArrowRight') gallery.tx -= step;
    else if (e.key === 'ArrowUp') gallery.ty += step;
    else if (e.key === 'ArrowDown') gallery.ty -= step;
    else return;
    e.preventDefault();
    explore.classList.add('has-dragged');
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => { gallery.visible = entries[0].isIntersecting; }).observe(explore);
  } else {
    gallery.visible = true;
  }
  buildGallery();

  /* ---------- Redimensionnement ---------- */
  let lastWidth = window.innerWidth;
  window.addEventListener('resize', () => {
    if (window.innerWidth === lastWidth) return; // ignore la barre d'adresse mobile
    lastWidth = window.innerWidth;
    buildGallery();
    if (motion) ScrollTrigger.refresh();
  });

  /* Pas d'animations : tout s'affiche directement */
  if (!motion) {
    root.classList.add('no-motion');
    root.classList.remove('is-loading');
    $$('.level').forEach((l) => l.classList.add('is-unlocked'));
    return;
  }


  /* =======================================================
     2. ANIMATIONS
     ======================================================= */

  gsap.registerPlugin(ScrollTrigger, SplitText);
  ScrollTrigger.config({ ignoreMobileResize: true });

  if (window.Lenis) {
    lenis = new Lenis({ lerp: 0.09 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }
  viewer.setAttribute('data-lenis-prevent', '');

  // Le nom est caché dès le départ : chaque contour est prêt à être tracé, les lettres sont vides
  $$('.hl__line, .tl__line, .hero__rule', heroSvg).forEach((path) => {
    const len = Math.ceil(path.getTotalLength()) + 1;
    gsap.set(path, { strokeDasharray: len, strokeDashoffset: len, strokeOpacity: 1 });
  });
  gsap.set($$('.hl__fill, .tl__fill', heroSvg), { fillOpacity: 0 });
  // L'intro commence en négatif : fond noir, nom écrit en blanc (le flash remet les couleurs normales)
  gsap.set('.hero', { backgroundColor: '#1d1c1a' });
  gsap.set(heroSvg, { '--hero-ink': '#f4f2ec' });

  Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), wait(2500)]).then(() => {
    fitHeroName();
    buildWorld();
    buildScrollAnimations();
    setupHeader();
    if (finePointer) setupCursor();
    playLoader();
  });

  /* ---------- Écran de chargement : pile de photos + compteur ---------- */
  function playLoader() {
    const photos = $$('.loader__stack img');
    const num = $('.loader__num');
    const counter = { v: 0 };
    const hero = heroIntro();
    photos.forEach((img) => gsap.set(img, { rotation: gsap.utils.random(-9, 9), scale: 0.9, y: 20 }));

    const tl = gsap.timeline({ onComplete: finishLoader });
    tl.from('.loader__note', { autoAlpha: 0, y: 10, duration: 0.6, stagger: 0.15 }, 0.1)
      .to(photos, { opacity: 1, scale: 1, y: 0, duration: 0.35, stagger: 0.12, ease: 'back.out(1.6)' }, 0)
      .to(counter, { v: 100, duration: 0.12 * photos.length + 0.25, ease: 'none', onUpdate: () => { num.textContent = Math.round(counter.v); } }, 0)
      .to(['.loader__note', '.loader__count', '.loader__skip'], { autoAlpha: 0, duration: 0.3 }, '+=0.25')
      .to(photos, { yPercent: -40, opacity: 0, rotation: '+=8', duration: 0.6, stagger: { each: 0.025, from: 'end' }, ease: 'power3.in' }, '<')
      .to('.loader', { clipPath: 'inset(0% 0% 100% 0%)', duration: 1, ease: 'expo.inOut' }, '-=0.25')
      .add(hero.play(), '-=0.45');

    $('.loader__skip').addEventListener('click', () => tl.progress(1));
  }

  function finishLoader() {
    root.classList.remove('is-loading');
    if (lenis) lenis.start();
    ScrollTrigger.refresh();
  }

  // Accueil, comme ownitt.fr : le contour de chaque lettre se dessine l'une après l'autre,
  // les lettres se remplissent (gris puis plein), puis « Étudiant en communication »
  // s'écrit de la même façon et un trait se tire en dessous
  function heroIntro() {
    const letters = $$('.hl', heroSvg);
    const step = 0.17;
    const tl = gsap.timeline({ paused: true });
    letters.forEach((g, i) => {
      tl.to($$('.hl__line', g), { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut' }, i * step);
    });
    const fillAt = letters.length * step + 1.05;
    const fills = $$('.hl__fill', heroSvg);
    tl.to(fills, { fillOpacity: 0.3, duration: 0.5, stagger: 0.04, ease: 'power1.out' }, fillAt)
      .to(fills, { fillOpacity: 1, duration: 0.5, stagger: 0.07, ease: 'power2.out' }, fillAt + 0.6)
      .to($$('.hl__line', heroSvg), { strokeOpacity: 0, duration: 0.5 }, fillAt + 1.2);
    const tagAt = fillAt + 0.9;
    tl.to($$('.tl__line', heroSvg), { strokeDashoffset: 0, duration: 1, stagger: 0.03, ease: 'power2.inOut' }, tagAt)
      .to($$('.tl__fill', heroSvg), { fillOpacity: 1, duration: 0.45, stagger: 0.03, ease: 'power1.out' }, tagAt + 0.8)
      .to($$('.tl__line', heroSvg), { strokeOpacity: 0, duration: 0.4 }, tagAt + 1.6)
      .to('.hero__rule', { strokeDashoffset: 0, duration: 1.1, ease: 'expo.inOut' }, tagAt + 1.1);
    // Flash : l'écran blanchit d'un coup, et en dessous le fond devient crème et le nom noir
    const flashAt = tagAt + 2.3;
    tl.to('.hero__flash', { opacity: 1, duration: 0.12, ease: 'power2.in' }, flashAt)
      .set('.hero', { backgroundColor: '#f4f2ec' }, flashAt + 0.12)
      .set(heroSvg, { '--hero-ink': '#252422' }, flashAt + 0.12)
      .to('.hero__flash', { opacity: 0, duration: 0.7, ease: 'power2.out' }, flashAt + 0.16);
    const restAt = flashAt + 0.3;
    tl.from('.hero__badge', { scale: 0, rotation: -120, duration: 1.2, ease: 'expo.out', transformOrigin: '50% 50%' }, restAt)
      .from('.hero__texts > *', { y: 24, autoAlpha: 0, duration: 0.9, stagger: 0.08, ease: 'power3.out' }, restAt + 0.2)
      .from('.hero__note', { autoAlpha: 0, y: -10, rotation: 14, duration: 0.8, ease: 'back.out(2)' }, restAt + 0.6)
      .from('.hero__sound-note', { autoAlpha: 0, y: 10, duration: 0.8, ease: 'back.out(2)' }, restAt + 1);
    tl.timeScale(1.15); // un poil plus rapide
    return tl;
  }

  /* ---------- Sphère d'affiches (CSS 3D) ---------- */
  const world = { idle: 0, scroll: 0, mx: 0, my: 0, tmx: 0, tmy: 0, active: false, dragX: 0, dragY: 0, vx: 0, vy: 0, dragging: false };
  function buildWorld() {
    const sphere = $('.world__sphere');
    const count = window.innerWidth < 600 ? 26 : 34;
    const golden = Math.PI * (3 - Math.sqrt(5));
    let html = '';
    for (let i = 0; i < count; i++) {
      const y = 1 - (i / (count - 1)) * 2;           // de 1 à -1
      const lat = Math.asin(y) * 180 / Math.PI;
      const lon = ((i * golden) * 180 / Math.PI) % 360;
      const p = allProjets[i % allProjets.length];
      html += `<figure class="world__tile" style="--lat:${lat.toFixed(2)}deg;--lon:${lon.toFixed(2)}deg"><img src="${esc(p.image)}" alt="" loading="lazy" width="640" height="960"></figure>`;
    }
    sphere.innerHTML = html;
    window.addEventListener('pointermove', (e) => {
      world.tmx = (e.clientX / window.innerWidth - 0.5) * 2;
      world.tmy = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
    // Glisser pour faire tourner (en plus de la rotation automatique, du scroll et de la souris)
    const scene = $('.world__scene');
    let lastX = 0;
    let lastY = 0;
    scene.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      world.dragging = true;
      lastX = e.clientX; lastY = e.clientY;
      world.vx = 0; world.vy = 0;
      scene.setPointerCapture(e.pointerId);
      scene.classList.add('is-dragging');
    });
    scene.addEventListener('pointermove', (e) => {
      if (!world.dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.pointerType === 'touch' ? 0 : e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY;
      world.vy = dx * 0.45;
      world.vx = -dy * 0.3;
      world.dragY += world.vy;
      world.dragX = Math.max(-40, Math.min(40, world.dragX + world.vx));
    });
    const release = () => { world.dragging = false; scene.classList.remove('is-dragging'); };
    scene.addEventListener('pointerup', release);
    scene.addEventListener('pointercancel', release);

    gsap.ticker.add((time, deltaTime) => {
      if (!world.active) return;
      world.idle += deltaTime * 0.006;
      world.mx += (world.tmx - world.mx) * 0.05;
      world.my += (world.tmy - world.my) * 0.05;
      if (!world.dragging) {
        // élan après le lâcher, qui ralentit doucement
        world.dragY += world.vy;
        world.dragX = Math.max(-40, Math.min(40, world.dragX + world.vx));
        world.vy *= 0.95;
        world.vx *= 0.9;
        world.dragX *= 0.985; // l'inclinaison revient peu à peu
      }
      const rx = -10 - world.my * 14 + world.dragX;
      const ry = world.idle + world.scroll + world.mx * 25 + world.dragY;
      sphere.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    });
  }

  /* ---------- Animations au scroll ---------- */
  function buildScrollAnimations() {
    const vh = () => window.innerHeight;

    // 1. Accueil : le macaron grossit et remplit l'écran de vert, puis la sphère d'affiches apparaît
    const badgeWrap = $('.hero__badge-wrap');
    const worldTitle = SplitText.create('.world__title', { type: 'words' }).words;
    gsap.timeline({
      scrollTrigger: {
        trigger: '.hero', start: 'top top', end: '+=320%', pin: true, scrub: 1, invalidateOnRefresh: true,
        onUpdate: (self) => { world.active = self.progress > 0.3 && self.progress < 0.995; },
        onLeave: () => { world.active = false; },
      },
    })
      .to(['.hero__name', '.hero__note', '.hero__sound-note', '.hero__texts'], { y: -70, autoAlpha: 0, duration: 0.25, stagger: 0.03, ease: 'power2.in' }, 0)
      .to(badgeWrap, { y: () => vh() / 2 - (badgeWrap.offsetTop + badgeWrap.offsetHeight / 2), duration: 0.3, ease: 'power2.inOut' }, 0.05)
      .to(badgeWrap, { scale: 70, rotation: 160, duration: 0.65, ease: 'power3.in' }, 0.32)
      .to('.hero', { backgroundColor: '#546a55', duration: 0.2, ease: 'none' }, 0.78)
      .set(badgeWrap, { autoAlpha: 0 }, 1)
      .set('.world', { autoAlpha: 1 }, 0.98)
      .fromTo('.world__scene', { scale: 0.15, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: 'power3.out' }, 1)
      .fromTo(world, { scroll: 0 }, { scroll: 300, duration: 2.1, ease: 'none' }, 1)
      .fromTo(worldTitle, { opacity: 0, yPercent: 60 }, { opacity: 1, yPercent: 0, duration: 0.35, stagger: 0.05, ease: 'power2.out' }, 1.25)
      .fromTo('.world__note', { opacity: 0, rotation: 16 }, { opacity: 1, rotation: 7, duration: 0.3, ease: 'back.out(2)' }, 1.5)
      .to('.world__scene', { scale: 1.7, opacity: 0, duration: 0.45, ease: 'power2.in' }, 2.65)
      .to(['.world__title', '.world__note'], { y: -50, opacity: 0, duration: 0.35, ease: 'power2.in' }, 2.7);

    // 2. Parcours : défilement horizontal, les niveaux se débloquent un à un
    const track = $('.journey__track');
    const progress = $('.journey__progress');
    const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);
    const hTween = gsap.to(track, {
      x: () => -distance(), ease: 'none',
      scrollTrigger: {
        trigger: '.journey', start: 'top top', end: () => `+=${distance()}`, pin: true, scrub: 1, invalidateOnRefresh: true,
        onUpdate: (self) => { progress.style.transform = `scaleX(${self.progress.toFixed(4)})`; },
      },
    });
    $$('.level').forEach((level, i, all) => {
      const state = $('.level__state', level);
      const on = state.textContent;
      const off = i === all.length - 1 ? 'À débloquer' : `Niveau ${i + 1}`;
      state.textContent = off;
      ScrollTrigger.create({
        trigger: level, containerAnimation: hTween, start: 'left 72%',
        onEnter: () => { level.classList.add('is-unlocked'); state.textContent = on; },
        onLeaveBack: () => { level.classList.remove('is-unlocked'); state.textContent = off; },
      });
    });
    revealLines('.journey__title', '.journey');
    gsap.from(['.journey__intro .label', '.journey__sign', '.journey__hint'], { y: 20, autoAlpha: 0, duration: 0.9, stagger: 0.1, ease: 'power3.out', scrollTrigger: { trigger: '.journey', start: 'top 60%' } });

    // 3. Sélection : le cadre grandit, le fond passe du crème au gris pierre, puis les affiches prennent tout l'écran
    gsap.timeline({
      scrollTrigger: {
        trigger: '.reel', start: 'top top', end: '+=230%', pin: true, scrub: 1,
        onUpdate: (self) => setHeaderTheme(self.progress < 0.62 ? 'dark' : 'light'),
      },
    })
      .to('.reel', { backgroundColor: '#dad6cd', duration: 0.24, ease: 'none' }, 0)
      .fromTo('.reel__box', { scale: 0.3 }, { scale: 0.72, duration: 0.45, ease: 'power1.inOut' }, 0)
      .fromTo('.reel__title', { yPercent: 0 }, { yPercent: -70, duration: 0.45, ease: 'power1.inOut' }, 0)
      .to('.reel__kicker', { autoAlpha: 0, y: -30, duration: 0.15 }, 0.3)
      .to('.reel__box', { scale: 1, borderRadius: 0, boxShadow: '0 0 0 rgba(0,0,0,0)', duration: 0.3, ease: 'power2.inOut' }, 0.55)
      .to({}, { duration: 0.2 });

    // 4. Réseaux (façon landonorris.com) : le titre monte, puis l'éventail de cartes s'ouvre en remontant
    gsap.from('.socials__icons', { scale: 0, rotation: -90, duration: 1, ease: 'back.out(1.8)', scrollTrigger: { trigger: '.socials', start: 'top 70%' } });
    const socialSplit = SplitText.create(['.socials__bold', '.socials__serif'], { type: 'lines', mask: 'lines' });
    // le masque est retiré à la fin pour ne pas couper les accents (RÉSEAUX)
    gsap.from(socialSplit.lines, { yPercent: 105, duration: 1.1, stagger: 0.1, ease: 'expo.out', onComplete: () => socialSplit.revert(), scrollTrigger: { trigger: '.socials__title', start: 'top 82%' } });
    gsap.fromTo(fan, { '--open': 0, y: () => vh() * 0.3 }, {
      '--open': 1, y: 0, ease: 'power2.out',
      scrollTrigger: { trigger: fan, start: 'top bottom', end: 'center 58%', scrub: 1, invalidateOnRefresh: true },
    });
    gsap.from(['.socials__follow', '.socials__links a'], { autoAlpha: 0, y: 16, duration: 0.8, stagger: 0.06, ease: 'power3.out', scrollTrigger: { trigger: '.socials__follow', start: 'top 94%' } });

    // 7. La promesse
    const promiseWords = SplitText.create('.promise__title', { type: 'words' }).words;
    gsap.from(promiseWords, { yPercent: 50, autoAlpha: 0, duration: 1, stagger: 0.05, ease: 'expo.out', scrollTrigger: { trigger: '.promise', start: 'top 60%' } });
    gsap.from(['.promise .label', '.promise__next'], { autoAlpha: 0, y: 14, duration: 0.8, stagger: 0.2, scrollTrigger: { trigger: '.promise', start: 'top 60%' } });

    // 8. Projets : la section reste épinglée, chaque « cran » de scroll passe au projet suivant ;
    // les colonnes de cartes tournent comme deux tambours et le halo rouille se déplace
    const n = allProjets.length;
    const drum = { o: 0 };
    const glow = $('.showcase__glow');
    const cols = $$('.showcase__col');
    function renderDrum() {
      const idx = Math.max(0, Math.min(n - 1, Math.round(drum.o)));
      if (idx !== current) showProject(idx, idx > current ? 1 : -1);
      cols.forEach((col) => {
        const H = col.clientHeight;
        const R = H * 0.5;
        $$('.showcase__card', col).forEach((card) => {
          const step = card.offsetHeight * 1.32;
          let d = Number(card.dataset.index) - drum.o;
          d = ((d + n / 2) % n + n) % n - n / 2;          // boucle : les cartes reviennent de l'autre côté
          const phi = (d * step) / R;
          const a = Math.abs(phi);
          if (a > 1.45) { card.style.visibility = 'hidden'; return; }
          card.style.visibility = 'visible';
          card.style.transform = `translate3d(0, ${(R * Math.sin(phi)).toFixed(1)}px, ${(R * (Math.cos(phi) - 1)).toFixed(1)}px) rotateX(${(-phi).toFixed(4)}rad)`;
          // comme sur l'original : nettes au centre, de plus en plus floues et sombres vers le haut et le bas
          const far = Math.max(0, a - 0.32);
          card.style.filter = `blur(${(far * 9).toFixed(2)}px) brightness(${(1 - Math.min(0.55, far * 0.6)).toFixed(3)})`;
          card.style.opacity = Math.max(0, Math.min(1, 1.6 - a * 0.95)).toFixed(3);
        });
      });
      const t = drum.o / Math.max(1, n - 1);
      glow.style.transform = `translate(${(46 - 70 * t).toFixed(2)}vw, ${(-18 + 26 * Math.sin(t * Math.PI)).toFixed(2)}vw)`;
    }
    // la position du tambour suit directement le scroll (avec un peu de douceur)
    const showcaseST = ScrollTrigger.create({
      trigger: '.showcase', start: 'top top', end: () => `+=${(n - 1) * vh() * 0.8}`, pin: true, invalidateOnRefresh: true,
    });
    gsap.ticker.add(() => {
      const target = showcaseST.progress * (n - 1);
      if (Math.abs(target - drum.o) < 0.0005) return;
      drum.o += (target - drum.o) * 0.12;
      if (Math.abs(target - drum.o) < 0.001) drum.o = target;
      renderDrum();
    });
    renderDrum();
    window.addEventListener('resize', renderDrum);
    goToProject = (i) => {
      const y = showcaseST.start + (i / Math.max(1, n - 1)) * (showcaseST.end - showcaseST.start);
      if (lenis) lenis.scrollTo(y, { duration: 1.2 }); else window.scrollTo({ top: y, behavior: 'smooth' });
    };
    gsap.from(['.showcase__head', '.showcase__bar', '.showcase__frame', '.showcase__title', '.showcase__meta'], { autoAlpha: 0, y: 30, duration: 1, stagger: 0.08, ease: 'expo.out', scrollTrigger: { trigger: '.showcase', start: 'top 60%' } });

    // 9. Galerie à explorer : le titre apparaît, les affiches arrivent de loin
    const exploreTitle = SplitText.create('.explore__title', { type: 'words' }).words;
    gsap.from(exploreTitle, { yPercent: 50, autoAlpha: 0, duration: 1, stagger: 0.05, ease: 'expo.out', scrollTrigger: { trigger: '.explore', start: 'top 60%' } });
    gsap.from('.explore__plane', { scale: 0.8, opacity: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '.explore', start: 'top 70%' } });
    gsap.from(['.explore__hint', '.explore__note'], { autoAlpha: 0, y: 14, duration: 0.8, stagger: 0.2, delay: 0.5, scrollTrigger: { trigger: '.explore', start: 'top 50%' } });

    // 10. Outils : tourbillon en entonnoir qui tourne et se resserre au scroll,
    // puis les logos se rangent en grille et leur nom apparaît
    const tn = outils.length;
    const golden = Math.PI * (3 - Math.sqrt(5));
    const toolData = toolEls.map((el, k) => ({ el, k, t: ((k * 0.618034) % 1), a0: k * golden }));
    const ease = (x) => x * x * (3 - 2 * x);
    function renderTools(p) {
      const W = window.innerWidth, H = window.innerHeight;
      const mob = W < 700;
      const size = mob ? 64 : 104;
      const cols = mob ? 4 : 8;
      const gapX = mob ? (W - 32) / cols : Math.min(160, (W * 0.84) / cols);
      const gapY = mob ? 128 : 0;
      const settle = ease(Math.min(1, Math.max(0, (p - 0.62) / 0.3)));
      const swirl = Math.min(p / 0.85, 1);
      for (const d of toolData) {
        // tourbillon : rayon qui diminue, rotation qui accélère, profondeur qui avance vers nous
        const depth = d.t;                                   // 0 = devant, 1 = au fond de l'entonnoir
        const radius = (mob ? 0.9 : 0.62) * Math.max(W, H) * (1 - swirl * 0.82) * (0.3 + 0.7 * (1 - depth));
        const ang = d.a0 + swirl * Math.PI * (3.2 - depth * 1.6) + depth * 1.2;
        let x = Math.cos(ang) * radius;
        let y = Math.sin(ang) * radius * 0.62;
        let z = -2200 * depth * (1 - swirl * 0.7) + swirl * 300;
        let rot = (ang * 180) / Math.PI * 0.35;
        let scale = 1;
        let op = Math.min(1, 0.15 + (1 - depth) * 0.9 + swirl * 0.5);
        if (d.k < tn) {
          // l'original va se ranger dans la grille
          const c = d.k % cols, r = Math.floor(d.k / cols), rows = Math.ceil(tn / cols);
          const gx = (c - (cols - 1) / 2) * gapX;
          const gy = (r - (rows - 1) / 2) * gapY + (mob ? 20 : 10);
          x += (gx - x) * settle; y += (gy - y) * settle; z += (0 - z) * settle; rot += (0 - rot) * settle;
          op += (1 - op) * settle;
        } else {
          // les copies plongent au centre et disparaissent
          x *= 1 - settle; y *= 1 - settle; z -= settle * 900; scale = 1 - settle * 0.6;
          op *= 1 - settle;
        }
        d.el.style.width = `${size}px`; d.el.style.margin = `${-size / 2}px 0 0 ${-size / 2}px`;
        d.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
        d.el.style.opacity = op.toFixed(3);
        d.el.style.visibility = op < 0.02 ? 'hidden' : 'visible';
      }
      $('.tools').style.setProperty('--names', settle > 0.92 ? 1 : 0);
    }
    const toolsST = ScrollTrigger.create({
      trigger: '.tools', start: 'top top', end: '+=230%', pin: true, invalidateOnRefresh: true,
    });
    const toolsState = { p: 0 };
    gsap.ticker.add(() => {
      const target = toolsST.progress;
      if (Math.abs(target - toolsState.p) < 0.0004) return;
      toolsState.p += (target - toolsState.p) * 0.1;
      renderTools(toolsState.p);
    });
    renderTools(0);
    window.addEventListener('resize', () => renderTools(toolsState.p));
    const toolsTitle = SplitText.create('.tools__title', { type: 'words' }).words;
    gsap.fromTo(toolsTitle, { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, stagger: 0.06, ease: 'none', scrollTrigger: { trigger: '.tools', start: 'top top', end: '+=120%', scrub: 1 } });

    // 12. Pied de page (façon landonorris.com) : le titre monte, la signature s'écrit, la photo remonte,
    // les liens apparaissent un par un
    const footWords = SplitText.create('.lfoot__title', { type: 'words', mask: 'words' }).words;
    gsap.timeline({ scrollTrigger: { trigger: '.lfoot__panel', start: 'top 72%' } })
      .from(footWords, { yPercent: 110, duration: 1.1, stagger: 0.07, ease: 'expo.out' })
      .fromTo('.lfoot__sign', { clipPath: 'inset(-30% 100% -30% -10%)' }, { clipPath: 'inset(-30% -10% -30% -10%)', duration: 1.1, ease: 'power2.inOut' }, 0.4);
    gsap.fromTo('.lfoot__portrait', { yPercent: 16 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: '.lfoot__panel', start: 'top bottom', end: 'bottom bottom', scrub: 1 } });
    $$('.lfoot__col').forEach((col) => {
      gsap.from($$('.lfoot__label, a', col), { y: 18, autoAlpha: 0, duration: 0.7, stagger: 0.06, ease: 'power3.out', scrollTrigger: { trigger: col, start: 'top 92%' } });
    });
    gsap.from('.lfoot__cta', { yPercent: 100, duration: 0.8, ease: 'expo.out', scrollTrigger: { trigger: '.lfoot__strip', start: 'top bottom' } });
  }

  // Fait monter les lignes d'un texte depuis un masque
  function revealLines(selector, trigger) {
    const lines = SplitText.create(selector, { type: 'lines', mask: 'lines' }).lines;
    gsap.from(lines, { yPercent: 105, duration: 1.1, stagger: 0.08, ease: 'expo.out', scrollTrigger: { trigger, start: 'top 72%' } });
  }

  /* ---------- En-tête : couleur du logo et section en cours dans le menu ---------- */
  function setHeaderTheme(theme) {
    header.classList.toggle('is-hidden', theme === 'hidden');
    header.classList.toggle('is-dark', theme === 'dark');
  }

  function setupHeader() {
    setHeaderTheme('hidden');
    $$('[data-header]').forEach((section) => {
      const trigger = section.parentElement.classList.contains('pin-spacer') ? section.parentElement : section;
      ScrollTrigger.create({
        trigger, start: 'top 40px', end: 'bottom 40px',
        onToggle: (self) => {
          if (!self.isActive) return;
          if (section.dataset.header !== 'auto') setHeaderTheme(section.dataset.header);
          setCurrent(Number(section.dataset.menu || 0));
        },
      });
    });
  }

  /* ---------- Curseur personnalisé ---------- */
  function setupCursor() {
    root.classList.add('has-cursor');
    const cursor = $('.cursor');
    gsap.set(cursor, { x: window.innerWidth / 2, y: window.innerHeight - 80 });
    const xTo = gsap.quickTo(cursor, 'x', { duration: 0.35, ease: 'power3' });
    const yTo = gsap.quickTo(cursor, 'y', { duration: 0.35, ease: 'power3' });
    window.addEventListener('pointermove', (e) => { xTo(e.clientX); yTo(e.clientY); }, { passive: true });
    document.addEventListener('pointerover', (e) => {
      const onCanvas = !!e.target.closest('.explore__canvas');
      cursor.classList.toggle('is-drag', onCanvas);
      cursor.classList.toggle('is-link', !onCanvas && !!e.target.closest('a, button, input'));
    });
  }
})();

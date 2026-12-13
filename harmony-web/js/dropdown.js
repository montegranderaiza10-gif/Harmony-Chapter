/* Fit-to-screen dropdown list.
   Replaces only the popup list of native <select>s so it never overflows the
   viewport (mobile, tablet, desktop). The real <select> stays in the page, so
   values, events (data-change, Vue v-model, forms) and design are unchanged. */
(function () {
  let pop = null, sel = null, idx = -1, typed = '', typedAt = 0;

  const eligible = (s) => s && s.tagName === 'SELECT' && !s.multiple && !(s.size > 1) && !s.disabled;
  const items = () => (pop ? Array.from(pop.querySelectorAll('[role=option]')) : []);

  function close(refocus) {
    if (!pop) return;
    pop.remove();
    const s = sel;
    pop = null; sel = null; idx = -1;
    window.removeEventListener('resize', onWin);
    window.removeEventListener('orientationchange', onWin);
    window.removeEventListener('scroll', onScroll, true);
    document.removeEventListener('pointerdown', onOutside, true);
    document.removeEventListener('keydown', onKey, true);
    if (s) s.setAttribute('aria-expanded', 'false');
    if (refocus && s) s.focus({ preventScroll: true });
  }
  const onWin = () => close(false);
  const onScroll = (e) => { if (pop && !pop.contains(e.target)) close(false); };
  const onOutside = (e) => { if (pop && !pop.contains(e.target) && e.target !== sel) close(false); };

  function setActive(i, scroll) {
    const list = items();
    if (!list.length) return;
    idx = Math.max(0, Math.min(list.length - 1, i));
    list.forEach((el, k) => el.classList.toggle('active', k === idx));
    if (scroll !== false) list[idx].scrollIntoView({ block: 'nearest' });
  }

  function pick(opt) {
    if (!sel || !opt || opt.disabled) return;
    const s = sel;
    const changed = s.value !== opt.value || s.selectedIndex !== opt.index;
    close(true);
    if (changed) {
      s.selectedIndex = opt.index;
      s.dispatchEvent(new Event('input', { bubbles: true }));
      s.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  function place() {
    const r = sel.getBoundingClientRect();
    const vv = window.visualViewport;
    const vw = vv ? vv.width : document.documentElement.clientWidth;
    const vh = vv ? vv.height : window.innerHeight;
    const gap = 8, m = 8;
    const width = Math.min(Math.max(r.width, 140), vw - m * 2);
    let left = Math.min(Math.max(r.left, m), vw - width - m);
    pop.style.width = width + 'px';
    pop.style.left = left + 'px';
    pop.style.maxHeight = '';
    const below = vh - r.bottom - gap - m;
    const above = r.top - gap - m;
    const natural = Math.min(pop.scrollHeight + 2, 320);
    let openUp = natural > below && above > below;
    const space = Math.max(120, openUp ? above : below);
    pop.style.maxHeight = Math.min(320, space) + 'px';
    const h = pop.offsetHeight;
    let top = openUp ? r.top - 4 - h : r.bottom + 4;
    top = Math.min(Math.max(top, m), Math.max(m, vh - h - m));
    pop.style.top = top + 'px';
  }

  function open(s) {
    if (!eligible(s)) return;
    if (pop && sel === s) { close(true); return; }
    close(false);
    sel = s;
    pop = document.createElement('div');
    pop.className = 'hc-dd';
    pop.setAttribute('role', 'listbox');
    if (s.id) pop.setAttribute('aria-labelledby', s.id);
    const frag = document.createDocumentFragment();
    const add = (o, parent) => {
      const li = document.createElement('div');
      li.className = 'hc-dd-opt' + (o.disabled ? ' disabled' : '') + (o.selected ? ' selected' : '');
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', o.selected ? 'true' : 'false');
      if (o.disabled) li.setAttribute('aria-disabled', 'true');
      li.textContent = o.textContent;
      li._opt = o;
      parent.appendChild(li);
    };
    Array.from(s.children).forEach((c) => {
      if (c.tagName === 'OPTGROUP') {
        const g = document.createElement('div');
        g.className = 'hc-dd-group';
        g.textContent = c.label;
        frag.appendChild(g);
        Array.from(c.children).forEach((o) => add(o, frag));
      } else if (c.tagName === 'OPTION') add(c, frag);
    });
    pop.appendChild(frag);
    document.body.appendChild(pop);
    s.setAttribute('aria-expanded', 'true');
    pop.addEventListener('pointerdown', (e) => e.preventDefault());
    pop.addEventListener('click', (e) => {
      const li = e.target.closest('.hc-dd-opt');
      if (li) pick(li._opt);
    });
    pop.addEventListener('pointermove', (e) => {
      const li = e.target.closest('.hc-dd-opt');
      if (li && !li.classList.contains('disabled')) setActive(items().indexOf(li), false);
    });
    place();
    const list = items();
    const cur = list.findIndex((el) => el._opt === s.options[s.selectedIndex]);
    setActive(cur >= 0 ? cur : 0);
    window.addEventListener('resize', onWin);
    window.addEventListener('orientationchange', onWin);
    window.addEventListener('scroll', onScroll, true);
    document.addEventListener('pointerdown', onOutside, true);
    document.addEventListener('keydown', onKey, true);
  }

  function onKey(e) {
    if (!pop) return;
    const list = items();
    const step = (from, dir) => {
      let i = from + dir;
      while (i >= 0 && i < list.length && list[i].classList.contains('disabled')) i += dir;
      return i >= 0 && i < list.length ? i : from;
    };
    switch (e.key) {
      case 'Escape': e.preventDefault(); e.stopPropagation(); close(true); break;
      case 'Tab': close(false); break;
      case 'ArrowDown': e.preventDefault(); setActive(step(idx, 1)); break;
      case 'ArrowUp': e.preventDefault(); setActive(step(idx, -1)); break;
      case 'Home': e.preventDefault(); setActive(step(-1, 1)); break;
      case 'End': e.preventDefault(); setActive(step(list.length, -1)); break;
      case 'Enter': case ' ':
        if (e.key === ' ' && typed) break;
        e.preventDefault(); if (list[idx]) pick(list[idx]._opt); break;
      default:
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const now = Date.now();
          typed = now - typedAt > 700 ? e.key.toLowerCase() : typed + e.key.toLowerCase();
          typedAt = now;
          const hit = list.findIndex((el, i) => i >= 0 && !el.classList.contains('disabled') && el.textContent.trim().toLowerCase().startsWith(typed));
          if (hit >= 0) setActive(hit);
        }
    }
  }

  // Open on click / tap (mousedown is cancelled so the native popup never shows)
  document.addEventListener('mousedown', (e) => {
    const s = e.target.closest && e.target.closest('select');
    if (!eligible(s) || e.button !== 0) return;
    e.preventDefault();
    s.focus({ preventScroll: true });
  }, true);
  document.addEventListener('click', (e) => {
    const s = e.target.closest && e.target.closest('select');
    if (!eligible(s)) return;
    e.preventDefault();
    open(s);
  }, true);
  // Keyboard on a focused (closed) select
  document.addEventListener('keydown', (e) => {
    if (pop) return;
    const s = e.target;
    if (!eligible(s)) return;
    if (e.key === 'Enter' || e.key === ' ' || (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp'))) {
      e.preventDefault();
      open(s);
    }
  }, true);
  // Close if the select disappears (re-render) while open
  new MutationObserver(() => { if (pop && sel && !document.body.contains(sel)) close(false); })
    .observe(document.body, { childList: true, subtree: true });
})();

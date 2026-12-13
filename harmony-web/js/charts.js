const Charts = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const COLORS = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)', 'var(--c7)', 'var(--c8)'];
  const live = new Set();
  window.addEventListener('resize', () => { live.forEach((fn) => { if (!fn.el.isConnected) live.delete(fn); else fn(); }); });

  const svg = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
    if (parent) parent.appendChild(n);
    return n;
  };
  const niceMax = (v) => {
    if (v <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v))), n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
  };
  const short = (n) => (n >= 1e6 ? +(n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? +(n / 1e3).toFixed(1) + 'k' : String(Math.round(n * 100) / 100));
  const trunc = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

  function tooltip(box) {
    const tip = document.createElement('div');
    tip.className = 'chart-tip';
    tip.setAttribute('role', 'status');
    box.appendChild(tip);
    return {
      show(html, x, y) {
        tip.innerHTML = html;
        tip.style.display = 'block';
        const w = tip.offsetWidth, h = tip.offsetHeight, bw = box.clientWidth;
        tip.style.left = Math.max(0, Math.min(bw - w, x - w / 2)) + 'px';
        tip.style.top = Math.max(0, y - h - 10) + 'px';
      },
      hide() { tip.style.display = 'none'; },
    };
  }
  function dataTable(caption, head, rows) {
    return `<details class="table-view"><summary>View as table</summary><div class="table-wrap"><table><caption class="sr-only">${esc(caption)}</caption>
      <thead><tr>${head.map((h, i) => `<th${i ? ' class="num"' : ''}>${esc(h)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td${i ? ' class="num"' : ''}>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
  }

  function bars(el, cfg) {
    const { labels, series, fmt = String, title = 'Bar chart' } = cfg;
    const hidden = new Set();
    el.innerHTML = '';
    if (!labels.length || !series.some((s) => s.values.some((v) => v > 0))) { el.innerHTML = '<p class="empty">No data to chart yet.</p>'; return; }
    const box = document.createElement('div');
    box.className = 'chart-box';
    el.appendChild(box);
    const legend = document.createElement('div');
    legend.className = 'legend';
    if (series.length > 1) {
      legend.setAttribute('role', 'group'); legend.setAttribute('aria-label', 'Series');
      series.forEach((s, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.setAttribute('aria-pressed', 'true');
        b.innerHTML = `<i style="background:${COLORS[i]}"></i>${esc(s.name)}`;
        b.onclick = () => {
          if (hidden.has(i)) hidden.delete(i); else if (hidden.size < series.length - 1) hidden.add(i);
          b.setAttribute('aria-pressed', String(!hidden.has(i)));
          draw();
        };
        legend.appendChild(b);
      });
      el.appendChild(legend);
    }
    el.insertAdjacentHTML('beforeend', dataTable(title, ['', ...series.map((s) => s.name)], labels.map((l, i) => [l, ...series.map((s) => fmt(s.values[i]))])));
    const tip = tooltip(box);

    function draw() {
      const W = Math.max(box.clientWidth || el.clientWidth || 600, 280), H = W < 480 ? 250 : 290;
      const m = { t: 12, r: 8, b: 46, l: 48 };
      const vis = series.map((s, i) => i).filter((i) => !hidden.has(i));
      const max = niceMax(Math.max(...vis.flatMap((i) => series[i].values), 0));
      const iw = W - m.l - m.r, ih = H - m.t - m.b;
      box.querySelector('svg')?.remove();
      const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': title });
      box.insertBefore(root, box.firstChild);
      for (let t = 0; t <= 4; t++) {
        const v = (max / 4) * t, y = m.t + ih - (ih * t) / 4;
        svg('line', { x1: m.l, x2: W - m.r, y1: y, y2: y, class: 'grid' }, root);
        svg('text', { x: m.l - 8, y: y + 4, 'text-anchor': 'end' }, root).textContent = short(v);
      }
      const band = iw / labels.length, pad = Math.min(14, band * 0.18);
      const bw = Math.max(4, Math.min(38, (band - pad * 2) / vis.length - 2));
      const maxLabel = Math.max(4, Math.floor(band / 6.2));
      labels.forEach((lab, li) => {
        const cx = m.l + band * li + band / 2, gw = vis.length * bw + (vis.length - 1) * 2;
        const showTip = () => {
          const top = Math.min(...vis.map((i) => m.t + ih - Math.max(0, ((series[i].values[li] || 0) / max) * ih)));
          tip.show(`<b>${esc(lab)}</b>${vis.map((i) => `<div><span><i style="background:${COLORS[i]}"></i>${esc(series[i].name)}</span><strong>${esc(fmt(series[i].values[li] || 0))}</strong></div>`).join('')}${series[0].extra ? `<div><span>${esc(series[0].extra[li] || '')}</span></div>` : ''}`, cx, top);
        };
        const hit = svg('rect', { x: cx - band / 2, y: m.t, width: band, height: ih, fill: 'transparent' }, root);
        hit.addEventListener('mouseenter', showTip); hit.addEventListener('mouseleave', tip.hide);
        hit.addEventListener('touchstart', showTip, { passive: true });
        const lt = svg('text', { x: cx, y: H - m.b + 18, 'text-anchor': 'middle' }, root);
        lt.textContent = trunc(lab, maxLabel);
        svg('title', {}, lt).textContent = lab;
        vis.forEach((si, k) => {
          const val = series[si].values[li] || 0, h = Math.max(val > 0 ? 2 : 0, (val / max) * ih);
          const x = cx - gw / 2 + k * (bw + 2), y = m.t + ih - h;
          const r = svg('rect', { x, y, width: bw, height: h, rx: Math.min(4, bw / 2), fill: COLORS[si], class: 'bar', tabindex: 0,
            'aria-label': `${lab}, ${series[si].name}: ${fmt(val)}` }, root);
          r.addEventListener('mouseenter', showTip); r.addEventListener('focus', showTip);
          r.addEventListener('mouseleave', tip.hide); r.addEventListener('blur', tip.hide);
        });
      });
    }
    draw();
    const redraw = () => draw(); redraw.el = el; live.add(redraw);
  }

  function donut(el, cfg) {
    const { fmt = String, title = 'Donut chart', unit = '' } = cfg;
    let items = cfg.items.filter((i) => i.value > 0);
    el.innerHTML = '';
    const total = items.reduce((s, i) => s + i.value, 0);
    if (!total) { el.innerHTML = '<p class="empty">No data to chart yet.</p>'; return; }
    if (items.length > 8) { const rest = items.slice(7).reduce((s, i) => s + i.value, 0); items = [...items.slice(0, 7), { label: 'Other', value: rest }]; }
    const wrap = document.createElement('div');
    wrap.className = 'donut-wrap';
    const box = document.createElement('div');
    box.className = 'chart-box'; box.style.minHeight = '0';
    const legend = document.createElement('div');
    legend.className = 'legend col';
    wrap.append(box, legend);
    el.appendChild(wrap);
    const S = 220, R = 82, SW = 30, C = 2 * Math.PI * R;
    const root = svg('svg', { viewBox: `0 0 ${S} ${S}`, role: 'img', 'aria-label': `${title}. Total ${fmt(total)}` }, box);
    const c1 = svg('text', { x: S / 2, y: S / 2 - 6, 'text-anchor': 'middle', class: 'donut-center' }, root);
    const c2 = svg('text', { x: S / 2, y: S / 2 + 18, 'text-anchor': 'middle', class: 'donut-center donut-center-val' }, root);
    const arcs = [], btns = [];
    const setCenter = (i) => {
      if (i == null) { c1.textContent = unit || 'Total'; c2.textContent = fmt(total); }
      else { c1.textContent = trunc(items[i].label, 16); c2.textContent = fmt(items[i].value); }
      arcs.forEach((a, k) => a.classList.toggle('dim', i != null && k !== i));
    };
    let off = 0, sel = null;
    items.forEach((it, i) => {
      const len = (it.value / total) * C, gap = items.length > 1 ? 2 : 0;
      const a = svg('circle', { cx: S / 2, cy: S / 2, r: R, fill: 'none', stroke: COLORS[i], 'stroke-width': SW, class: 'seg-arc', tabindex: 0,
        'stroke-dasharray': `${Math.max(len - gap, 0.5)} ${C - Math.max(len - gap, 0.5)}`, 'stroke-dashoffset': -off,
        transform: `rotate(-90 ${S / 2} ${S / 2})`, 'aria-label': `${it.label}: ${fmt(it.value)} (${Math.round((it.value / total) * 100)}%)`, style: 'cursor:pointer;transition:opacity .15s' }, root);
      off += len;
      arcs.push(a);
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = `<i style="background:${COLORS[i]}"></i>${esc(it.label)}<em>${esc(fmt(it.value))} · ${Math.round((it.value / total) * 100)}%</em>`;
      legend.appendChild(b); btns.push(b);
      const hover = () => setCenter(i), leave = () => setCenter(sel);
      [a, b].forEach((n) => { n.addEventListener('mouseenter', hover); n.addEventListener('focus', hover); n.addEventListener('mouseleave', leave); n.addEventListener('blur', leave); });
      const toggle = () => { sel = sel === i ? null : i; btns.forEach((x, k) => x.setAttribute('aria-pressed', String(sel === k))); setCenter(sel); };
      a.addEventListener('click', toggle); b.addEventListener('click', toggle);
      a.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    });
    setCenter(null);
    el.insertAdjacentHTML('beforeend', dataTable(title, ['Item', 'Amount', 'Share'], items.map((it) => [it.label, fmt(it.value), Math.round((it.value / total) * 100) + '%'])));
  }
  return { bars, donut };
})();

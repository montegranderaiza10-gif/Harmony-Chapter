/* Extra interactive features: Drag-and-Drop Zone and Skeleton Loading. */

/* ---------- Skeleton loading screen ---------- */
const skeletonRows = (n = 5) => `<div class="sk-rows" aria-hidden="true">${Array.from({ length: n }, (_, i) =>
  `<div class="sk-row"><span class="sk sk-line" style="width:${30 + ((i * 17) % 40)}%"></span><span class="sk sk-line" style="width:${12 + ((i * 11) % 18)}%"></span><span class="sk sk-pill"></span></div>`).join('')}</div>`;

const skeletonPage = () => `<div class="skeleton-page" role="status" aria-live="polite" aria-label="Loading page">
  <span class="sr-only">Loading...</span>
  <div class="sk-head" aria-hidden="true"><span class="sk sk-title"></span><span class="sk sk-line" style="width:180px"></span></div>
  <div class="stats" aria-hidden="true">${Array.from({ length: 4 }, () => '<div class="stat"><span class="sk sk-line" style="width:60%"></span><span class="sk sk-num"></span></div>').join('')}</div>
  <div class="card" aria-hidden="true"><span class="sk sk-line" style="width:35%;margin-bottom:16px"></span><span class="sk sk-block"></span></div>
  <div class="card">${skeletonRows(4)}</div></div>`;

/* ---------- Drag-and-drop zone ---------- */
const DropZone = (() => {
  const LIMIT = 10e6;
  const fmtSize = (b) => (b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(1) + ' KB' : (b / 1048576).toFixed(2) + ' MB');
  const accepted = (file, accept) => {
    const list = String(accept || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (!list.length) return true;
    return list.some((a) => (a.startsWith('.') ? file.name.toLowerCase().endsWith(a) : a.endsWith('/*') ? file.type.startsWith(a.slice(0, -1)) : file.type === a));
  };
  const hint = (input) => {
    const a = String(input.accept || '');
    const kinds = [/image/.test(a) ? 'images' : '', /pdf/.test(a) ? 'PDF' : ''].filter(Boolean).join(' or ');
    return (kinds ? kinds + ', ' : '') + 'up to 10 MB each';
  };
  const UPLOAD_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/></svg>';

  function enhance(input) {
    input.dataset.dz = '1';
    const multiple = input.multiple;
    const zone = document.createElement('div');
    zone.className = 'dropzone';
    zone.innerHTML = `<label class="dz-area" tabindex="0">${UPLOAD_ICON}<strong>Drag &amp; drop ${multiple ? 'files' : 'a file'} here</strong>
      <span class="muted">or <u>browse</u> &middot; ${hint(input)}</span></label><ul class="dz-list" aria-live="polite"></ul>`;
    input.parentNode.insertBefore(zone, input);
    const area = zone.querySelector('.dz-area'), list = zone.querySelector('.dz-list');
    area.insertBefore(input, area.firstChild);
    input.classList.add('dz-input');
    let urls = [];

    const sync = (files) => {
      const dt = new DataTransfer();
      files.forEach((f) => dt.items.add(f));
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const add = (incoming) => {
      const all = [...incoming], ok = all.filter((f) => accepted(f, input.accept));
      if (ok.length < all.length) toast('Some files were skipped. Allowed: ' + hint(input) + '.', 'error');
      if (!ok.length) return;
      if (!multiple) return sync([ok[0]]);
      const cur = [...input.files], key = (f) => f.name + '|' + f.size + '|' + f.lastModified;
      sync([...cur, ...ok.filter((f) => !cur.some((c) => key(c) === key(f)))]);
    };
    const render = () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls = [];
      const files = [...input.files];
      zone.classList.toggle('has-files', files.length > 0);
      list.innerHTML = files.map((f, i) => {
        let thumb = '<span class="dz-thumb file">PDF</span>';
        if (f.type.startsWith('image/')) { const u = URL.createObjectURL(f); urls.push(u); thumb = `<img class="dz-thumb" src="${u}" alt="">`; }
        const big = f.size > LIMIT;
        return `<li class="${big ? 'too-big' : ''}">${thumb}<span class="dz-name">${esc(f.name)}</span><span class="dz-size">${fmtSize(f.size)}${big ? ' &middot; too large' : ''}</span>
          <button type="button" class="dz-remove" data-i="${i}" aria-label="Remove ${esc(f.name)}">&times;</button></li>`;
      }).join('');
      if (!files.length && input.dataset.preview) { const img = document.getElementById(input.dataset.preview); if (img) img.style.display = 'none'; }
    };

    ['dragenter', 'dragover'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add('drag'); }));
    ['dragleave', 'dragend'].forEach((ev) => zone.addEventListener(ev, (e) => { if (!zone.contains(e.relatedTarget)) zone.classList.remove('drag'); }));
    zone.addEventListener('drop', (e) => { e.preventDefault(); zone.classList.remove('drag'); if (e.dataTransfer && e.dataTransfer.files.length) add(e.dataTransfer.files); });
    area.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
    list.addEventListener('click', (e) => {
      const b = e.target.closest('.dz-remove');
      if (!b) return;
      sync([...input.files].filter((_, i) => i !== +b.dataset.i));
    });
    input.addEventListener('change', render);
    if (input.form && !input.form.dataset.dzReset) {
      input.form.dataset.dzReset = '1';
      input.form.addEventListener('reset', () => setTimeout(() => $$('input[data-dz]', input.form).forEach((i) => i.dispatchEvent(new Event('change'))), 0));
    }
    render();
  }

  const scan = (root = document) => $$('form[data-form] input[type=file]:not([data-dz])', root)
    .filter((i) => !i.classList.contains('hidden') && !i.closest('label.btn')).forEach(enhance);
  let queued = false;
  new MutationObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; scan(); }); })
    .observe(document.documentElement, { childList: true, subtree: true });
  return { scan, fmtSize, accepted };
})();

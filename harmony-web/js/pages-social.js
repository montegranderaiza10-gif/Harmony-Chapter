
PAGES.excuses = {
  render(main) {
    const admin = isAdmin();
    const base = `SELECT x.*,m.first_name,m.last_name,e.title,e.event_date FROM excuse_letters x
      JOIN members m ON m.member_id=x.member_id JOIN events e ON e.event_id=x.event_id`;
    const rows = admin ? DB.all(base + " ORDER BY (x.status='pending') DESC, x.excuse_id DESC") : DB.all(base + ' WHERE x.member_id=? ORDER BY x.excuse_id DESC', [state.user.member_id]);
    main.innerHTML = head('Excuse Letters', admin ? 'Review excuse letters submitted by members.' : 'Submit an excuse letter for a meeting or activity you cannot attend.') +
      (admin ? '' : `<div class="card"><h2>New excuse letter</h2><form data-form="excuse"><div class="form-grid">
        ${field('Event type', `<input name="event_type" list="ex-types" required placeholder="Type or pick one" autocomplete="off" data-etype>
          <datalist id="ex-types">${EVENT_TYPES.map((t) => `<option value="${t}">`).join('')}</datalist><span class="hint">Only Community Service, Event, or Meeting.</span>`)}
        ${field('Attachment (optional)', '<input type="file" name="attachment" accept="image/*,.pdf">', true)}
        ${field('Reason', '<textarea name="reason" required data-rule="reason" placeholder="Write your excuse letter here (at least 10 characters)..."></textarea>', true)}
        </div><div class="form-actions"><button class="btn" type="submit">Submit letter</button></div></form></div>`) +
      tableWrap(`<th>Submitted</th>${admin ? '<th>Member</th>' : ''}<th>Event</th><th>Reason</th><th>File</th><th>Status</th>${admin ? '<th></th>' : ''}`,
        rows.map((r) => `<tr><td>${fdate(r.date_submitted)}</td>${admin ? `<td>${esc(r.first_name)} ${esc(r.last_name)}</td>` : ''}
          <td>${esc(r.title)}<br><span class="muted">${fdate(r.event_date)}</span></td><td style="max-width:360px;white-space:pre-wrap">${esc(r.reason)}</td>
          <td>${viewLink(r.file_path)}</td><td>${badge(r.status, r.status === 'approved' ? 'solid' : r.status === 'pending' ? '' : 'dim')}</td>
          ${admin ? `<td class="actions-cell">${r.status === 'pending' ? `<button class="btn sm" data-act="exApprove" data-id="${r.excuse_id}">Approve</button>
          <button class="btn ghost sm" data-act="exDecline" data-id="${r.excuse_id}">Decline</button>` : ''}</td>` : ''}</tr>`).join(''), '', 'No excuse letters yet.', admin ? 7 : 6);
  },
};
forms.excuse = async (f) => {
  const fd = new FormData(f);
  const type = EVENT_TYPES.find((x) => x.toLowerCase() === String(fd.get('event_type') || '').trim().toLowerCase());
  if (!type || !String(fd.get('reason')).trim()) return toast('Choose Community Service, Event, or Meeting and write your excuse letter.', 'error');
  const ev = DB.get('SELECT event_id FROM events WHERE event_type=? AND event_date>=? ORDER BY event_date ASC, event_id ASC LIMIT 1', [type, today()])
    || DB.get('SELECT event_id FROM events WHERE event_type=? ORDER BY event_date DESC, event_id DESC LIMIT 1', [type]);
  if (!ev) return toast(`There is no "${type}" scheduled yet. Please ask an admin to add one.`, 'error');
  try {
    await DB.write('excuse.add', [state.user.member_id, ev.event_id, String(fd.get('reason')).trim(), await saveFile(fd.get('attachment')), nowStr()]);
    toast('Excuse letter submitted.');
  } catch (e) { toast(e.message, 'error'); }
  route();
};
async function reviewExcuse(id, decision) {
  try { await DB.write('excuse.review', [decision, null, id]); toast(`Excuse letter ${decision}.`); }
  catch (e) { toast(e.message, 'error'); }
  route();
}
actions.exApprove = (id) => reviewExcuse(id, 'approved');
actions.exDecline = (id) => reviewExcuse(id, 'declined');

function fbPost(p, ph) {
  const shown = ph.slice(0, 5), extra = ph.length - shown.length;
  const ids = ph.map((f) => f.file_path).join(',');
  return `<article class="post fb" data-type="${esc(p.post_type)}" data-text="${esc(`${p.title || ''} ${p.caption} ${p.event_title || ''}`.toLowerCase())}">
    <header class="fb-head"><div class="brand-mark">ΤΓΦ</div>
      <div class="fb-who"><strong>Harmony Chapter</strong><span class="muted">${fdate(p.post_date)} &middot; ${esc(p.post_type)}</span></div>
      ${isAdmin() ? `<button class="btn ghost sm" data-act="delPost" data-id="${p.post_id}" data-confirm="Delete this post?" data-ok="Delete post">Delete</button>` : ''}</header>
    <div class="fb-text">${p.title ? `<strong class="fb-title">${esc(p.title)}</strong>` : ''}
      <p class="fb-caption">${esc(p.caption)}</p><button type="button" class="fb-more hidden" data-act="seeMore">See more</button></div>
    ${shown.length ? `<div class="fb-photos n${shown.length}" data-ids="${esc(ids)}">${shown.map((f, i) => `<div class="ph" data-i="${i}" role="button" tabindex="0" aria-label="Open photo ${i + 1} of ${ph.length}"><img data-file="${esc(f.file_path)}" alt="">${extra > 0 && i === shown.length - 1 ? `<span class="more">+${extra}</span>` : ''}</div>`).join('')}</div>` : ''}
    ${p.event_id ? `<footer class="fb-foot"><a class="muted" href="#/event/${p.event_id}">Event: ${esc(p.event_title)}</a></footer>` : ''}</article>`;
}
actions.seeMore = (id, b) => {
  const c = b.previousElementSibling;
  c.classList.toggle('open');
  b.textContent = c.classList.contains('open') ? 'See less' : 'See more';
};
function openGallery(ids, start) {
  let i = start;
  const key = (e) => { if (e.key === 'ArrowRight') show(i + 1); else if (e.key === 'ArrowLeft') show(i - 1); };
  const dlg = openModal({ title: 'Photos', wide: true, onClose: () => document.removeEventListener('keydown', key),
    body: '<div class="lb"><button type="button" class="lb-nav prev" aria-label="Previous photo">&#8249;</button><img alt=""><button type="button" class="lb-nav next" aria-label="Next photo">&#8250;</button></div><p class="muted lb-count"></p>',
    foot: '<button type="button" class="btn ghost" data-close>Close</button>' });
  const img = $('.lb img', dlg.el), count = $('.lb-count', dlg.el);
  function show(n) { i = (n + ids.length) % ids.length; img.src = fileUrl(ids[i]); count.textContent = `Photo ${i + 1} of ${ids.length}`; }
  $('.prev', dlg.el).addEventListener('click', () => show(i - 1));
  $('.next', dlg.el).addEventListener('click', () => show(i + 1));
  let x0 = null;
  img.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  img.addEventListener('touchend', (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) show(dx < 0 ? i + 1 : i - 1); x0 = null; });
  document.addEventListener('keydown', key);
  show(i);
}
const openPhoto = (ph) => { const box = ph.closest('.fb-photos'); if (box) openGallery(box.dataset.ids.split(','), +ph.dataset.i); };
document.addEventListener('click', (e) => { const ph = e.target.closest('.fb-photos .ph'); if (ph) openPhoto(ph); });
document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.fb-photos .ph')) { e.preventDefault(); openPhoto(e.target); } });

PAGES.feed = {
  render(main) {
    const posts = DB.all(`SELECT p.*,e.title AS event_title FROM event_posts p LEFT JOIN events e ON e.event_id=p.event_id ORDER BY p.post_date DESC, p.post_id DESC`);
    const photos = {};
    DB.all('SELECT * FROM post_photos ORDER BY photo_id').forEach((p) => (photos[p.post_id] = (photos[p.post_id] || []).concat(p)));
    main.innerHTML = head('Event Feed', 'Completed events and community services of the chapter.') + '<div class="feed-col">' +
      (isAdmin() ? `<details class="card"><summary>Create a post</summary><form data-form="post"><div class="form-grid">
        ${field('Title', '<input name="title" placeholder="e.g. Tree Planting 2026">')}
        ${field('Category', `<select name="post_type">${EVENT_TYPES.map((t) => `<option ${t === 'Event' ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}
        ${field('Date', `<input type="date" name="post_date" value="${today()}">`)}
        ${field('Photos', '<input type="file" name="photos" accept="image/*" multiple>', true)}
        ${field('Caption', '<textarea name="caption" required placeholder="Write a caption..."></textarea>', true)}
        </div><div class="form-actions"><button class="btn" type="submit">Post</button></div></form></details>` : '') +
      `<div class="filter-bar" id="filter-bar"><button class="btn outline sm active" data-filter="all" type="button">All</button>
        ${EVENT_TYPES.map((t) => `<button class="btn outline sm" data-filter="${t}" type="button">${t}</button>`).join('')}
        <input id="feed-search" type="search" placeholder="Search title or caption..."></div>
      <div class="feed-list">${posts.map((p) => fbPost(p, photos[p.post_id] || [])).join('')}</div>
      <p id="feed-empty" class="empty" style="display:${posts.length ? 'none' : 'block'}">No posts found.</p></div>`;
    $$('.fb-caption', main).forEach((c) => { if (c.scrollHeight > c.clientHeight + 1) c.nextElementSibling.classList.remove('hidden'); });
    const cards = $$('.post', main), search = $('#feed-search'), empty = $('#feed-empty');
    let type = 'all';
    const apply = () => {
      const term = search.value.trim().toLowerCase();
      let shown = 0;
      cards.forEach((c) => { const ok = (type === 'all' || c.dataset.type === type) && (!term || c.dataset.text.includes(term)); c.style.display = ok ? '' : 'none'; if (ok) shown++; });
      empty.style.display = shown ? 'none' : 'block';
    };
    $$('[data-filter]', main).forEach((b) => b.addEventListener('click', () => {
      $$('[data-filter]', main).forEach((x) => x.classList.remove('active'));
      b.classList.add('active'); type = b.dataset.filter; apply();
    }));
    search.addEventListener('input', apply);
  },
};
forms.post = async (f) => {
  const fd = new FormData(f);
  if (!String(fd.get('caption')).trim()) return toast('A caption is required.', 'error');
  try {
    const pid = (await DB.write('post.add', [null, EVENT_TYPES.includes(fd.get('post_type')) ? fd.get('post_type') : 'Event', fd.get('title'), String(fd.get('caption')).trim(), fd.get('post_date') || today(), null])).id;
    for (const file of fd.getAll('photos')) {
      const id = await saveFile(file);
      if (id) await DB.write('photo.add', [pid, id, nowStr()]);
    }
    toast('Posted to the feed.');
  } catch (e) { toast(e.message, 'error'); }
  route();
};
actions.delPost = async (id) => { try { await DB.write('post.delete', [id]); toast('Post deleted.'); } catch (e) { toast(e.message, 'error'); } route(); };

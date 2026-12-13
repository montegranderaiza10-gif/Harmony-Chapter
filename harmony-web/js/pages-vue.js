const CatForm = {
  props: ['editing'],
  emits: ['save', 'cancel'],
  data() { return { name: this.editing ? this.editing.category_name : '', error: '' }; },
  watch: { editing(c) { this.name = c ? c.category_name : ''; this.error = ''; } },
  methods: {
    submit() {
      const n = this.name.trim();
      if (!n) { this.error = 'Please enter a category name.'; return; }
      if (n.length > 100) { this.error = 'Use 100 characters or fewer.'; return; }
      this.error = ''; this.$emit('save', n);
    },
  },
  template: `<form class="flex flex-col gap-2 sm:flex-row sm:items-start p-4 rounded-xl border border-solid border-[var(--line)] bg-[var(--surface)]" @submit.prevent="submit" novalidate>
    <div class="flex-1"><input v-model="name" maxlength="101" placeholder="Category name (e.g. Food)" class="w-full" aria-label="Category name">
      <p v-if="error" class="text-sm text-[var(--danger)] mt-1" role="alert">{{ error }}</p></div>
    <div class="flex gap-2"><button class="btn" type="submit">{{ editing ? 'Update' : 'Add category' }}</button>
      <button v-if="editing" class="btn outline" type="button" @click="$emit('cancel')">Cancel</button></div></form>`,
};
const StatCard = {
  props: ['label', 'value'],
  template: `<div class="p-4 rounded-xl border border-solid border-[var(--line)] bg-[var(--surface)]"><div class="muted">{{ label }}</div><div class="text-2xl font-bold text-[var(--accent)]">{{ value }}</div></div>`,
};
const ChartBox = {
  props: ['title', 'items', 'unit'],
  mounted() { this.draw(); this._t = () => this.draw(); document.addEventListener('themechange', this._t); },
  beforeUnmount() { document.removeEventListener('themechange', this._t); },
  watch: { items: { handler() { this.draw(); }, deep: true } },
  methods: { draw() { Charts.donut(this.$refs.box, { title: this.title, items: this.items, fmt: peso, unit: this.unit }); } },
  template: `<div class="card"><h2 class="mb-3">{{ title }}</h2><div ref="box"></div></div>`,
};
const CatTable = {
  props: ['rows'],
  emits: ['edit', 'remove'],
  methods: { peso: (v) => peso(v) },
  template: `<div class="table-wrap"><table class="stack w-full">
    <thead><tr><th>Category</th><th class="num">Expenses</th><th class="num">Total spent</th><th style="min-width:160px">Share</th><th></th></tr></thead>
    <tbody><tr v-for="r in rows" :key="r.category_id">
      <td data-label="Category">{{ r.category_name }}</td><td class="num" data-label="Expenses">{{ r.expense_count }}</td><td class="num" data-label="Total spent">{{ peso(r.total_spent) }}</td>
      <td data-label="Share"><div class="flex items-center gap-2"><div class="flex-1 h-2 rounded-full bg-[var(--surface-2)] overflow-hidden"><div class="h-full bg-[var(--gold)]" :style="{ width: r.share_pct + '%' }"></div></div><span class="muted w-12 text-right">{{ r.share_pct }}%</span></div></td>
      <td class="actions-cell"><button class="btn ghost sm" @click="$emit('edit', r)">Edit</button> <button class="btn ghost sm" @click="$emit('remove', r)">Delete</button></td></tr>
    <tr v-if="!rows.length"><td colspan="5" class="empty">No categories yet. Add one above.</td></tr></tbody></table></div>`,
};
const CategoriesApp = {
  components: { CatForm, CatTable, StatCard, ChartBox },
  data() { return { rows: [], editing: null, loading: true, skeleton: skeletonRows(4) }; },
  computed: {
    total() { return this.rows.reduce((a, r) => a + r.total_spent, 0); },
    chartItems() { return this.rows.map((r) => ({ label: r.category_name, value: r.total_spent })); },
    top() { return this.rows.length && this.rows[0].total_spent > 0 ? this.rows[0].category_name : '-'; },
  },
  async mounted() { await this.load(); },
  methods: {
    peso: (v) => peso(v),
    async load() {
      try { const r = await fetch('/api/category-stats', { credentials: 'same-origin' }); if (!r.ok) throw new Error((await r.json()).error); this.rows = await r.json(); }
      catch (e) { toast(e.message, 'error'); }
      this.loading = false;
    },
    async save(name) {
      try {
        if (this.editing) { await DB.write('category.update', [this.editing.category_id, name]); toast('Category updated.', 'success'); }
        else { await DB.write('category.add', [name]); toast('Category added.', 'success'); }
        this.editing = null; await this.load();
      } catch (e) { toast(e.message, 'error'); }
    },
    async remove(r) {
      if (!(await confirmModal(`Delete "${r.category_name}"? Its expenses will become Uncategorized.`, { okText: 'Delete', danger: true }))) return;
      try { await DB.write('category.delete', [r.category_id]); toast('Category deleted.', 'success'); await this.load(); }
      catch (e) { toast(e.message, 'error'); }
    },
  },
  template: `<div class="flex flex-col gap-4">
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3"><stat-card label="Categories" :value="rows.length"></stat-card><stat-card label="Total spent" :value="peso(total)"></stat-card><stat-card label="Top category" :value="top"></stat-card></div>
    <cat-form :editing="editing" @save="save" @cancel="editing = null"></cat-form>
    <div v-if="loading" class="card" role="status" aria-label="Loading categories" v-html="skeleton"></div>
    <template v-else>
      <chart-box title="Spending by category" unit="Total spent" :items="chartItems"></chart-box>
      <cat-table :rows="rows" @edit="editing = $event" @remove="remove"></cat-table>
    </template></div>`,
};
PAGES.categories = {
  admin: true,
  render(main) {
    main.innerHTML = head('Expense Categories', 'Add, rename or delete categories. Totals come from a MySQL view, function and stored procedure.') + '<div id="vue-categories"></div>';
    const app = Vue.createApp(CategoriesApp);
    app.mount('#vue-categories');
    state.cleanup = () => app.unmount();
  },
};

const POSITIONS = ['Grand Triskelion', 'Vice Grand Triskelion', 'Secretary', 'Treasurer', 'Auditor', 'Member'];
const FormField = {
  props: ['label', 'modelValue', 'error', 'type', 'list', 'placeholder', 'required', 'options', 'full', 'multiline', 'min'],
  emits: ['update:modelValue'],
  template: `<div class="field" :class="[{ invalid: error }, full ? 'full' : '']"><label>{{ label }}<span v-if="required" class="req"> *</span></label>
    <select v-if="options" :value="modelValue" @change="$emit('update:modelValue', $event.target.value)"><option v-for="o in options" :key="o[0]" :value="o[0]">{{ o[1] }}</option></select>
    <textarea v-else-if="multiline" :value="modelValue" @input="$emit('update:modelValue', $event.target.value)"></textarea>
    <input v-else :type="type || 'text'" :list="list" :min="min" :value="modelValue" :placeholder="placeholder" autocomplete="off" @input="$emit('update:modelValue', $event.target.value)">
    <span class="field-error" role="alert">{{ error }}</span></div>`,
};
const MemberForm = {
  components: { FormField },
  props: ['member', 'batches'],
  emits: ['save', 'cancel'],
  data() {
    const m = this.member;
    return { errors: {}, f: {
      first_name: m ? m.first_name : '', last_name: m ? m.last_name : '', nickname: m && m.nickname || '', batch: m && m.batch || '', transferred_from: m && m.transferred_from || '',
      position: m ? m.position : '', contact_number: m && m.contact_number || '', date_joined: m ? (m.date_joined || '') : today(), status: m ? m.status : 'active',
      username: m && m.username || '', password: '', role: m && m.role || 'member' } };
  },
  methods: {
    submit() {
      const f = this.f, e = {};
      if (!f.first_name.trim()) e.first_name = 'First name is required.';
      if (!f.last_name.trim()) e.last_name = 'Last name is required.';
      if (f.contact_number && !/^[0-9+\-\s()]{7,15}$/.test(f.contact_number.trim())) e.contact_number = 'Enter a valid phone number.';
      if (f.username && !/^[A-Za-z0-9_.-]{3,30}$/.test(f.username.trim())) e.username = '3-30 letters, numbers, dot, dash or underscore.';
      if (this.member && !f.username.trim()) e.username = 'Username is required.';
      if (f.password && f.password.length < 6) e.password = 'At least 6 characters.';
      this.errors = e;
      if (!Object.keys(e).length) this.$emit('save', { ...this.f });
    },
  },
  template: `<form class="card" @submit.prevent="submit" novalidate><h2 class="mb-3">{{ member ? 'Edit ' + member.member_code : 'Add new member' }}</h2>
    <div class="form-grid">
      <form-field label="First name" required v-model="f.first_name" :error="errors.first_name"></form-field>
      <form-field label="Last name" required v-model="f.last_name" :error="errors.last_name"></form-field>
      <form-field label="Nickname" v-model="f.nickname"></form-field>
      <form-field label="Batch" list="vm-batches" placeholder="e.g. Batch Agua de Mayo" v-model="f.batch"></form-field>
      <form-field label="Transferred from (chapter)" placeholder="Only for transferees" v-model="f.transferred_from"></form-field>
      <form-field label="Position / rank" list="vm-pos" placeholder="Member" v-model="f.position"></form-field>
      <form-field label="Contact number" type="tel" placeholder="09171234567" v-model="f.contact_number" :error="errors.contact_number"></form-field>
      <form-field label="Date joined" type="date" v-model="f.date_joined"></form-field>
      <form-field v-if="member" label="Status" v-model="f.status" :options="[['active','Active'],['inactive','Inactive']]"></form-field>
      <form-field label="Username" :placeholder="member ? '' : 'Auto-generated if blank'" v-model="f.username" :error="errors.username"></form-field>
      <form-field :label="member ? 'New password' : 'Password'" type="password" :placeholder="member ? 'Leave blank to keep' : 'Default: member123'" v-model="f.password" :error="errors.password"></form-field>
      <form-field label="Role" v-model="f.role" :options="[['member','Member (view only)'],['admin','Admin']]"></form-field>
    </div>
    <datalist id="vm-batches"><option v-for="b in batches" :key="b" :value="b"></option></datalist>
    <datalist id="vm-pos"><option v-for="p in positions" :key="p" :value="p"></option></datalist>
    <div class="flex flex-wrap gap-2 mt-4"><button class="btn" type="submit">{{ member ? 'Save changes' : 'Add member' }}</button><button class="btn ghost" type="button" @click="$emit('cancel')">Cancel</button></div></form>`,
  computed: { positions: () => POSITIONS },
};
const MemberTable = {
  props: ['rows', 'total'],
  emits: ['edit', 'remove'],
  methods: { fdate: (v) => fdate(v) },
  template: `<div class="table-wrap"><table class="stack"><thead><tr><th>Code</th><th>Name</th><th>Batch</th><th>Position</th><th>Contact</th><th>Joined</th><th>Role</th><th>Status</th><th></th></tr></thead>
    <tbody><tr v-for="r in rows" :key="r.member_id">
      <td data-label="Code">{{ r.member_code }}</td>
      <td data-label="Name">{{ r.first_name }} <template v-if="r.nickname">&ldquo;{{ r.nickname }}&rdquo; </template>{{ r.last_name }}<br><span class="muted">@{{ r.username }}</span></td>
      <td data-label="Batch">{{ r.batch || '-' }}<template v-if="r.transferred_from"><br><span class="muted">from {{ r.transferred_from }}</span></template></td>
      <td data-label="Position">{{ r.position }}</td><td data-label="Contact">{{ r.contact_number || '-' }}</td><td data-label="Joined">{{ fdate(r.date_joined) }}</td>
      <td data-label="Role"><span class="badge" :class="r.role === 'admin' ? 'solid' : ''">{{ r.role }}</span></td>
      <td data-label="Status"><span class="badge" :class="r.status === 'active' ? '' : 'dim'">{{ r.status }}</span></td>
      <td class="actions-cell"><div class="flex flex-wrap gap-1"><button class="btn outline sm" data-act="showQR" :data-id="r.member_id">QR</button>
        <button class="btn ghost sm" @click="$emit('edit', r)">Edit</button><button class="btn ghost sm" @click="$emit('remove', r)">Delete</button></div></td></tr>
    <tr v-if="!rows.length"><td colspan="9" class="empty">{{ total ? 'No member matches your search.' : 'No members yet.' }}</td></tr></tbody></table></div>`,
};
const MembersApp = {
  components: { MemberForm, MemberTable },
  props: ['startId'],
  data() { return { all: [], q: '', batch: '', panel: null, editing: null }; },
  created() { this.read(); if (this.startId) { this.editing = this.all.find((m) => m.member_id === +this.startId) || null; this.panel = this.editing ? 'form' : null; } },
  computed: {
    batches() { return [...new Set(this.all.map((m) => m.batch).filter(Boolean))]; },
    shown() {
      const q = this.q.trim().toLowerCase();
      return this.all.filter((m) => (!this.batch || m.batch === this.batch) &&
        (!q || `${m.member_code} ${m.first_name} ${m.last_name} ${m.nickname || ''} ${m.username || ''} ${m.position || ''} ${m.batch || ''} ${m.transferred_from || ''}`.toLowerCase().includes(q)));
    },
  },
  methods: {
    read() { this.all = DB.all('SELECT m.*,u.username,u.role FROM members m LEFT JOIN users u ON u.member_id=m.member_id ORDER BY m.member_code'); },
    async refresh() { await DB.refresh(); this.read(); },
    open(m) { this.editing = m || null; this.panel = 'form'; },
    close() { this.panel = null; this.editing = null; if (this.startId) location.hash = '#/members'; },
    async save(d) {
      const t = (v) => (v || '').trim() || null, username = (d.username || '').trim();
      try {
        if (!this.editing) {
          if (username && DB.get('SELECT 1 x FROM users WHERE username=?', [username])) return toast('That username is already taken.', 'error');
          const r = await DB.write('member.add', [{ first_name: d.first_name.trim(), last_name: d.last_name.trim(), position: d.position || 'Member', contact_number: t(d.contact_number),
            date_joined: d.date_joined || today(), batch: t(d.batch), nickname: t(d.nickname), transferred_from: t(d.transferred_from), username, password: d.password || '', role: d.role === 'admin' ? 'admin' : 'member' }]);
          toast(`Member added: ${r.code}, username "${r.username}". Their QR code is ready.`);
        } else {
          const mid = this.editing.member_id;
          if (DB.get('SELECT 1 x FROM users WHERE username=? AND member_id<>?', [username, mid])) return toast('That username is already taken.', 'error');
          if (mid === state.user.member_id && (d.status === 'inactive' || d.role !== 'admin')) return toast('You cannot deactivate or demote your own account.', 'error');
          await DB.write('member.update', [d.first_name.trim(), d.last_name.trim(), d.position || 'Member', t(d.contact_number), d.date_joined || null, d.status, t(d.batch), t(d.nickname), t(d.transferred_from), mid]);
          await DB.write('user.update', [username, d.role === 'admin' ? 'admin' : 'member', mid]);
          if (d.password) await DB.write('user.password', [d.password, mid]);
          toast('Member updated.');
        }
        await this.refresh(); this.close();
      } catch (e) { toast(e.message, 'error'); }
    },
    async remove(r) {
      if (!(await confirmModal(`Delete ${r.first_name} ${r.last_name} (${r.member_code})? Their account, payments and attendance are removed too. Use Inactive instead to keep the records.`, { okText: 'Delete', danger: true }))) return;
      try { await DB.write('member.delete', [r.member_id]); toast('Member deleted.'); await this.refresh(); } catch (e) { toast(e.message, 'error'); }
    },
  },
  template: `<div class="flex flex-col gap-4">
    <member-form v-if="panel" :key="editing ? editing.member_id : 'new'" :member="editing" :batches="batches" @save="save" @cancel="close"></member-form>
    <div class="toolbar flex flex-col gap-2 sm:flex-row sm:items-center"><button v-if="!panel" class="btn" @click="open(null)">Add new member</button>
      <input class="flex-1" type="search" v-model="q" list="vm-names" placeholder="Search by name, code, username, position..." aria-label="Search members">
      <datalist id="vm-names"><option v-for="m in shown.slice(0, 8)" :key="m.member_id" :value="m.first_name + ' ' + m.last_name"></option></datalist>
      <select v-model="batch" aria-label="Filter by batch"><option value="">All batches</option><option v-for="b in batches" :key="b">{{ b }}</option></select>
      <span class="muted">{{ shown.length }} of {{ all.length }} members</span></div>
    <member-table :rows="shown" :total="all.length" @edit="open" @remove="remove"></member-table></div>`,
};
PAGES.members = {
  admin: true,
  render(main, arg) {
    main.innerHTML = head('Members', 'Member records, accounts, and QR codes.', '<button class="btn outline" data-act="csvMembers">Export CSV</button> <a class="btn outline" href="#/qr-sheet">Print all QR codes</a>') + '<div id="vue-members"></div>';
    const app = Vue.createApp(MembersApp, { startId: arg || null });
    app.mount('#vue-members');
    state.cleanup = () => app.unmount();
  },
};

const EventForm = {
  components: { FormField },
  props: ['event', 'presetDate'],
  emits: ['save', 'cancel'],
  data() {
    const e = this.event;
    return { errors: {}, f: { title: e ? e.title : '', event_type: e ? e.event_type : 'Meeting', event_date: e ? e.event_date : (this.presetDate && this.presetDate >= today() ? this.presetDate : today()), venue: e && e.venue || '',
      contribution_amount: e ? e.contribution_amount : 0, description: e && e.description || '' }, types: EVENT_TYPES.map((t) => [t, t]), minDate: e ? null : today() };
  },
  methods: {
    submit() {
      const e = {};
      if (!this.f.title.trim()) e.title = 'Event title is required.';
      if (!this.f.event_date) e.event_date = 'Date is required.';
      else if (!this.event && this.f.event_date < today()) e.event_date = 'Past dates are not allowed for a new event.';
      if (Number(this.f.contribution_amount) < 0 || isNaN(Number(this.f.contribution_amount))) e.contribution_amount = 'Enter 0 or more.';
      this.errors = e;
      if (!Object.keys(e).length) this.$emit('save', { ...this.f });
    },
  },
  template: `<form class="card" @submit.prevent="submit" novalidate><h2 class="mb-3">{{ event ? 'Edit event' : 'Add event to calendar' }}</h2>
    <div class="form-grid">
      <form-field label="Title" required v-model="f.title" :error="errors.title"></form-field>
      <form-field label="Type" v-model="f.event_type" :options="types"></form-field>
      <form-field label="Date" type="date" required :min="minDate" v-model="f.event_date" :error="errors.event_date"></form-field>
      <form-field label="Venue" v-model="f.venue"></form-field>
      <form-field label="Contribution per member (₱)" type="number" v-model="f.contribution_amount" :error="errors.contribution_amount"></form-field>
      <form-field label="Description" multiline full v-model="f.description"></form-field>
    </div>
    <div class="flex flex-wrap gap-2 mt-4"><button class="btn" type="submit">{{ event ? 'Save changes' : 'Add event' }}</button><button class="btn ghost" type="button" @click="$emit('cancel')">Cancel</button></div></form>`,
};
const EventTable = {
  props: ['rows', 'admin'],
  emits: ['edit', 'remove'],
  methods: { peso: (v) => peso(v), fdate: (v) => fdate(v), bar: (r) => collectionBar(r, true) },
  updated() { animateBars(this.$el); },
  mounted() { animateBars(this.$el); },
  template: `<div class="table-wrap"><table class="stack"><thead><tr><th>Date</th><th>Title</th><th>Type</th><th>Venue</th>
    <template v-if="admin"><th>Collection</th><th class="num">Collected</th><th class="num">Expenses</th><th class="num">Balance</th><th></th></template></tr></thead>
    <tbody><tr v-for="r in rows" :key="r.event_id"><td data-label="Date">{{ fdate(r.event_date) }}</td>
      <td data-label="Title"><a :href="'#/event/' + r.event_id">{{ r.title }}</a></td><td data-label="Type"><span class="badge">{{ r.event_type }}</span></td><td data-label="Venue">{{ r.venue || '-' }}</td>
      <template v-if="admin"><td data-label="Collection" style="min-width:150px" v-html="bar(r)"></td><td class="num" data-label="Collected">{{ peso(r.collected) }}</td><td class="num" data-label="Expenses">{{ peso(r.spent) }}</td>
        <td class="num" data-label="Balance">{{ peso(r.collected - r.spent) }}</td>
        <td class="actions-cell"><div class="flex flex-wrap gap-1"><button class="btn ghost sm" @click="$emit('edit', r)">Edit</button><button class="btn ghost sm" @click="$emit('remove', r)">Delete</button></div></td></template></tr>
    <tr v-if="!rows.length"><td :colspan="admin ? 9 : 4" class="empty">No events yet.</td></tr></tbody></table></div>`,
};
const EventsApp = {
  components: { EventForm, EventTable },
  props: ['startId'],
  data() { return { rows: [], panel: false, editing: null, preset: null, admin: isAdmin() }; },
  mounted() {
    this._pick = (ev) => { if (!this.admin) return; this.editing = null; this.preset = ev.detail; this.panel = true; this.$nextTick(() => this.$el.scrollIntoView({ behavior: 'smooth', block: 'start' })); };
    document.addEventListener('cal-pick', this._pick);
  },
  beforeUnmount() { document.removeEventListener('cal-pick', this._pick); },
  created() { this.read(); if (this.admin && this.startId) { this.editing = this.rows.find((r) => r.event_id === +this.startId) || null; this.panel = !!this.editing; } },
  methods: {
    read() { this.rows = DB.all(EVENT_SUMMARY + ' ORDER BY e.event_date DESC'); },
    async refresh() { await DB.refresh(); this.read(); drawCalendar($('#calendar')); },
    open(r) { this.editing = r || null; this.preset = null; this.panel = true; },
    close() { this.panel = false; this.editing = null; this.preset = null; if (this.startId) location.hash = '#/events'; },
    async save(d) {
      const p = [d.title.trim(), EVENT_TYPES.includes(d.event_type) ? d.event_type : 'Meeting', d.event_date, d.venue, d.description, money(d.contribution_amount) || 0];
      try {
        if (this.editing) { await DB.write('event.update', [...p, this.editing.event_id]); toast('Event updated.'); }
        else { await DB.write('event.add', p); toast('Event added to the calendar.'); }
        await this.refresh(); this.close();
      } catch (e) { toast(e.message, 'error'); }
    },
    async remove(r) {
      if (!(await confirmModal(`Delete "${r.title}" and all its contributions, expenses, and attendance?`, { okText: 'Delete event', danger: true }))) return;
      try { await DB.write('event.delete', [r.event_id]); toast('Event deleted.'); await this.refresh(); } catch (e) { toast(e.message, 'error'); }
    },
  },
  template: `<div class="flex flex-col gap-4"><button v-if="admin && !panel" class="btn self-start" @click="open(null)">Add event to calendar</button>
    <event-form v-if="panel" :key="editing ? editing.event_id : 'new-' + preset" :event="editing" :preset-date="preset" @save="save" @cancel="close"></event-form>
    <event-table :rows="rows" :admin="admin" @edit="open" @remove="remove"></event-table></div>`,
};
PAGES.events = {
  render(main, arg) {
    main.innerHTML = head('Events & Calendar', 'Meetings, events, and community services of the chapter.') + '<div class="card mb-4"><div id="calendar"></div><p class="muted cal-note">' + (isAdmin() ? 'Past dates are disabled for new events. Press + on a future date to add an event.' : 'Dates before today are greyed out.') + '</p></div><div id="vue-events"></div>';
    drawCalendar($('#calendar'));
    const app = Vue.createApp(EventsApp, { startId: arg || null });
    app.mount('#vue-events');
    state.cleanup = () => app.unmount();
  },
};

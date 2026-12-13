/* Reusable Vue component: Accordion (collapsible sections). */

const Accordion = {
  props: { items: { type: Array, default: () => [] }, single: { type: Boolean, default: false } },
  data() { return { open: [] }; },
  methods: {
    isOpen(i) { return this.open.includes(i); },
    toggle(i) {
      if (this.isOpen(i)) this.open = this.open.filter((x) => x !== i);
      else this.open = this.single ? [i] : [...this.open, i];
    },
    all(on) { this.open = on ? this.items.map((_, i) => i) : []; },
  },
  template: `<div class="accordion">
    <div class="acc-tools"><button type="button" class="btn ghost sm" @click="all(true)">Expand all</button><button type="button" class="btn ghost sm" @click="all(false)">Collapse all</button></div>
    <div v-for="(it, i) in items" :key="i" class="acc-item" :class="{ open: isOpen(i) }">
      <h3><button type="button" class="acc-btn" :id="'acc-b' + i" :aria-expanded="isOpen(i) ? 'true' : 'false'" :aria-controls="'acc-p' + i" @click="toggle(i)">
        <span>{{ it.q }}</span><i aria-hidden="true"></i></button></h3>
      <div class="acc-panel" :id="'acc-p' + i" role="region" :aria-labelledby="'acc-b' + i"><div><p>{{ it.a }}</p></div></div>
    </div></div>`,
};

const FAQ_COMMON = [
  { q: 'How do I switch between light and dark mode?', a: 'Tap the sun/moon button in the sidebar (or the top bar on a phone). Your choice is remembered on this device.' },
  { q: 'How do I log out?', a: 'Open the menu and press Log out at the bottom of the sidebar. Sessions also expire automatically after 12 hours of inactivity.' },
];
const FAQ_ADMIN = [
  { q: 'How do I add or edit a member?', a: 'Go to Members, press Add new member, and fill in the form. Use Edit on a row to change details, reset a password, switch a member to Inactive, or change their role. Delete removes the member together with their payments and attendance.' },
  { q: 'How do I record attendance?', a: 'Open Attendance, choose the event, and press Start Camera to scan member QR codes. You can also scan a photo of a QR code or type the member name for manual entry. Attendance can only be recorded on the day of the event.' },
  { q: 'How do I confirm a member payment?', a: 'Open Contributions, find the pending payment, review the proof, and press Mark received. Cash payments can be added directly with the Record contribution form.' },
  { q: 'How do I add an expense from a receipt?', a: 'Open Expenses, upload or drag the receipt photo into the drop zone, and the system reads the store, amount, and date. Always check the filled-in values before saving.' },
  { q: 'What are expense categories for?', a: 'Categories group your expenses (Food, Supplies, Transportation, and so on). The Categories page shows each category total and its share of all spending, computed by a MySQL view, function, and stored procedure.' },
  { q: 'How do I print or export reports?', a: 'Open Reports to see contributions, expenses, balances, and attendance. Use Print report for a paper copy or Export CSV for a spreadsheet. Members and expenses also have Export CSV buttons.' },
  { q: 'How do I back up the data?', a: 'In MySQL Workbench choose Server, then Data Export, select the harmony_chapter schema, and export it to a file.' },
];
const FAQ_MEMBER = [
  { q: 'How do I pay my contribution?', a: 'Open My Contributions, choose the event, scan or tap the chapter GCash QR, pay the amount, then upload a screenshot of the payment (you can also paste it with Ctrl+V). An admin confirms it and the status changes to received.' },
  { q: 'How is my attendance recorded?', a: 'Open My QR Code and show it to the admin at the event. Tip: download the QR to your phone and raise the screen brightness so it scans quickly.' },
  { q: 'What if I cannot attend an event?', a: 'Submit an excuse letter on the Excuse Letters page, with your reason and an optional attachment. When an admin approves it, your attendance for that event becomes excused.' },
  { q: 'Where can I see chapter photos and news?', a: 'The Event Feed shows posts and photos from chapter activities. Filter by Meeting, Event, or Community Service and tap a photo to enlarge it.' },
  { q: 'How do I change my password?', a: 'Ask an admin to reset it for you in Members, then Edit. Please change the default password the first time you log in.' },
];

PAGES.help = {
  render(main) {
    main.innerHTML = head('Help & FAQ', 'Tap a question to show or hide the answer.') + '<div class="card"><div id="vue-help"></div></div>';
    const items = [...(isAdmin() ? FAQ_ADMIN : FAQ_MEMBER), ...FAQ_COMMON];
    const app = Vue.createApp({ components: { Accordion }, data() { return { items }; }, template: '<accordion :items="items" single></accordion>' });
    app.mount('#vue-help');
    state.cleanup = () => app.unmount();
  },
};

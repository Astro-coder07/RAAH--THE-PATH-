// Callback directory. Lists only organisations with a recorded agreement (data/partners.json).
document.addEventListener('DOMContentLoaded', async () => {
  const card = document.querySelector('[data-screen="nearby"] .card');
  card.insertAdjacentHTML('beforeend', `<h3>Ask for a callback</h3>
    <p class="note">You contact them; RAAH sends nothing. An email or call may show in your history, so use a phone and account only you can open. In danger, call 112.</p>
    <div id="partnerList" class="resource-list" aria-live="polite"></div>`);
  const box = card.querySelector('#partnerList');
  let list = [];
  try { list = await (await fetch('data/partners.json')).json(); } catch {}
  const ok = list.filter((p) => p.name && p.agreed_on && (p.phone || p.email));
  if (!ok.length) {
    box.innerHTML = '<p class="muted">No organisation has joined yet. Call <a href="tel:181">181</a> (Women Helpline) or <a href="tel:15100">15100</a> (legal aid).</p>';
    return;
  }
  const add = (parent, tag, text) => parent.appendChild(Object.assign(document.createElement(tag), { textContent: text }));
  ok.forEach((p) => {
    const item = add(box, 'article', '');
    item.className = 'resource-item';
    add(item, 'h3', p.name);
    add(item, 'p', [p.type, p.city, p.hours].filter(Boolean).join(' · '));
    add(item, 'p', `Agreed to be listed on ${p.agreed_on}`).className = 'verified-tag';
    const actions = add(item, 'div', '');
    actions.className = 'resource-actions';
    const link = (text, href) => Object.assign(add(actions, 'a', text), { href, className: 'chip-link' });
    if (p.phone) link(`Call ${p.phone}`, `tel:${p.phone}`);
    if (p.email) link('Email for a callback', `mailto:${p.email}?subject=${encodeURIComponent('Callback request')}&body=${encodeURIComponent('Please contact me. Safe number and time: ')}`);
  });
});

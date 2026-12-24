// Opt-in journey timeline, encrypted on this device with a passphrase (AES-GCM).
(() => {
  const KEY = 'raah_timeline';
  const EVENTS = {
    'Got medical care': 'Ask the hospital about follow-up doses and tests.',
    'Filed FIR': 'Keep your free FIR copy safe. Ask legal aid (15100) about next dates.',
    'Spoke to a lawyer': 'Note the next date they gave you.',
    'Spoke to a counsellor': 'Book another session if it helped.',
    'Contacted a support centre': 'Call again if nobody followed up.',
    'Other step': ''
  };
  let key, salt, items = [];
  const $ = (id) => document.getElementById(id);
  const b64 = (u) => btoa(String.fromCharCode(...new Uint8Array(u)));
  const bin = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const derive = async (pass) => crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
    await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']),
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  async function save() {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(items)));
    localStorage.setItem(KEY, JSON.stringify({ salt: b64(salt), iv: b64(iv), data: b64(data) }));
  }
  function render() {
    $('tlLock').hidden = !!key;
    $('tlOpen').hidden = !key;
    $('tlList').replaceChildren(...items.map((it) => {
      const li = document.createElement('li');
      li.textContent = `${it.date}: ${it.what}. ${EVENTS[it.what]}`;
      return li;
    }));
  }
  const lock = () => { key = null; items = []; if ($('tlList')) render(); };
  async function unlock() {
    const pass = $('tlPass').value, raw = localStorage.getItem(KEY);
    if (pass.length < 6) return ($('tlMsg').textContent = 'Use at least 6 characters.');
    try {
      const box = raw && JSON.parse(raw);
      salt = box ? bin(box.salt) : crypto.getRandomValues(new Uint8Array(16));
      const k = await derive(pass);
      items = box ? JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bin(box.iv) }, k, bin(box.data)))) : [];
      key = k;
      if (!box) await save();
      $('tlPass').value = $('tlMsg').textContent = '';
      render();
    } catch { $('tlMsg').textContent = 'Could not open. Check your passphrase.'; }
  }
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelector('[data-screen="plan"] .card').insertAdjacentHTML('beforeend', `
      <h3>My journey timeline (optional)</h3>
      <div id="tlLock" class="stack-form">
        <p class="muted">Locked with a passphrase and kept on this device. If you forget it, it cannot be recovered.</p>
        <input id="tlPass" type="password" placeholder="Passphrase (6+ characters)" aria-label="Passphrase" autocomplete="off">
        <button type="button" class="secondary-btn" id="tlUnlock">Open timeline</button>
        <p id="tlMsg" class="note" role="status"></p>
      </div>
      <div id="tlOpen" class="stack-form" hidden>
        <select id="tlWhat" aria-label="Step">${Object.keys(EVENTS).map((e) => `<option>${e}</option>`).join('')}</select>
        <input id="tlDate" type="date" aria-label="Date">
        <button type="button" class="primary-btn" id="tlAdd">Add to timeline</button>
        <ul id="tlList"></ul>
        <button type="button" class="secondary-btn" id="tlExport">Download summary (not locked)</button>
        <button type="button" class="secondary-btn" id="tlClose">Lock</button>
      </div>`);
    $('tlUnlock').onclick = unlock;
    $('tlClose').onclick = lock;
    $('tlAdd').onclick = async () => {
      if (!$('tlDate').value) return $('tlDate').focus();
      items.push({ date: $('tlDate').value, what: $('tlWhat').value, added: new Date().toISOString() });
      items.sort((a, b) => a.date.localeCompare(b.date));
      await save();
      render();
    };
    $('tlExport').onclick = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([items.map((i) => `${i.date}  ${i.what}  (recorded ${i.added})`).join('\n')], { type: 'text/plain' }));
      a.download = 'notes.txt';
      a.click();
      URL.revokeObjectURL(a.href);
    };
    $('deleteAllBtn').addEventListener('click', () => { localStorage.removeItem(KEY); lock(); });
    window.addEventListener('pagehide', lock);

    $('filterCategory').closest('.filter-bar').insertAdjacentHTML('beforeend', '<input id="filterText" type="search" placeholder="Search name or area" aria-label="Search centres">');
    const apply = () => {
      const q = $('filterText').value.toLowerCase();
      $('resourcesList').querySelectorAll('.resource-item').forEach((el) => { el.hidden = !el.textContent.toLowerCase().includes(q); });
    };
    $('filterText').oninput = apply;
    new MutationObserver(apply).observe($('resourcesList'), { childList: true });
  });
})();

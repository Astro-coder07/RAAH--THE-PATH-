// Disguise screen, neutral reminders, screen reader support and timeline translations.
document.addEventListener('DOMContentLoaded', () => {
  const $ = (id) => document.getElementById(id);
  const shell = document.querySelector('.app-shell'), title = document.title;

  // Disguise: a plain shopping list. Press its heading 3 times to return.
  document.body.insertAdjacentHTML('beforeend', `<div id="decoy" hidden style="min-height:100vh;padding:24px;background:#fff;color:#222">
    <h1><button type="button" id="decoyBack" style="all:unset">Shopping list</button></h1>
    <ul><li>Milk</li><li>Bread</li><li>Rice</li><li>Tomatoes</li><li>Soap</li></ul></div>`);
  const disguise = (on) => {
    if (on) { window.dispatchEvent(new Event('pagehide')); $('intakeForm').reset(); $('infoDialog').close(); }
    shell.hidden = on;
    shell.style.display = on ? 'none' : '';
    $('decoy').hidden = !on;
    document.title = on ? 'Shopping list' : title;
    try { on ? sessionStorage.setItem('view', '1') : sessionStorage.removeItem('view'); } catch {}
  };
  document.querySelector('.guide-tools').insertAdjacentHTML('beforeend', '<button type="button" id="hideBtn">Hide screen</button>');
  $('hideBtn').onclick = () => disguise(true);
  let taps = 0, timer;
  $('decoyBack').onclick = () => {
    clearTimeout(timer);
    timer = setTimeout(() => { taps = 0; }, 1500);
    if (++taps === 3) { taps = 0; disguise(false); }
  };
  try { if (sessionStorage.getItem('view')) disguise(true); } catch {}

  // Reminder: a calendar file with a neutral title. The app sends no notifications.
  $('tlClose').insertAdjacentHTML('beforebegin', `<label>Follow-up date <input id="remDate" type="date"></label>
    <button type="button" class="secondary-btn" id="remBtn">Add to calendar as "Appointment"</button>`);
  $('remBtn').onclick = () => {
    const d = $('remDate').value.replaceAll('-', '');
    if (!d) return $('remDate').focus();
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//notes//EN', 'BEGIN:VEVENT', `UID:${Date.now()}@local`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART;VALUE=DATE:${d}`, 'SUMMARY:Appointment', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    a.download = 'appointment.ics';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  // Screen readers: move focus to each new screen and mark the current tab.
  $('resourcesList').setAttribute('aria-live', 'polite');
  const screens = new MutationObserver((list) => list.forEach(({ target }) => {
    if (!target.classList.contains('active')) return;
    const head = target.querySelector('h2');
    if (head) { head.tabIndex = -1; head.focus({ preventScroll: true }); }
    document.querySelectorAll('.nav-item').forEach((n) => n.classList.contains('active') ? n.setAttribute('aria-current', 'page') : n.removeAttribute('aria-current'));
  }));
  document.querySelectorAll('.screen').forEach((s) => screens.observe(s, { attributeFilter: ['class'] }));

  // Order: timeline heading, open, add, lock, search.
  const T = {
    en: ['My journey timeline (optional)', 'Open timeline', 'Add to timeline', 'Lock', 'Search name or area'],
    hi: ['मेरी यात्रा की समयरेखा (वैकल्पिक)', 'समयरेखा खोलें', 'समयरेखा में जोड़ें', 'लॉक करें', 'नाम या इलाका खोजें'],
    bn: ['আমার যাত্রার সময়রেখা (ঐচ্ছিক)', 'সময়রেখা খুলুন', 'সময়রেখায় যোগ করুন', 'লক করুন', 'নাম বা এলাকা খুঁজুন'],
    mr: ['माझ्या प्रवासाची कालरेषा (ऐच्छिक)', 'कालरेषा उघडा', 'कालरेषेत जोडा', 'लॉक करा', 'नाव किंवा भाग शोधा'],
    te: ['నా ప్రయాణ కాలక్రమం (ఐచ్ఛికం)', 'కాలక్రమం తెరవండి', 'కాలక్రమంలో చేర్చండి', 'లాక్ చేయండి', 'పేరు లేదా ప్రాంతం వెతకండి'],
    ta: ['எனது பயணக் காலவரிசை (விருப்பம்)', 'காலவரிசையைத் திற', 'காலவரிசையில் சேர்', 'பூட்டு', 'பெயர் அல்லது பகுதியைத் தேடு'],
    gu: ['મારી સફરની સમયરેખા (વૈકલ્પિક)', 'સમયરેખા ખોલો', 'સમયરેખામાં ઉમેરો', 'લૉક કરો', 'નામ કે વિસ્તાર શોધો'],
    ur: ['میرے سفر کی ٹائم لائن (اختیاری)', 'ٹائم لائن کھولیں', 'ٹائم لائن میں شامل کریں', 'لاک کریں', 'نام یا علاقہ تلاش کریں'],
    kn: ['ನನ್ನ ಪಯಣದ ಕಾಲರೇಖೆ (ಐಚ್ಛಿಕ)', 'ಕಾಲರೇಖೆ ತೆರೆಯಿರಿ', 'ಕಾಲರೇಖೆಗೆ ಸೇರಿಸಿ', 'ಲಾಕ್ ಮಾಡಿ', 'ಹೆಸರು ಅಥವಾ ಪ್ರದೇಶ ಹುಡುಕಿ']
  };
  document.querySelector('[data-lang]').addEventListener('change', (e) => {
    const t = T[e.target.value] || T.en;
    [$('tlLock').parentElement.querySelector('h3'), $('tlUnlock'), $('tlAdd'), $('tlClose')].forEach((el, i) => { el.textContent = t[i]; });
    $('filterText').placeholder = t[4];
  });
});

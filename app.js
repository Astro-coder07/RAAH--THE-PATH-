(() => {
  const STORAGE_KEYS = {
    OPT_IN: 'raah_opt_in',
    PLAN: 'raah_plan_items',
  };

  const state = {
    screen: 'home',
    history: [],
    intake: {
      dangerNow: 'no',
      medicalUrgent: 'no',
      under18: 'no',
      city: 'New Delhi',
      situation: ''
    },
    resources: [],
    roadmap: [],
    planItems: []
  };

  // --- Helpers ---
  function getSupabaseConfig() {
    const c = window.RAAH_CONFIG || {};
    const url = (c.SUPABASE_URL || '').replace(/\/$/, ''), key = c.SUPABASE_ANON_KEY || '';
    return { url, key, configured: Boolean(url && key) };
  }
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

  function stripPII(text) {
    if (!text) return '';
    return text
      .replace(/\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, '[email removed]')
      .replace(/(?:\+?\d[\d\s-]{7,}\d)/g, '[phone removed]');
  }

  function quickExit() {
    window.location.replace(window.RAAH_CONFIG?.QUICK_EXIT_URL || 'https://www.google.com');
  }

  // --- Navigation ---
  function navigate(targetScreen, pushHistory = true) {
    if (pushHistory && state.screen !== targetScreen) {
      state.history.push(state.screen);
    }
    state.screen = targetScreen;
    window.scrollTo(0, 0);

    document.querySelectorAll('.screen').forEach((el) => {
      el.classList.toggle('active', el.dataset.screen === targetScreen);
    });

    const navMap = { home: 'home', intake: 'intake', safety: 'intake', roadmap: 'intake', nearby: 'nearby', plan: 'plan' };
    const activeTab = navMap[targetScreen] || 'home';
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.nav === activeTab);
    });

    if (targetScreen === 'nearby') renderResources();
    if (targetScreen === 'plan') renderPlan();
  }

  // --- Data Loading (Supabase with local vetted fallback) ---
  async function loadResources() {
    const sb = getSupabaseConfig();
    const badge = document.getElementById('connectionBadge');

    if (sb.configured) {
      try {
        const res = await fetch(
          `${sb.url}/rest/v1/resources?select=*,sources(url,fetched_at)&order=city.asc`,
          {
            headers: {
              apikey: sb.key,
              Authorization: `Bearer ${sb.key}`
            }
          }
        );
        if (res.ok) {
          const rows = await res.json();
          if (Array.isArray(rows) && rows.length > 0) {
            state.resources = rows.map((r) => ({
              ...r,
              source_url: r.sources?.[0]?.url || r.source_url || 'https://112.gov.in/'
            }));
            badge.textContent = 'Supabase Connected';
            badge.classList.add('connected');
            return;
          }
        }
      } catch (err) {
        console.warn('Supabase fetch failed, falling back to local vetted data:', err);
      }
    }

    badge.textContent = 'Offline / Local Data';
    badge.classList.remove('connected');
    try {
      const localRes = await fetch('data/resources.json');
      state.resources = await localRes.json();
    } catch {
      state.resources = [];
    }
  }

  function renderResources() {
    const city = document.getElementById('filterCity').value;
    const cat = document.getElementById('filterCategory').value;
    const container = document.getElementById('resourcesList');

    const filtered = state.resources.filter((r) => {
      const cityMatch = city === 'ALL' || r.city === city || r.city.startsWith('All India');
      const catMatch = cat === 'ALL' || r.category === cat;
      return cityMatch && catMatch;
    });

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="alert-banner urgent">
          No centres matched that filter. Call <strong>112</strong> (Emergency) or <strong>181</strong> (Women Helpline) 24×7.
        </div>`;
      return;
    }

    container.innerHTML = filtered
      .map((r) => {
        const mapsQuery = encodeURIComponent(`${esc(r.name)}, ${esc(r.address)}`);
        const langs = Array.isArray(r.languages) ? r.languages.join(', ') : 'Hindi, English';
        return `
          <article class="resource-item">
            <span class="roadmap-cat">${esc(r.category)} · ${esc(r.city)}</span>
            <h3>${esc(r.name)}</h3>
            <p>${esc(r.address)}<br/><strong>Hours:</strong> ${esc(r.hours)} · <strong>Languages:</strong> ${langs}</p>
            <div class="verified-tag">${r.verified_at ? `Listed as checked: ${esc(r.verified_at)}` : 'Not yet verified'} · call to confirm</div>
            <div class="resource-actions">
              <a class="chip-link" href="tel:${esc(r.phone)}">Call ${esc(r.phone)}</a>
              <a class="chip-link" href="https://www.google.com/maps/search/?api=1&query=${mapsQuery}" target="_blank" rel="noopener noreferrer">Open in Google Maps</a>
              <a class="chip-link" href="${esc(r.source_url)}" target="_blank" rel="noopener noreferrer">Official Source ↗</a>
            </div>
          </article>`;
      })
      .join('');
  }

  // --- Rule-Based Offline Safety Check (No AI) ---
  function evaluateSafety() {
    const { dangerNow, medicalUrgent, under18 } = state.intake;
    const banner = document.getElementById('safetyAlertBanner');
    const childCard = document.getElementById('childlineCard');

    if (under18 === 'yes') {
      banner.className = 'alert-banner urgent';
      banner.innerHTML = 'Under-18 safety priority: Call <strong>1098 (CHILDLINE)</strong> or <strong>112</strong> immediately. POCSO child-protection protocols apply.';
      childCard.style.order = '-1';
    } else if (dangerNow === 'yes' || medicalUrgent === 'yes') {
      banner.className = 'alert-banner urgent';
      banner.innerHTML = 'Immediate support recommended: Tap <strong>112</strong> for police/ambulance or <strong>181</strong> for 24×7 Women Helpline before anything else.';
      childCard.style.order = '0';
    } else {
      banner.className = 'alert-banner calm';
      banner.innerHTML = 'You indicated you are safe for now. Keep <strong>112</strong> and <strong>181</strong> handy, then view your 5-part support roadmap below.';
      childCard.style.order = '0';
    }
  }

  // Fixed, reviewed text. AI may only change the order.
  const STEPS = {
    safety: ['Safety', 'Get to a safer place', 'Call 112 for police or an ambulance, or 181 for the Women Helpline.', 'https://112.gov.in/'],
    medical: ['Medical', 'Go to any hospital soon', 'Treatment is free and needs no FIR. HIV prevention (PEP) must start within 72 hours.', 'https://mohfw.gov.in/'],
    legal: ['Legal', 'Get free legal help', 'Call 15100 (India) or 1516 (Delhi). You can file a Zero FIR at any police station.', 'https://nalsa.gov.in/'],
    counselling: ['Counselling', 'Talk to someone', 'Call 181, or the National Commission for Women on 7827170170.', 'https://www.ncw.gov.in/'],
    support: ['Support', 'Find a centre or a trusted person', 'See Nearby for centres. Under 18: call 1098.', 'https://wcd.nic.in/']
  };

  async function buildRoadmap() {
    const note = document.getElementById('roadmapSourceNote');
    const loading = document.getElementById('roadmapLoading');
    const i = state.intake, sb = getSupabaseConfig();
    let order = ['safety', 'medical', 'legal', 'counselling', 'support'];
    if (i.under18 === 'yes') order = ['safety', 'support', 'medical', 'legal', 'counselling'];
    const show = (list) => {
      state.roadmap = list.map((id) => {
        const [category, title, detail, source_url] = STEPS[id];
        return { category, title, detail, source_url };
      });
      renderRoadmap();
    };
    show(order);
    note.textContent = 'Standard steps. Each links to an official site.';
    if (!i.aiConsent || !i.situation.trim() || !sb.configured) return;
    loading.classList.remove('hidden');
    try {
      const res = await fetch(`${sb.url}/functions/v1/roadmap`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sb.key}` },
        body: JSON.stringify({ under18: i.under18 === 'yes', situation: stripPII(i.situation) }),
        signal: AbortSignal.timeout(8000)
      });
      const got = (await res.json()).order;
      if (res.ok && Array.isArray(got) && got.length === 5 && order.every((id) => got.includes(id))) {
        show(got);
        note.textContent = 'Steps ordered for your note. The wording is fixed, not written by AI.';
      }
    } catch { /* keep standard order */ }
    loading.classList.add('hidden');
  }

  function renderRoadmap() {
    const container = document.getElementById('roadmapContainer');
    container.innerHTML = state.roadmap
      .map(
        (step) => `
        <article class="roadmap-item">
          <span class="roadmap-cat">${esc(step.category)}</span>
          <h3>${esc(step.title)}</h3>
          <p>${esc(step.detail)}</p>
          <a class="source-link" href="${esc(step.source_url)}" target="_blank" rel="noopener noreferrer">Official Source ↗</a>
        </article>`
      )
      .join('');
  }

  // --- My Plan (Opt-In Local Storage) ---
  function loadPlanFromStorage() {
    const optIn = localStorage.getItem(STORAGE_KEYS.OPT_IN) === 'true';
    document.getElementById('optInStorage').checked = optIn;
    if (optIn) {
      try {
        state.planItems = JSON.parse(localStorage.getItem(STORAGE_KEYS.PLAN) || '[]');
      } catch {
        state.planItems = [];
      }
    }
  }

  function persistPlanIfOptedIn() {
    const optIn = document.getElementById('optInStorage').checked;
    localStorage.setItem(STORAGE_KEYS.OPT_IN, String(optIn));
    if (optIn) {
      localStorage.setItem(STORAGE_KEYS.PLAN, JSON.stringify(state.planItems));
    } else {
      localStorage.removeItem(STORAGE_KEYS.PLAN);
    }
  }

  function renderPlan() {
    const container = document.getElementById('planChecklist');
    if (state.planItems.length === 0) {
      container.innerHTML = '<p class="muted">No steps added yet. Complete the guided path and click <em>Add Steps to My Plan</em>.</p>';
      return;
    }

    container.innerHTML = state.planItems
      .map(
        (item, idx) => `
        <label class="check-item">
          <input type="checkbox" data-plan-idx="${idx}" ${item.done ? 'checked' : ''} />
          <span><strong>${esc(item.category)}:</strong> ${esc(item.title)}${item.doneAt ? `<small>Done on ${esc(item.doneAt)}</small>` : ''}</span>
        </label>`
      )
      .join('');

    container.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
      cb.addEventListener('change', (e) => {
        const i = Number(e.target.dataset.planIdx);
        state.planItems[i].done = e.target.checked;
        state.planItems[i].doneAt = e.target.checked ? new Date().toLocaleDateString('en-IN') : '';
        persistPlanIfOptedIn();
        renderPlan();
      });
    });
  }

  // --- Event Wiring ---
  function init() {
    loadPlanFromStorage();
    loadResources();
    localStorage.removeItem('raah_sb_url');
    localStorage.removeItem('raah_sb_key');
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

    document.querySelector('[data-lang]').addEventListener('change', (e) => {
      const lang = e.target.value;
      document.querySelectorAll('[data-hi]').forEach((el, i) => {
        el.dataset.en ??= el.innerHTML;
        el.innerHTML = lang === 'en' ? el.dataset.en : lang === 'hi' ? el.dataset.hi : EXTRA[lang].g[i];
      });
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
      dict = lang === 'en' ? null : lang === 'hi' ? HI : Object.fromEntries(KEYS.map((k, i) => [k, EXTRA[lang].u[i]]));
      translate(document.body);
    });
    document.querySelector('[data-size]').addEventListener('click', () => document.documentElement.classList.toggle('big'));


    // Quick Exit
    document.getElementById('quickExitBtn').addEventListener('click', quickExit);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') quickExit();
    });

    // Back button
    document.getElementById('backBtn').addEventListener('click', () => {
      const prev = state.history.pop();
      if (prev) navigate(prev, false);
    });

    // Info modal
    const dialog = document.getElementById('infoDialog');
    document.getElementById('infoBtn').addEventListener('click', () => dialog.showModal());
    document.getElementById('closeInfoBtn').addEventListener('click', () => dialog.close());

    // Navigation buttons
    document.querySelectorAll('[data-nav]').forEach((el) => {
      el.addEventListener('click', () => navigate(el.dataset.nav));
    });

    // Home SOS & Guided Path
    document.getElementById('sosButton').addEventListener('click', () => {
      state.intake.dangerNow = 'yes';
      evaluateSafety();
      navigate('safety');
    });
    document.getElementById('startGuidedBtn').addEventListener('click', () => navigate('intake'));

    // Intake form
    document.getElementById('intakeForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      state.intake = {
        dangerNow: fd.get('dangerNow'),
        medicalUrgent: fd.get('medicalUrgent'),
        under18: fd.get('under18'),
        city: fd.get('city'),
        situation: fd.get('situation') || '',
        aiConsent: fd.get('aiConsent') === 'on'
      };
      document.getElementById('filterCity').value = state.intake.city;
      evaluateSafety();
      navigate('safety');
    });

    // Roadmap
    document.getElementById('generateRoadmapBtn').addEventListener('click', () => {
      navigate('roadmap');
      buildRoadmap();
    });

    document.getElementById('saveRoadmapToPlanBtn').addEventListener('click', () => {
      state.planItems = state.roadmap.map((s) => ({
        category: s.category,
        title: s.title,
        done: false
      }));
      persistPlanIfOptedIn();
      navigate('plan');
    });

    // Nearby filters
    document.getElementById('filterCity').addEventListener('change', renderResources);
    document.getElementById('filterCategory').addEventListener('change', renderResources);

    // My Plan actions
    document.getElementById('optInStorage').addEventListener('change', persistPlanIfOptedIn);
    document.getElementById('exportPdfBtn').addEventListener('click', () => window.print());
    document.getElementById('deleteAllBtn').addEventListener('click', () => {
      state.planItems = [];
      localStorage.removeItem(STORAGE_KEYS.PLAN);
      localStorage.removeItem(STORAGE_KEYS.OPT_IN);
      document.getElementById('optInStorage').checked = false;
      renderPlan();
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();

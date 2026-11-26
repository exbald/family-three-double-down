(() => {
  const $ = s => document.querySelector(s);
  const SEATS = 8;
  const pad = n => String(n).padStart(2, '0');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const LIME = '#C6F53F', CYAN = '#57E6E6', ORANGE = '#F08A2E', STEEL = '#8B98A8', VIOLET = '#B48AEE', RED = '#FF5D5D', BG = '#0B0F14';

  const CAT = {
    main:     { c: LIME,   label: 'Main' },
    side:     { c: CYAN,   label: 'Side' },
    bread:    { c: ORANGE, label: 'Bread' },
    dessert:  { c: VIOLET, label: 'Dessert' },
    stovetop: { c: STEEL,  label: 'Stovetop' },
  };
  // Oven racks = colour-coded lanes. Bottom gets the bird (lime), middle cyan, top orange.
  const RACKS = [
    { key: 'top',   name: 'TOP',    sub: 'rack 3',  c: ORANGE },
    { key: 'mid',   name: 'MIDDLE', sub: 'rack 2',  c: CYAN },
    { key: 'bot',   name: 'BOTTOM', sub: 'rack 1',  c: LIME },
    { key: 'stove', name: 'STOVE',  sub: 'burners', c: STEEL },
  ];
  const rackName = k => ({ top: 'top rack', mid: 'middle rack', bot: 'bottom rack', stove: 'stovetop' }[k] || 'oven');
  const PREF = { main: ['bot', 'mid', 'top'], dessert: ['top', 'mid', 'bot'], bread: ['top', 'mid', 'bot'], side: ['mid', 'top', 'bot'] };

  // ---------- server sync ----------
  // The board lives on the server (SQLite, behind /api). The page loads it at boot and
  // sends every edit back through the API, so everyone who opens it sees the same board.
  let state = null;            // { dinnerAt, guests: [8 × guest|null], dishes: [...] }
  let syncing = false;         // a write is in flight — don't let a refresh overwrite it
  let gen = 0;                 // bumped on every write, so a refresh that started earlier is dropped

  async function api(method, path, body) {
    const opts = { method, headers: {} };
    if (body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    const res = await fetch(path, opts);
    let data = null;
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) throw new Error((data && data.error) || `Request failed (${res.status})`);
    return data;
  }
  const seatsOf = list => { const arr = Array(SEATS).fill(null); (list || []).forEach(g => { if (g && g.seat >= 0 && g.seat < SEATS) arr[g.seat] = g; }); return arr; };
  function applyState(s) { while (s.guests.length < SEATS) s.guests.push(null); state = s; return s; }
  async function loadState() { return applyState(await api('GET', 'api/state')); }
  // Run one edit: the UI is updated straight away, the server is told, and on failure we
  // reload the board from the server so the page shows what is really saved.
  async function mutate(fn) {
    syncing = true; gen++;
    try { return await fn(); }
    catch (err) {
      toast(err.message || 'Could not save — try again.');
      try { await loadState(); renderAll(); } catch (e) {}
    } finally { syncing = false; }
  }
  // Pick up other people's edits every few seconds (and when the tab comes back).
  async function refresh() {
    if (syncing || !state) return;
    const g = gen, before = JSON.stringify(state);
    try {
      const s = await api('GET', 'api/state');
      if (g !== gen || syncing) return;          // an edit happened meanwhile — that result wins
      applyState(s);
      if (JSON.stringify(state) !== before) renderAll();
    } catch (e) {}
  }
  const seatOrder = () => state.guests.map(g => g ? g.id : null);

  // ---------- helpers ----------
  const toMin = t => { const [h, m] = (t || '16:00').split(':').map(Number); return h * 60 + (m || 0); };
  const fmt = m => { m = ((m % 1440) + 1440) % 1440; let h = Math.floor(m / 60), mm = m % 60; const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${h}:${pad(mm)} ${ap}`; };
  const fmtAxis = m => { const h = Math.floor(m / 60); return `${h % 12 || 12} ${h >= 12 ? 'PM' : 'AM'}`; };
  const fmtDur = m => m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ' ' + (m % 60) + 'm' : ''}` : `${m}m`;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dinnerMin = () => toMin(state.dinnerAt);
  const nowMin = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes() + n.getSeconds() / 60; };
  const catOf = d => CAT[d.cat] || CAT.side;
  const PRAISE = ['Yum!', 'Chef’s kiss!', 'Looking good!', 'Smells amazing already!', 'Onward!', 'Nice one!'];

  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  function celebrate(n, el) {
    let x = innerWidth / 2, y = innerHeight / 2;
    if (el && el.getBoundingClientRect) { const r = el.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }
    const c = $('#confetti');
    const colors = [LIME, CYAN, ORANGE, VIOLET, '#E6EDF3'];
    for (let i = 0; i < n; i++) {
      const s = document.createElement('span');
      s.className = 'confetti';
      s.style.left = x + 'px'; s.style.top = y + 'px';
      s.style.background = colors[i % colors.length];
      const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 150;
      s.style.setProperty('--dx', Math.cos(a) * d + 'px');
      s.style.setProperty('--dy', Math.sin(a) * d - 90 + 'px');
      s.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
      s.style.animationDelay = (Math.random() * 80) + 'ms';
      c.appendChild(s);
      setTimeout(() => s.remove(), 1300);
    }
  }
  // Where an element is right now (captured before a re-render replaces it).
  const spotOf = el => { if (!el || !el.getBoundingClientRect) return null; const r = el.getBoundingClientRect(); return { getBoundingClientRect: () => r }; };

  function dateLabel() {
    const now = new Date(); const y = now.getFullYear();
    const first = new Date(y, 10, 1);
    const firstThu = 1 + ((4 - first.getDay() + 7) % 7);
    const tg = new Date(y, 10, firstThu + 21);
    const days = Math.round((tg - new Date(y, now.getMonth(), now.getDate())) / 864e5);
    const nice = tg.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    if (days === 0) return `Happy Thanksgiving · ${nice}`;
    if (days === 1) return `Thanksgiving tomorrow · ${nice}`;
    if (days > 0) return `Thanksgiving in ${days} days · ${nice}`;
    return `Thanksgiving · ${nice}`;
  }

  // ---------- the "now" scanline ----------
  let scan = { mode: 'live', t: null };
  let view = {};
  let curItems = [];
  let tickN = 0;
  const scanT = () => scan.mode === 'sim' ? scan.t : clamp(nowMin(), view.T0 ?? 0, view.T1 ?? 1440);

  function tick() {
    if (!state) return;
    const dm = dinnerMin(); const now = new Date();
    const t = new Date(now); t.setHours(Math.floor(dm / 60), dm % 60, 0, 0);
    const diff = Math.floor((t - now) / 1000);
    const el = $('#countdown'), lb = $('#cdLabel');
    if (diff <= 0) { lb.textContent = 'CARVE TIME'; el.textContent = fmt(dm); }
    else {
      lb.textContent = 'CARVE IN';
      el.textContent = pad(Math.floor(diff / 3600)) + ':' + pad(Math.floor(diff % 3600 / 60)) + ':' + pad(diff % 60);
    }
    if (scan.mode === 'live') { renderScan(); if (++tickN % 10 === 0) renderPlot(); }
  }

  function renderAll() { renderSeats(); renderMenu(); renderChart(); tick(); }

  // ---------- seating ----------
  let selected = -1;
  function renderSeats() {
    const t = $('#table');
    t.querySelectorAll('.seat').forEach(e => e.remove());
    state.guests.forEach((g, i) => {
      const a = (-90 + i * (360 / SEATS)) * Math.PI / 180;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'seat' + (g ? '' : ' empty') + (i === selected ? ' selected' : '');
      b.dataset.i = i;
      b.style.left = (50 + Math.cos(a) * 37) + '%';
      b.style.top = (50 + Math.sin(a) * 37) + '%';
      b.innerHTML = g
        ? `<span class="seat-name">${esc(g.name)}</span><span class="seat-note">${esc(g.note || '')}</span>`
        : `<span class="seat-name">Open</span><span class="seat-note">seat</span>`;
      t.appendChild(b);
    });
    const filled = state.guests.filter(Boolean).length;
    $('#giantNum').textContent = filled;
    const hint = $('#seatHint'), rm = $('#removeGuestBtn');
    if (selected >= 0 && state.guests[selected]) {
      const g = state.guests[selected];
      hint.textContent = `${g.name} picked — tap another seat to swap.`;
      rm.hidden = false; rm.textContent = `Remove ${g.name.split(' ')[0]}`;
    } else {
      hint.textContent = filled === SEATS ? 'Tap two seats to swap them.' : 'Tap two seats to swap, or add a guest to an open seat.';
      rm.hidden = true;
    }
    $('#tableDinner').textContent = fmt(dinnerMin());
  }

  $('#table').addEventListener('click', e => {
    const s = e.target.closest('.seat'); if (!s || !state) return;
    const i = +s.dataset.i;
    if (selected < 0) {
      if (!state.guests[i]) { toast('That seat is open — use “Add guest” to fill it.'); return; }
      selected = i; renderSeats(); return;
    }
    if (selected === i) { selected = -1; renderSeats(); return; }
    const from = selected, at = spotOf(s);
    const a = state.guests[from], b = state.guests[i];
    selected = -1;
    [state.guests[from], state.guests[i]] = [state.guests[i], state.guests[from]];
    renderSeats();
    mutate(async () => {
      state.guests = seatsOf(await api('PUT', 'api/seats', { seats: seatOrder() }));
      renderSeats();
      celebrate(26, at);
      toast(a && b ? `Swapped! ${a.name} ⇄ ${b.name}` : `Moved ${a.name} to a new seat`);
    });
  });

  $('#shuffleBtn').addEventListener('click', e => {
    if (!state) return;
    const btn = e.currentTarget;
    const order = seatOrder();
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const byId = new Map(state.guests.filter(Boolean).map(g => [g.id, g]));
    state.guests = order.map(id => id === null ? null : byId.get(id));
    selected = -1; renderSeats();
    mutate(async () => {
      state.guests = seatsOf(await api('PUT', 'api/seats', { seats: order }));
      renderSeats();
      celebrate(34, btn); toast('Seats shuffled — new neighbours!');
    });
  });

  $('#addGuestToggle').addEventListener('click', () => {
    const f = $('#guestForm'); f.hidden = !f.hidden;
    if (!f.hidden) f.querySelector('input').focus();
  });

  $('#guestForm').addEventListener('submit', e => {
    e.preventDefault();
    if (!state) return;
    const form = e.target, fd = new FormData(form);
    const name = (fd.get('name') || '').toString().trim();
    if (!name) return;
    const note = (fd.get('note') || '').toString().trim();
    if (!state.guests.includes(null)) { toast('Table is full — all 8 seats are taken.'); return; }
    mutate(async () => {
      const g = await api('POST', 'api/guests', { name, note });
      state.guests[g.seat] = g; while (state.guests.length < SEATS) state.guests.push(null);
      renderSeats(); form.reset(); form.hidden = true;
      celebrate(24, document.querySelector(`.seat[data-i="${g.seat}"]`));
      toast(`${name} has a seat!`);
    });
  });

  $('#removeGuestBtn').addEventListener('click', () => {
    if (selected < 0 || !state) return;
    const g = state.guests[selected];
    if (!g) return;
    state.guests[selected] = null; selected = -1;
    renderSeats();
    mutate(async () => {
      await api('DELETE', `api/guests/${g.id}`);
      toast(`${g.name} left the table — seat is open.`);
    });
  });

  // ---------- menu ----------
  const CAT_ORDER = { main: 0, side: 1, bread: 2, dessert: 3, stovetop: 4 };
  function renderMenu() {
    const grid = $('#dishGrid'); grid.innerHTML = '';
    const items = chain();
    const sorted = [...state.dishes].sort((a, b) => (CAT_ORDER[a.cat] ?? 3) - (CAT_ORDER[b.cat] ?? 3));
    sorted.forEach(d => {
      const el = document.createElement('article');
      el.className = 'dish' + (d.done ? ' done' : '');
      const it = items.find(x => x.id === d.id);
      let meta = [d.cook || 'someone'];
      if (d.oven > 0) {
        if (d.temp) meta.push(d.temp + '°');
        meta.push(fmtDur(d.oven));
        if (d.cat !== 'stovetop' && it) meta.push(rackName(it.rack));
        if (it && it.early) meta.push(`out ${it.early}m early`);
      } else meta.push('no cook');
      el.innerHTML = `<div class="dish-emoji">${d.emoji}</div><h3>${esc(d.name)}</h3>
        <p class="dish-meta"><i class="dot" style="background:${catOf(d).c}"></i>${esc(meta.join(' · '))}</p>
        <button class="dish-check" type="button" data-act="toggle" data-id="${d.id}" aria-label="Mark ${esc(d.name)} done">✓</button>
        <button class="dish-x" type="button" data-act="remove" data-id="${d.id}" aria-label="Remove ${esc(d.name)}">×</button>`;
      grid.appendChild(el);
    });
    const done = state.dishes.filter(d => d.done).length;
    $('#menuCount').textContent = `${state.dishes.length} dishes · ${done} done`;
  }

  function toggleDish(id, srcEl) {
    const d = state.dishes.find(x => x.id === id); if (!d) return;
    const at = spotOf(srcEl);
    d.done = !d.done; renderMenu(); renderPlot();
    mutate(async () => {
      Object.assign(d, await api('PUT', `api/dishes/${id}`, { done: d.done }));
      if (!d.done) { toast(`${d.name} is back on the plan.`); return; }
      if (state.dishes.every(x => x.done)) { celebrate(80, at); toast('Everything’s ready — gobble gobble! 🦃'); }
      else { celebrate(14, at); toast(PRAISE[Math.floor(Math.random() * PRAISE.length)]); }
    });
  }

  $('#dishGrid').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !state) return;
    const id = Number(b.dataset.id);
    if (b.dataset.act === 'toggle') return toggleDish(id, b);
    if (b.dataset.act === 'remove') {
      const d = state.dishes.find(x => x.id === id); if (!d) return;
      state.dishes = state.dishes.filter(x => x.id !== id);
      renderMenu(); renderChart(); toast(`Removed ${d.name}.`);
      mutate(() => api('DELETE', `api/dishes/${id}`));
    }
  });

  $('#dishForm').addEventListener('submit', e => {
    e.preventDefault();
    if (!state) return;
    const form = e.target, fd = new FormData(form);
    const name = (fd.get('name') || '').toString().trim(); if (!name) return;
    const cat = (fd.get('cat') || 'side').toString();
    const oven = clamp(parseInt(fd.get('oven'), 10) || 0, 0, 600);
    const temp = oven > 0 && cat !== 'stovetop' ? (clamp(parseInt(fd.get('temp'), 10) || 0, 150, 550) || (cat === 'main' ? 325 : 350)) : null;
    const rest = clamp(parseInt(fd.get('rest'), 10) || 0, 0, 240);
    const rack = (fd.get('rack') || 'auto').toString();
    const btn = form.querySelector('button[type=submit]');
    mutate(async () => {
      const d = await api('POST', 'api/dishes', { emoji: (fd.get('emoji') || '🍽️').toString(), name, cat, cook: (fd.get('cook') || '').toString().trim(), oven, temp, rest, rack, done: false });
      state.dishes.push(d);
      renderMenu(); renderChart(); form.reset();
      celebrate(20, btn);
      const it = chain().find(x => x.id === d.id);
      toast(`${name} added${it ? ` — ${it.rack === 'stove' ? 'stovetop' : rackName(it.rack)}, out by ${fmt(it.out)}` : ''}!`);
    });
  });

  // ---------- auto-chain: every dish walks backwards from dinner ----------
  function chain() {
    const dm = dinnerMin();
    const PR = { main: 0, dessert: 1, side: 2, bread: 3, stovetop: 4 };
    const items = state.dishes.filter(d => d.oven > 0).map(d => {
      const out = dm - (d.rest || 0);
      return { ...d, out, in: out - d.oven, early: 0, lane: d.rack || 'auto', rack: null, subMode: false, sub: 0 };
    });
    items.sort((a, b) => (PR[a.cat] ?? 3) - (PR[b.cat] ?? 3) || b.oven - a.oven);
    const lanes = {};
    const hit = (arr, i, o) => arr.some(([a, b]) => i < b && a < o);
    for (const it of items) {
      if (it.cat === 'stovetop') { it.rack = 'stove'; (lanes.stove = lanes.stove || []).push([it.in, it.out]); continue; }
      const prefs = it.lane !== 'auto'
        ? [it.lane, ...['top', 'mid', 'bot'].filter(k => k !== it.lane)]
        : (PREF[it.cat] || PREF.side);
      let ok = false;
      for (const r of prefs) if (!hit(lanes[r] || [], it.in, it.out)) { it.rack = r; ok = true; break; }
      if (!ok) {
        // every rack is busy: slide it earlier on the rack that needs the smallest nudge
        let best = null;
        for (const r of prefs) {
          const arr = lanes[r] || [];
          const cands = [0, ...arr.filter(([a]) => a < it.out).map(([a]) => it.out - a)].filter(s => s <= it.in).sort((x, y) => x - y);
          for (const s of cands) if (!hit(arr, it.in - s, it.out - s)) { if (!best || s < best.s) best = { r, s }; break; }
        }
        if (!best) best = { r: prefs[0], s: 0 };
        it.rack = best.r; it.in -= best.s; it.out -= best.s; it.early = best.s;
      }
      (lanes[it.rack] = lanes[it.rack] || []).push([it.in, it.out]);
    }
    // stovetop has several burners: overlapping items get their own sub-row
    for (const r of RACKS) {
      const arr = items.filter(i => i.rack === r.key);
      const overlaps = arr.some((a, i) => arr.some((b, j) => j > i && a.in < b.out && b.in < a.out));
      if (!overlaps) continue;
      const rows = [];
      for (const it of arr) {
        let k = 0;
        while (rows[k] && rows[k].some(([a, b]) => it.in < b && a < it.out)) k++;
        (rows[k] = rows[k] || []).push([it.in, it.out]);
        it.subMode = true; it.sub = k;
      }
    }
    items.sort((a, b) => a.in - b.in);
    return items;
  }

  // ---------- oven gantt ----------
  const svg = $('#chart'), plot = $('#plot'), scanG = $('#scan'), tip = $('#tooltip'), wrap = $('#chartWrap');

  function computeView(items) {
    const dm = dinnerMin();
    const firstIn = items.length ? Math.min(...items.map(i => i.in)) : dm - 180;
    const lastOut = items.length ? Math.max(...items.map(i => i.out)) : dm;
    const T0 = Math.floor((firstIn - 20) / 30) * 30;
    const T1 = Math.max(Math.ceil((Math.max(dm, lastOut) + 35) / 30) * 30, T0 + 120);
    const W = 1200, padL = 104, padR = 18, padT = 48, padB = 32, laneH = 56;
    const H = padT + padB + RACKS.length * laneH;
    view = { W, H, T0, T1, padL, padR, padT, padB, laneH, X: t => padL + (t - T0) / (T1 - T0) * (W - padL - padR) };
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  }

  function renderChart() { computeView(chain()); renderPlot(); renderScan(); }

  function renderPlot() {
    if (!state) return;
    curItems = chain();
    const { W, H, T0, T1, padL, padR, padT, padB, laneH, X } = view;
    const dm = dinnerMin();
    const sT = scanT();
    const step = (T1 - T0) > 200 ? 60 : 30;
    let out = '';
    RACKS.forEach((r, i) => {
      const y = padT + i * laneH;
      out += `<rect x="${padL}" y="${y}" width="${W - padL - padR}" height="${laneH}" fill="${i % 2 ? 'rgba(255,255,255,.03)' : 'rgba(255,255,255,.012)'}"/>`;
      out += `<rect x="0" y="${y + 12}" width="4" height="${laneH - 24}" rx="2" fill="${r.c}"/>`;
      out += `<text x="14" y="${y + laneH / 2 - 3}" class="lane-name" style="fill:${r.c}">${r.name}</text>`;
      out += `<text x="14" y="${y + laneH / 2 + 13}" class="lane-sub">${r.sub}</text>`;
      if (i) out += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="var(--line)"/>`;
    });
    for (let t = Math.ceil(T0 / 30) * 30; t <= T1; t += 30) {
      const x = X(t), major = t % step === 0;
      out += `<line x1="${x}" y1="${padT}" x2="${x}" y2="${H - padB}" stroke="var(--line)"${major ? '' : ' stroke-dasharray="2 5"'}/>`;
      if (major) out += `<text x="${x}" y="${H - 10}" text-anchor="middle" class="axis">${fmtAxis(t)}</text>`;
    }
    out += `<line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="var(--line)"/>`;
    const dx = X(dm);
    out += `<line class="carve-line" x1="${dx}" y1="${padT - 2}" x2="${dx}" y2="${H - padB}" stroke="${LIME}" stroke-width="2" stroke-dasharray="6 4"/>`;
    out += `<rect x="${dx - 62}" y="9" width="124" height="24" rx="6" fill="${LIME}"/><text x="${dx}" y="25" text-anchor="middle" class="chip-text">CARVE · ${fmt(dm)}</text>`;

    curItems.forEach(it => {
      const li = Math.max(0, RACKS.findIndex(r => r.key === it.rack));
      const r = RACKS[li], laneY = padT + li * laneH;
      const bh = it.subMode ? 18 : 36;
      const by = it.subMode ? laneY + 10 + it.sub * 20 : laneY + (laneH - bh) / 2;
      const x1 = X(it.in), x2 = X(it.out), w = Math.max(x2 - x1, 8);
      const label = `${it.name} · ${fmtDur(it.oven)}${it.temp ? ' · ' + it.temp + '°' : ''}`;
      const late = !it.done && sT > it.in, overdue = late && sT >= it.out;
      const ty = by + bh / 2 + 4.5;
      if (it.done) {
        out += `<rect class="bar" data-id="${it.id}" x="${x1}" y="${by}" width="${w}" height="${bh}" rx="7" fill="${r.c}" opacity=".22"/>`;
        out += `<rect x="${x1 + 1.5}" y="${by + 1.5}" width="${w - 3}" height="${bh - 3}" rx="6" fill="none" stroke="${r.c}" stroke-dasharray="4 4" opacity=".85" pointer-events="none"/>`;
        out += `<path d="M${x1 + 10} ${ty} l4 4 l8 -9" stroke="${r.c}" stroke-width="2.5" fill="none" pointer-events="none"/>`;
      } else {
        out += `<rect class="bar" data-id="${it.id}" x="${x1}" y="${by}" width="${w}" height="${bh}" rx="7" fill="${r.c}"${late ? ` stroke="${RED}" stroke-width="2.5"` : ''}/>`;
        if (sT > it.in) {
          const px = Math.min(X(sT), x2);
          out += `<rect x="${x1}" y="${by}" width="${Math.max(px - x1, 0)}" height="${bh}" rx="7" fill="rgba(11,15,20,.3)" pointer-events="none"/>`;
        }
        if (late) {
          out += `<rect class="late-flag" x="${x1}" y="${by}" width="50" height="${bh}" rx="7" pointer-events="none"/>`;
          out += `<text x="${x1 + 25}" y="${ty}" text-anchor="middle" class="chip-text" pointer-events="none">${overdue ? 'OUT!' : 'LATE'}</text>`;
        }
      }
      const left = x1 + (late ? 58 : it.done ? 28 : 10);
      const tw = label.length * 7.6 + 8;
      if (x2 - left > tw) out += `<text x="${(left + x2) / 2}" y="${ty}" text-anchor="middle" class="bar-label${it.done ? ' dim' : ''}">${esc(label)}</text>`;
      else if (x2 + 10 + tw < W - padR) out += `<text x="${x2 + 10}" y="${ty}" class="bar-label out">${esc(label)}</text>`;
      else out += `<text x="${x1 - 8}" y="${ty}" text-anchor="end" class="bar-label out">${esc(label)}</text>`;
    });
    plot.innerHTML = out;

    const lateN = curItems.filter(i => !i.done && sT > i.in && sT < i.out).length;
    const outN = curItems.filter(i => !i.done && sT >= i.out).length;
    const chip = $('#lateChip');
    if (!lateN && !outN) { chip.className = 'flag-chip ok'; chip.textContent = '✓ ON SCHEDULE'; }
    else { chip.className = 'flag-chip bad'; chip.textContent = `⚠ ${lateN + outN} RUNNING LATE${outN ? ` · ${outN} should be out` : ''}`; }

    $('#legend').innerHTML = RACKS.filter(r => curItems.some(i => i.rack === r.key)).map(r => `<span><i style="background:${r.c}"></i>${r.name}</span>`).join('') +
      `<span><i class="dash"></i>Carve</span><span><i class="line"></i>Now</span><span><i style="background:${RED}"></i>Late</span>`;

    const oven = curItems.filter(i => i.rack !== 'stove');
    const total = oven.reduce((a, i) => a + i.oven, 0);
    const inOven = curItems.filter(i => !i.done && sT > i.in && sT < i.out).length;
    $('#ganttStats').innerHTML = [
      ['OVEN ON', oven.length ? fmt(Math.min(...oven.map(i => i.in))) : '—'],
      ['OVEN TIME', total ? fmtDur(total) : '—'],
      ['IN OVEN NOW', inOven],
      ['DONE', `${state.dishes.filter(d => d.done).length}/${state.dishes.length}`],
    ].map(([l, v]) => `<span>${l} <b>${v}</b></span>`).join('');
    $('#dinnerInput').value = state.dinnerAt;
  }

  function renderScan() {
    if (!view.W) return;
    const { W, H, T0, T1, padL, padR, padT, padB, X } = view;
    const real = nowMin();
    const live = scan.mode !== 'sim';
    const t = live ? clamp(real, T0, T1) : scan.t;
    const x = X(t);
    const label = (live && real < T0 ? '◂ ' : '') + fmt(Math.floor(live ? real : t)) + (live && real > T1 ? ' ▸' : '');
    const cw = label.length * 7.4 + 24;
    const cx = clamp(x, padL + cw / 2, W - padR - cw / 2);
    scanG.setAttribute('transform', `translate(${x.toFixed(1)},0)`);
    scanG.innerHTML = `
      <rect x="-9" y="${padT - 10}" width="18" height="${H - padT - padB + 10}" fill="url(#scanGlow)" pointer-events="none"/>
      <line x1="0" y1="${padT - 10}" x2="0" y2="${H - padB}" class="scan-line" pointer-events="none"/>
      <g transform="translate(${(cx - x).toFixed(1)},0)" pointer-events="none">
        <rect x="${-cw / 2}" y="4" width="${cw}" height="26" rx="7" class="scan-chip"/>
        <path d="M-7 30 L7 30 L0 38 Z" class="scan-chip"/>
        <text x="0" y="22" text-anchor="middle" class="chip-text">${label}</text>
      </g>
      <rect class="scan-hit" x="-18" y="0" width="36" height="${H}" fill="transparent" tabindex="0" role="slider" aria-label="Now — drag to scrub time" aria-valuemin="${T0}" aria-valuemax="${T1}" aria-valuenow="${Math.round(t)}" aria-valuetext="${fmt(Math.floor(t))}"/>`;
  }

  // drag / scrub
  let dragging = false;
  function scrubTo(e) {
    const r = svg.getBoundingClientRect();
    const xv = (e.clientX - r.left) / r.width * view.W;
    let t = view.T0 + (xv - view.padL) / (view.W - view.padL - view.padR) * (view.T1 - view.T0);
    scan = { mode: 'sim', t: clamp(Math.round(t / 5) * 5, view.T0, view.T1) };
    $('#liveBtn').hidden = false;
    renderScan(); renderPlot();
  }
  svg.addEventListener('pointerdown', e => {
    if (!e.target.closest || !e.target.closest('.scan-hit')) return;
    dragging = true; e.preventDefault();
    try { svg.setPointerCapture(e.pointerId); } catch (err) {}
    scrubTo(e);
  });
  svg.addEventListener('pointermove', e => { if (dragging) scrubTo(e); });
  const endDrag = e => { if (!dragging) return; dragging = false; try { svg.releasePointerCapture(e.pointerId); } catch (err) {} };
  svg.addEventListener('pointerup', endDrag);
  svg.addEventListener('pointercancel', endDrag);
  svg.addEventListener('dblclick', e => { if (e.target.closest && e.target.closest('.scan-hit')) goLive(); });
  svg.addEventListener('keydown', e => {
    if (!e.target.closest || !e.target.closest('.scan-hit')) return;
    const step = e.key === 'ArrowRight' ? 5 : e.key === 'ArrowLeft' ? -5 : 0;
    if (!step) return;
    e.preventDefault();
    scan = { mode: 'sim', t: clamp((scan.mode === 'sim' ? scan.t : scanT()) + step, view.T0, view.T1) };
    $('#liveBtn').hidden = false; renderScan(); renderPlot();
  });
  function goLive() { scan = { mode: 'live', t: null }; $('#liveBtn').hidden = true; renderScan(); renderPlot(); }
  $('#liveBtn').addEventListener('click', goLive);

  // tooltip + tap-to-tick on bars
  svg.addEventListener('mouseover', e => {
    const bar = e.target.closest && e.target.closest('.bar'); if (!bar) return;
    const d = curItems.find(x => x.id === Number(bar.dataset.id)); if (!d) return;
    const sT = scanT();
    let status;
    if (d.done) status = 'Out and resting ✓';
    else if (sT >= d.out) status = 'OUT! Should be out of the oven by now';
    else if (sT > d.in) status = 'IN THE OVEN NOW — due out ' + fmt(d.out);
    else status = 'Goes in at ' + fmt(d.in);
    tip.innerHTML = `<b>${esc(d.name)}</b> · ${d.temp ? d.temp + '° · ' : ''}${rackName(d.rack)}<br>${fmt(d.in)} → ${fmt(d.out)} · ${fmtDur(d.oven)}${d.early ? `<br><span class="warn">out ${d.early}m early · holds warm</span>` : ''}<br>${status}<br><span class="dim">Click to mark ${d.done ? 'it back on the plan' : 'it out of the oven'}</span>`;
    tip.hidden = false;
  });
  svg.addEventListener('mousemove', e => {
    if (tip.hidden) return;
    const r = wrap.getBoundingClientRect();
    tip.style.left = (e.clientX - r.left + wrap.scrollLeft) + 'px';
    tip.style.top = (e.clientY - r.top - 10) + 'px';
  });
  svg.addEventListener('mouseout', e => { if (e.target.closest && e.target.closest('.bar')) tip.hidden = true; });
  svg.addEventListener('click', e => {
    if (!state) return;
    const bar = e.target.closest && e.target.closest('.bar'); if (!bar) return;
    tip.hidden = true;
    toggleDish(Number(bar.dataset.id), bar);
  });

  $('#dinnerInput').addEventListener('change', e => {
    if (!state) return;
    const v = e.target.value;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) { e.target.value = state.dinnerAt; return; }
    state.dinnerAt = v; renderSeats(); renderMenu(); renderChart(); tick();
    mutate(async () => {
      const s = await api('PUT', 'api/settings', { dinnerAt: v });
      state.dinnerAt = s.dinnerAt; $('#dinnerInput').value = s.dinnerAt;
      toast(`Dinner at ${fmt(toMin(v))} — every dish re-chained.`);
    });
  });

  $('#resetBtn').addEventListener('click', () => {
    if (!state) return;
    selected = -1; scan = { mode: 'live', t: null }; $('#liveBtn').hidden = true;
    mutate(async () => {
      await api('POST', 'api/reset');
      await loadState(); renderAll(); toast('Sample data restored.');
    });
  });

  // ---------- boot ----------
  $('#dateLabel').textContent = dateLabel();
  (async () => {
    let warned = false;
    for (;;) {
      try { await loadState(); break; }
      catch (err) { if (!warned) { warned = true; toast('Could not load the board — retrying…'); } await new Promise(r => setTimeout(r, 3000)); }
    }
    renderAll();
    setInterval(tick, 1000);
    setInterval(refresh, 8000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  })();
})();

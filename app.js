(() => {
  const KEY = location.pathname + ':feastboard';
  const $ = s => document.querySelector(s);
  const SEATS = 8;
  const pad = n => String(n).padStart(2, '0');

  const CAT = {
    main:     { c: '#C6F432', label: 'Main' },
    side:     { c: '#3FC9E8', label: 'Side' },
    bread:    { c: '#F08A2E', label: 'Bread' },
    dessert:  { c: '#B48AEE', label: 'Dessert' },
    stovetop: { c: '#8B98A8', label: 'Stovetop' },
  };

  const defaultState = () => ({
    dinnerAt: '16:00',
    guests: [
      { name: 'Grandma June', note: 'head of table' },
      { name: 'Aunt Rosa', note: 'brings the pies' },
      { name: 'Uncle Dan', note: 'carves the turkey' },
      { name: 'Priya', note: 'loves gravy' },
      { name: 'Sam', note: 'window seat' },
      { name: 'Nana', note: 'near the kitchen' },
      { name: 'Lily', note: 'age 6' },
      { name: 'Theo', note: 'age 9' },
    ],
    dishes: [
      { id: 'd1', emoji: '🦃', name: 'Roast turkey', cat: 'main', cook: 'Dan', oven: 195, outBefore: 30, temp: 325, done: false },
      { id: 'd2', emoji: '🍞', name: 'Herb stuffing', cat: 'side', cook: 'June', oven: 45, outBefore: 0, temp: 350, done: false },
      { id: 'd3', emoji: '🥔', name: 'Mashed potatoes', cat: 'stovetop', cook: 'Priya', oven: 0, outBefore: 0, temp: null, done: false },
      { id: 'd4', emoji: '🥦', name: 'Green bean casserole', cat: 'side', cook: 'Rosa', oven: 40, outBefore: 0, temp: 350, done: false },
      { id: 'd5', emoji: '🍠', name: 'Sweet potato casserole', cat: 'side', cook: 'Sam', oven: 35, outBefore: 0, temp: 375, done: false },
      { id: 'd6', emoji: '🥐', name: 'Dinner rolls', cat: 'bread', cook: 'Lily', oven: 15, outBefore: 5, temp: 375, done: false },
      { id: 'd7', emoji: '🍒', name: 'Cranberry sauce', cat: 'stovetop', cook: 'Nana', oven: 0, outBefore: 0, temp: null, done: true },
      { id: 'd8', emoji: '🥣', name: 'Gravy', cat: 'stovetop', cook: 'Dan', oven: 0, outBefore: 0, temp: null, done: false },
      { id: 'd9', emoji: '🥧', name: 'Pumpkin pie', cat: 'dessert', cook: 'June', oven: 55, outBefore: 90, temp: 350, done: true },
      { id: 'd10', emoji: '🍎', name: 'Apple pie', cat: 'dessert', cook: 'Rosa', oven: 50, outBefore: 90, temp: 375, done: false },
    ],
  });

  let state;
  try { state = JSON.parse(localStorage.getItem(KEY)); } catch (e) { state = null; }
  if (!state || !Array.isArray(state.guests) || !Array.isArray(state.dishes)) state = defaultState();
  while (state.guests.length < SEATS) state.guests.push(null);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} };
  save();

  let selected = -1;

  // ---------- helpers ----------
  const toMin = t => { const [h, m] = (t || '16:00').split(':').map(Number); return h * 60 + (m || 0); };
  const fmt = m => { m = ((m % 1440) + 1440) % 1440; let h = Math.floor(m / 60), mm = m % 60; const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${h}:${pad(mm)} ${ap}`; };
  const fmtAxis = m => { const h = Math.floor(m / 60); return `${h % 12 || 12} ${h >= 12 ? 'PM' : 'AM'}`; };
  const fmtDur = m => m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ' ' + (m % 60) + 'm' : ''}` : `${m}m`;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dinnerMin = () => toMin(state.dinnerAt);
  const ovenDishes = () => state.dishes
    .filter(d => d.oven > 0)
    .map(d => ({ ...d, out: dinnerMin() - (d.outBefore || 0), in: dinnerMin() - (d.outBefore || 0) - d.oven }))
    .sort((a, b) => a.in - b.in);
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
    const colors = ['#C6F432', '#3FC9E8', '#F08A2E', '#B48AEE', '#E6EDF3'];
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

  function tick() {
    const dm = dinnerMin(); const now = new Date();
    const t = new Date(now); t.setHours(Math.floor(dm / 60), dm % 60, 0, 0);
    const diff = Math.floor((t - now) / 1000);
    const el = $('#countdown'), lb = $('#cdLabel');
    if (diff <= 0) { lb.textContent = 'DINNER TIME'; el.textContent = fmt(dm); return; }
    lb.textContent = 'DINNER IN';
    el.textContent = pad(Math.floor(diff / 3600)) + ':' + pad(Math.floor(diff % 3600 / 60)) + ':' + pad(diff % 60);
  }

  function renderAll() { renderSeats(); renderMenu(); renderChart(); renderStats(); tick(); }

  // ---------- seating ----------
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
    const s = e.target.closest('.seat'); if (!s) return;
    const i = +s.dataset.i;
    if (selected < 0) {
      if (!state.guests[i]) { toast('That seat is open — use “Add guest” to fill it.'); return; }
      selected = i; renderSeats(); return;
    }
    if (selected === i) { selected = -1; renderSeats(); return; }
    const a = state.guests[selected], b = state.guests[i];
    [state.guests[selected], state.guests[i]] = [state.guests[i], state.guests[selected]];
    selected = -1; save(); renderSeats();
    celebrate(26, s);
    toast(a && b ? `Swapped! ${a.name} ⇄ ${b.name}` : `Moved ${a.name} to a new seat`);
  });

  $('#shuffleBtn').addEventListener('click', e => {
    for (let i = state.guests.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [state.guests[i], state.guests[j]] = [state.guests[j], state.guests[i]];
    }
    selected = -1; save(); renderSeats();
    celebrate(34, e.currentTarget); toast('Seats shuffled — new neighbours!');
  });

  $('#addGuestToggle').addEventListener('click', () => {
    const f = $('#guestForm'); f.hidden = !f.hidden;
    if (!f.hidden) f.querySelector('input').focus();
  });

  $('#guestForm').addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const name = (fd.get('name') || '').toString().trim();
    if (!name) return;
    const note = (fd.get('note') || '').toString().trim();
    const idx = state.guests.findIndex(g => !g);
    if (idx < 0) { toast('Table is full — all 8 seats are taken.'); return; }
    state.guests[idx] = { name, note };
    save(); renderSeats(); e.target.reset(); e.target.hidden = true;
    celebrate(24, document.querySelector(`.seat[data-i="${idx}"]`));
    toast(`${name} has a seat!`);
  });

  $('#removeGuestBtn').addEventListener('click', () => {
    if (selected < 0) return;
    const g = state.guests[selected];
    state.guests[selected] = null; selected = -1;
    save(); renderSeats(); toast(`${g.name} left the table — seat is open.`);
  });

  // ---------- menu ----------
  const CAT_ORDER = { main: 0, side: 1, bread: 2, dessert: 3, stovetop: 4 };
  function renderMenu() {
    const grid = $('#dishGrid'); grid.innerHTML = '';
    const sorted = [...state.dishes].sort((a, b) => (CAT_ORDER[a.cat] ?? 3) - (CAT_ORDER[b.cat] ?? 3));
    sorted.forEach(d => {
      const el = document.createElement('article');
      el.className = 'dish' + (d.done ? ' done' : '');
      const meta = [d.cook || 'someone', d.oven > 0 ? (d.temp ? d.temp + '°F · ' : '') + fmtDur(d.oven) : 'stovetop'].join(' · ');
      el.innerHTML = `<div class="dish-emoji">${d.emoji}</div><h3>${esc(d.name)}</h3>
        <p class="dish-meta"><i class="dot" style="background:${catOf(d).c}"></i>${esc(meta)}</p>
        <button class="dish-check" type="button" data-act="toggle" data-id="${d.id}" aria-label="Mark ${esc(d.name)} done">✓</button>
        <button class="dish-x" type="button" data-act="remove" data-id="${d.id}" aria-label="Remove ${esc(d.name)}">×</button>`;
      grid.appendChild(el);
    });
    const done = state.dishes.filter(d => d.done).length;
    $('#menuCount').textContent = `${state.dishes.length} dishes · ${done} done`;
  }

  function toggleDish(id, srcEl) {
    const d = state.dishes.find(x => x.id === id); if (!d) return;
    d.done = !d.done; save(); renderMenu(); renderChart(); renderStats();
    if (!d.done) { toast(`${d.name} is back on the to-do list.`); return; }
    if (state.dishes.every(x => x.done)) { celebrate(80, srcEl); toast('Everything’s ready — gobble gobble! 🦃'); }
    else { celebrate(14, srcEl); toast(PRAISE[Math.floor(Math.random() * PRAISE.length)]); }
  }

  $('#dishGrid').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const id = b.dataset.id;
    if (b.dataset.act === 'toggle') return toggleDish(id, b);
    if (b.dataset.act === 'remove') {
      const d = state.dishes.find(x => x.id === id); if (!d) return;
      state.dishes = state.dishes.filter(x => x.id !== id);
      save(); renderMenu(); renderChart(); renderStats(); toast(`Removed ${d.name}.`);
    }
  });

  $('#dishForm').addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const name = (fd.get('name') || '').toString().trim(); if (!name) return;
    const cat = (fd.get('cat') || 'side').toString();
    let oven = Math.max(0, Math.min(600, parseInt(fd.get('oven'), 10) || 0));
    if (cat === 'stovetop') oven = 0;
    const temp = oven > 0 ? (Math.max(150, Math.min(550, parseInt(fd.get('temp'), 10)) || (cat === 'main' ? 325 : 350))) : null;
    state.dishes.push({
      id: 'd' + Date.now(), emoji: (fd.get('emoji') || '🍽️').toString(), name, cat,
      cook: (fd.get('cook') || '').toString().trim(), oven, temp,
      outBefore: oven > 0 ? (cat === 'main' ? 30 : cat === 'dessert' ? 90 : 0) : 0, done: false,
    });
    save(); renderMenu(); renderChart(); renderStats(); e.target.reset();
    celebrate(20, e.target.querySelector('button[type=submit]'));
    toast(`${name} added to the menu${oven ? ' — oven for ' + fmtDur(oven) : ''}!`);
  });

  // ---------- oven timeline ----------
  function renderChart() {
    const svg = $('#chart');
    const list = ovenDishes();
    const dm = dinnerMin();
    const first = list.length ? list[0].in : dm - 240;
    const last = list.length ? Math.max(dm, ...list.map(d => d.out)) : dm;
    const T0 = Math.floor((first - 10) / 15) * 15;
    const T1 = Math.ceil((last + 20) / 15) * 15;
    const W = 600, padL = 172, padR = 14, rowH = 36, padT = 30, padB = 26;
    const rows = Math.max(list.length, 3), H = padT + padB + rows * rowH;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const X = t => padL + (t - T0) / (T1 - T0) * (W - padL - padR);
    const step = (T1 - T0) > 7 * 60 ? 120 : 60;
    let out = '';
    for (let t = Math.ceil(T0 / 60) * 60; t <= T1; t += step) {
      const x = X(t);
      out += `<line x1="${x}" y1="${padT - 12}" x2="${x}" y2="${H - padB}" stroke="var(--line)"/>`;
      out += `<text x="${x}" y="${H - 8}" text-anchor="middle">${fmtAxis(t)}</text>`;
    }
    const dx = X(dm);
    out += `<line x1="${dx}" y1="4" x2="${dx}" y2="${H - padB}" stroke="var(--lime)" stroke-width="1.5" stroke-dasharray="4 4"/>` +
           `<text x="${dx - 6}" y="16" text-anchor="end" class="axis-title">DINNER ${fmt(dm)}</text>`;
    const now = new Date(), nh = now.getHours() * 60 + now.getMinutes();
    if (nh >= T0 && nh <= T1) {
      const nx = X(nh);
      out += `<line x1="${nx}" y1="4" x2="${nx}" y2="${H - padB}" stroke="var(--ink)" stroke-dasharray="2 3"/>`;
      if (Math.abs(nx - dx) > 90) out += `<text x="${nx + 6}" y="16" text-anchor="start" style="fill:var(--ink)">NOW</text>`;
    }
    list.forEach((d, i) => {
      const y = padT + i * rowH + rowH / 2, x1 = X(d.in), x2 = X(d.out), w = Math.max(x2 - x1, 6);
      const label = `${d.temp ? d.temp + '°F · ' : ''}${fmtDur(d.oven)}`;
      out += `<text x="${padL - 12}" y="${y + 4}" text-anchor="end" class="row-label${d.done ? ' done' : ''}">${esc(d.name)}</text>`;
      out += `<rect class="bar" data-id="${d.id}" x="${x1}" y="${y - 11}" width="${w}" height="22" rx="5" fill="${catOf(d).c}" opacity="${d.done ? 0.4 : 1}"/>`;
      if (w > label.length * 7.3 + 16) out += `<text x="${x1 + w / 2}" y="${y + 4}" text-anchor="middle" class="bar-label">${label}</text>`;
      else out += `<text x="${x2 + 8}" y="${y + 4}" class="bar-label out">${label}</text>`;
    });
    svg.innerHTML = out;
    const cats = [...new Set(list.map(d => d.cat))];
    $('#legend').innerHTML = cats.map(k => `<span><i style="background:${CAT[k].c}"></i>${CAT[k].label}</span>`).join('') +
      `<span><i style="background:transparent;border:1px dashed var(--lime)"></i>Dinner</span>`;

    const nIn = list.filter(d => d.done).length;
    $('#ovenProgressFill').style.width = list.length ? (nIn / list.length * 100) + '%' : '0%';
    $('#ovenStart').textContent = list.length ? fmt(list[0].in) : 'Nothing to bake';
    $('#ovenCount').textContent = `${nIn} of ${list.length}`;
    $('#dinnerInput').value = state.dinnerAt;
  }

  (() => {
    const svg = $('#chart'), tip = $('#tooltip'), wrap = $('#chartWrap');
    svg.addEventListener('mouseover', e => {
      const bar = e.target.closest('.bar'); if (!bar) return;
      const d = ovenDishes().find(x => x.id === bar.dataset.id); if (!d) return;
      tip.innerHTML = `<b>${esc(d.name)}</b><br>${fmt(d.in)} → ${fmt(d.out)} · ${fmtDur(d.oven)}${d.temp ? ' · ' + d.temp + '°F' : ''}<br>${d.done ? 'In the oven ✓' : 'Click to mark it in'}`;
      tip.hidden = false;
    });
    svg.addEventListener('mousemove', e => {
      if (tip.hidden) return;
      const r = wrap.getBoundingClientRect();
      tip.style.left = (e.clientX - r.left) + 'px';
      tip.style.top = (e.clientY - r.top - 10) + 'px';
    });
    svg.addEventListener('mouseout', e => { if (e.target.closest('.bar')) tip.hidden = true; });
    svg.addEventListener('click', e => {
      const bar = e.target.closest('.bar'); if (!bar) return;
      tip.hidden = true;
      toggleDish(bar.dataset.id, bar);
    });
  })();

  $('#dinnerInput').addEventListener('change', e => {
    const v = e.target.value;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) { e.target.value = state.dinnerAt; return; }
    state.dinnerAt = v; save(); renderSeats(); renderChart(); tick();
    toast(`Dinner at ${fmt(toMin(v))} — oven times updated.`);
  });

  $('#resetBtn').addEventListener('click', () => {
    state = defaultState(); selected = -1; save(); renderAll();
    toast('Sample data restored.');
  });

  // ---------- stats ----------
  function renderStats() {
    const list = ovenDishes();
    const total = list.reduce((a, d) => a + d.oven, 0);
    const done = state.dishes.filter(d => d.done).length;
    $('#heroStats').innerHTML = [
      [list.length, 'oven dishes'],
      [total ? fmtDur(total) : '—', 'oven time'],
      [`${done}/${state.dishes.length}`, 'dishes done'],
    ].map(([v, l]) => `<div class="stat"><span class="stat-v">${esc(v)}</span><span class="stat-l">${l}</span></div>`).join('');
  }

  // ---------- boot ----------
  $('#dateLabel').textContent = dateLabel();
  renderAll();
  setInterval(tick, 1000);
  setInterval(renderChart, 60000); // keep the NOW line moving
})();

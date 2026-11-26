(() => {
  const KEY = location.pathname + 'feastboard';
  const $ = s => document.querySelector(s);
  const SEATS = 8;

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
      { id: 'd1', emoji: '🦃', name: 'Roast turkey', cat: 'Main', cook: 'Dan', oven: 195, outBefore: 30, done: false },
      { id: 'd2', emoji: '🍞', name: 'Herb stuffing', cat: 'Side', cook: 'June', oven: 45, outBefore: 0, done: false },
      { id: 'd3', emoji: '🥔', name: 'Mashed potatoes', cat: 'Side', cook: 'Priya', oven: 0, outBefore: 0, done: false },
      { id: 'd4', emoji: '🥦', name: 'Green bean casserole', cat: 'Side', cook: 'Rosa', oven: 40, outBefore: 0, done: false },
      { id: 'd5', emoji: '🍠', name: 'Sweet potato casserole', cat: 'Side', cook: 'Sam', oven: 35, outBefore: 0, done: false },
      { id: 'd6', emoji: '🥐', name: 'Dinner rolls', cat: 'Side', cook: 'Lily', oven: 15, outBefore: 5, done: false },
      { id: 'd7', emoji: '🍒', name: 'Cranberry sauce', cat: 'Side', cook: 'Nana', oven: 0, outBefore: 0, done: false },
      { id: 'd8', emoji: '🥣', name: 'Gravy', cat: 'Side', cook: 'Dan', oven: 0, outBefore: 0, done: false },
      { id: 'd9', emoji: '🥧', name: 'Pumpkin pie', cat: 'Dessert', cook: 'June', oven: 55, outBefore: 90, done: false },
      { id: 'd10', emoji: '🍎', name: 'Apple pie', cat: 'Dessert', cook: 'Rosa', oven: 50, outBefore: 90, done: false },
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
  const fmt = m => { m = ((m % 1440) + 1440) % 1440; let h = Math.floor(m / 60), mm = m % 60; const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${h}:${String(mm).padStart(2, '0')} ${ap}`; };
  const fmtDur = m => m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ' ' + (m % 60) + 'm' : ''}` : `${m}m`;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dinnerMin = () => toMin(state.dinnerAt);
  const ovenDishes = () => state.dishes
    .filter(d => d.oven > 0)
    .map(d => ({ ...d, out: dinnerMin() - (d.outBefore || 0), in: dinnerMin() - (d.outBefore || 0) - d.oven }))
    .sort((a, b) => a.in - b.in);
  const PRAISE = ['Yum!', 'Chef’s kiss!', 'Looking good!', 'Smells amazing already!', 'Onward!', 'Nice one!'];

  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  function celebrate(n, el) {
    let x = innerWidth / 2, y = innerHeight / 2;
    if (el && el.getBoundingClientRect) { const r = el.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }
    else if (typeof el === 'object' && el) { x = el.x; y = el.y; }
    const c = $('#confetti');
    const colors = ['#FF6B4A', '#FFD23F', '#2B1B12', '#FFB4A0', '#FFE58A'];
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
    const days = Math.round((tg - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
    const nice = tg.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    if (days === 0) return `Happy Thanksgiving! Today’s the day (${nice})`;
    if (days === 1) return `Thanksgiving is tomorrow · ${nice}`;
    if (days > 0) return `Thanksgiving in ${days} days · ${nice}`;
    return `Thanksgiving · ${nice}`;
  }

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

  $('#removeGuestBtn').addEventListener('click', e => {
    if (selected < 0) return;
    const g = state.guests[selected];
    state.guests[selected] = null; selected = -1;
    save(); renderSeats(); toast(`${g.name} left the table — seat is open.`);
  });

  // ---------- menu ----------
  const CAT_ORDER = { Main: 0, Side: 1, Dessert: 2 };
  function renderMenu() {
    const grid = $('#dishGrid'); grid.innerHTML = '';
    const sorted = [...state.dishes].sort((a, b) => (CAT_ORDER[a.cat] ?? 3) - (CAT_ORDER[b.cat] ?? 3));
    sorted.forEach(d => {
      const el = document.createElement('article');
      el.className = 'dish' + (d.done ? ' done' : '');
      const meta = [d.cat, d.cook || 'someone', d.oven > 0 ? fmtDur(d.oven) + ' in oven' : 'no oven'].join(' · ');
      el.innerHTML = `<div class="dish-emoji">${d.emoji}</div><h3>${esc(d.name)}</h3><p class="dish-meta">${esc(meta)}</p>
        <button class="dish-check" type="button" data-act="toggle" data-id="${d.id}" aria-label="Mark ${esc(d.name)} done">✓</button>
        <button class="dish-x" type="button" data-act="remove" data-id="${d.id}" aria-label="Remove ${esc(d.name)}">×</button>`;
      grid.appendChild(el);
    });
    const done = state.dishes.filter(d => d.done).length;
    $('#menuCount').textContent = `${state.dishes.length} dishes · ${done} done`;
  }

  function toggleDish(id, srcEl) {
    const d = state.dishes.find(x => x.id === id); if (!d) return;
    d.done = !d.done; save(); renderMenu(); renderOven();
    if (!d.done) { toast(`${d.name} is back on the to-do list.`); return; }
    if (state.dishes.every(x => x.done)) { celebrate(80, srcEl); toast('Everything’s ready — gobble gobble! ✈️'); }
    else { celebrate(14, srcEl); toast(PRAISE[Math.floor(Math.random() * PRAISE.length)]); }
  }

  $('#dishGrid').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const id = b.dataset.id;
    if (b.dataset.act === 'toggle') return toggleDish(id, b);
    if (b.dataset.act === 'remove') {
      const d = state.dishes.find(x => x.id === id); if (!d) return;
      state.dishes = state.dishes.filter(x => x.id !== id);
      save(); renderMenu(); renderOven(); toast(`Removed ${d.name}.`);
    }
  });

  $('#dishForm').addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const name = (fd.get('name') || '').toString().trim(); if (!name) return;
    const oven = Math.max(0, Math.min(600, parseInt(fd.get('oven'), 10) || 0));
    const cat = (fd.get('cat') || 'Side').toString();
    state.dishes.push({
      id: 'd' + Date.now(), emoji: (fd.get('emoji') || '🍽️').toString(), name, cat,
      cook: (fd.get('cook') || '').toString().trim(), oven,
      outBefore: oven > 0 ? (cat === 'Main' ? 30 : cat === 'Dessert' ? 90 : 0) : 0, done: false,
    });
    save(); renderMenu(); renderOven(); e.target.reset();
    celebrate(20, e.target.querySelector('button[type=submit]'));
    toast(`${name} added to the menu${oven ? ' — oven for ' + fmtDur(oven) : ''}!`);
  });

  // ---------- oven ----------
  function renderOven() {
    const list = ovenDishes(); const el = $('#ovenList'); el.innerHTML = '';
    const dm = dinnerMin();
    const first = list.length ? Math.min(...list.map(d => d.in)) : dm;
    const last = Math.max(dm, ...list.map(d => d.out));
    const span = Math.max(1, last - first);
    $('#ovenStart').textContent = list.length ? fmt(first) : 'Nothing to bake';
    list.forEach(d => {
      const row = document.createElement('div');
      row.className = 'oven-row' + (d.done ? ' done' : '');
      const left = ((d.in - first) / span) * 100, w = Math.max(2, (d.oven / span) * 100);
      row.innerHTML = `<button class="oven-check" type="button" data-act="toggle" data-id="${d.id}" aria-label="Put ${esc(d.name)} in the oven">✓</button>
        <span class="oven-time">${fmt(d.in)}</span>
        <span class="oven-name">${d.emoji} ${esc(d.name)}</span>
        <span class="oven-meta">${fmtDur(d.oven)} · out ${fmt(d.out)}</span>
        <div class="oven-bar"><div class="oven-bar-fill" style="left:${left}%;width:${w}%"></div></div>`;
      el.appendChild(row);
    });
    const nIn = list.filter(d => d.done).length;
    $('#ovenProgressFill').style.width = list.length ? (nIn / list.length * 100) + '%' : '0%';
    $('#ovenCount').textContent = `${nIn} of ${list.length} in the oven`;
    $('#dinnerInput').value = state.dinnerAt;
    const t = fmt(dm); $('#topDinner').textContent = t; $('#tableDinner').textContent = t;
  }

  $('#ovenList').addEventListener('click', e => {
    const b = e.target.closest('button[data-act=toggle]'); if (!b) return;
    toggleDish(b.dataset.id, b);
  });

  $('#dinnerInput').addEventListener('change', e => {
    const v = e.target.value;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) { e.target.value = state.dinnerAt; return; }
    state.dinnerAt = v; save(); renderOven();
    toast(`Dinner at ${fmt(toMin(v))} — oven times updated.`);
  });

  // ---------- boot ----------
  $('#dateLabel').textContent = dateLabel();
  renderSeats(); renderMenu(); renderOven();
})();

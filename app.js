(function () {
  'use strict';
  const KEY = location.pathname + ':thanksgiving-ops';
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toH = t => { const [h, m] = t.split(':').map(Number); return h + m / 60; };
  const pad = n => String(n).padStart(2, '0');
  const toHM = h => pad(Math.floor(h)) + ':' + pad(Math.round((h - Math.floor(h)) * 60));
  const durTxt = min => min >= 60 ? Math.floor(min / 60) + 'h ' + pad(min % 60) + 'm' : min + 'm';

  const CAT = {
    turkey:   { c: '#C6F432', label: 'Turkey' },
    side:     { c: '#3FC9E8', label: 'Side' },
    bread:    { c: '#F08A2E', label: 'Bread' },
    dessert:  { c: '#B48AEE', label: 'Dessert' },
    stovetop: { c: '#8B98A8', label: 'Stovetop' }
  };

  function seed() {
    return {
      dinnerAt: '18:00',
      guests: ['Grandma June', 'Uncle Luis', 'Aunt Carol', 'Ben (9)', 'Maya (12)', 'Uncle Ray', 'Mom', 'Dad'].map((n, i) => ({ id: 'g' + i, name: n })),
      dishes: [
        { id: 'd1', name: 'Cranberry sauce', cat: 'stovetop', temp: null, start: '09:00', end: '09:30', done: true },
        { id: 'd2', name: 'Pecan pie', cat: 'dessert', temp: 350, start: '10:00', end: '11:00', done: true },
        { id: 'd3', name: 'Turkey, 13.5 lb', cat: 'turkey', temp: 325, start: '12:15', end: '16:15', done: false },
        { id: 'd4', name: 'Stuffing', cat: 'side', temp: 350, start: '16:20', end: '16:55', done: false },
        { id: 'd5', name: 'Sweet potato casserole', cat: 'side', temp: 375, start: '16:30', end: '17:05', done: false },
        { id: 'd6', name: 'Mashed potatoes', cat: 'stovetop', temp: null, start: '17:00', end: '17:30', done: false },
        { id: 'd7', name: 'Green bean casserole', cat: 'side', temp: 350, start: '17:05', end: '17:35', done: false },
        { id: 'd8', name: 'Gravy', cat: 'stovetop', temp: null, start: '17:15', end: '17:35', done: false },
        { id: 'd9', name: 'Dinner rolls', cat: 'bread', temp: 375, start: '17:35', end: '17:45', done: false }
      ]
    };
  }

  let S = load();
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const d = JSON.parse(raw); if (d && Array.isArray(d.guests) && Array.isArray(d.dishes)) return d; }
    } catch (e) { /* fall through */ }
    const s = seed(); localStorage.setItem(KEY, JSON.stringify(s)); return s;
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(S)); }

  /* ---------- countdown ---------- */
  function tick() {
    const [H, M] = S.dinnerAt.split(':').map(Number);
    const now = new Date(), t = new Date(now); t.setHours(H, M, 0, 0);
    const el = $('#countdown'), lb = $('#cdLabel');
    const diff = Math.floor((t - now) / 1000);
    if (diff <= 0) { lb.textContent = 'DINNER TIME'; el.textContent = S.dinnerAt; return; }
    lb.textContent = 'DINNER IN';
    el.textContent = pad(Math.floor(diff / 3600)) + ':' + pad(Math.floor(diff % 3600 / 60)) + ':' + pad(diff % 60);
  }

  /* ---------- tiles ---------- */
  function renderTiles() {
    const oven = S.dishes.filter(d => d.temp);
    const stove = S.dishes.length - oven.length;
    const ovenMin = oven.reduce((a, d) => a + Math.round((toH(d.end) - toH(d.start)) * 60), 0);
    const done = S.dishes.filter(d => d.done).length;
    const load = hourLoad(); const peak = load.reduce((a, b) => b.m > a.m ? b : a);
    const tiles = [
      { l: 'Guests', n: S.guests.length, sub: 'seats at the table', accent: false },
      { l: 'Oven dishes', n: oven.length, small: '+ ' + stove + ' stovetop', sub: 'on the rack today', accent: false },
      { l: 'Oven busy', n: durTxt(ovenMin), sub: 'turkey alone is 240 min', accent: true },
      { l: 'Prep done', n: done + '/' + S.dishes.length, sub: 'dishes ticked off', accent: false },
      { l: 'Peak hour', n: toHM(peak.h), small: peak.m + ' min', sub: peak.c + ' dishes sharing the rack', accent: false }
    ];
    $('#tiles').innerHTML = tiles.map(t =>
      `<div class="tile${t.accent ? ' accent' : ''}"><span class="eyebrow">${t.l}</span><div class="num">${esc(t.n)}${t.small ? `<small>${esc(t.small)}</small>` : ''}</div><div class="sub">${esc(t.sub)}</div></div>`).join('');
  }

  function hourLoad() {
    const oven = S.dishes.filter(d => d.temp), out = [];
    for (let h = 8; h < 19; h++) {
      let m = 0, c = 0;
      oven.forEach(d => { const o = Math.min(toH(d.end), h + 1) - Math.max(toH(d.start), h); if (o > 0) { m += o * 60; c++; } });
      out.push({ h, m: Math.round(m), c });
    }
    return out;
  }

  /* ---------- oven timeline ---------- */
  function renderChart() {
    const svg = $('#chart');
    const oven = S.dishes.filter(d => d.temp).sort((a, b) => toH(a.start) - toH(b.start) || toH(a.end) - toH(b.end));
    const T0 = 8, T1 = 19.5, W = 760, padL = 150, padR = 14, rowH = 34, padT = 26, padB = 24;
    const rows = Math.max(oven.length, 4), H = padT + padB + rows * rowH;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const X = t => padL + (t - T0) / (T1 - T0) * (W - padL - padR);
    let out = '';
    for (let h = T0; h <= T1; h++) {
      const x = X(h);
      out += `<line x1="${x}" y1="${padT - 8}" x2="${x}" y2="${H - padB}" stroke="var(--line)"/>`;
      if (h % 2 === 0 && h < T1) out += `<text x="${x}" y="${H - 7}" text-anchor="middle">${toHM(h)}</text>`;
    }
    const dx = X(toH(S.dinnerAt));
    out += `<line x1="${dx}" y1="6" x2="${dx}" y2="${H - padB}" stroke="var(--lime)" stroke-width="1.5" stroke-dasharray="4 4"/>` +
           `<text x="${dx - 6}" y="12" text-anchor="end" class="axis-title">DINNER ${esc(S.dinnerAt)}</text>`;
    const n = new Date(), nh = n.getHours() + n.getMinutes() / 60;
    if (nh >= T0 && nh <= T1) {
      const nx = X(nh);
      out += `<line x1="${nx}" y1="6" x2="${nx}" y2="${H - padB}" stroke="var(--ink)" stroke-dasharray="2 3"/>` +
             `<text x="${nx + 6}" y="${H - 7}" text-anchor="middle">NOW</text>`;
    }
    oven.forEach((d, i) => {
      const y = padT + i * rowH + rowH / 2, x1 = X(toH(d.start)), x2 = X(toH(d.end)), w = Math.max(x2 - x1, 6);
      const min = Math.round((toH(d.end) - toH(d.start)) * 60), c = CAT[d.cat].c;
      const label = `${d.temp}°F · ${durTxt(min)}`;
      out += `<text x="${padL - 12}" y="${y + 4}" text-anchor="end" class="row-label${d.done ? ' done' : ''}">${esc(d.name)}</text>`;
      out += `<rect class="bar" data-id="${d.id}" x="${x1}" y="${y - 10}" width="${w}" height="20" rx="4" fill="${c}" opacity="${d.done ? 0.45 : 1}"/>`;
      if (w > label.length * 7 + 20) out += `<text x="${x1 + w / 2}" y="${y + 4}" text-anchor="middle" class="bar-label" style="fill:#0B0F14">${label}</text>`;
      else out += `<text x="${x2 + 8}" y="${y + 4}" class="bar-label out">${label}</text>`;
    });
    svg.innerHTML = out;
    const cats = [...new Set(oven.map(d => d.cat))];
    $('#legend').innerHTML = cats.map(k => `<span><i style="background:${CAT[k].c}"></i>${CAT[k].label}</span>`).join('');
  }

  function bindChart() {
    const svg = $('#chart'), tip = $('#tooltip'), wrap = $('#chartWrap');
    svg.addEventListener('mouseover', e => {
      const bar = e.target.closest('.bar'); if (!bar) return;
      const d = S.dishes.find(x => x.id === bar.dataset.id); if (!d) return;
      const min = Math.round((toH(d.end) - toH(d.start)) * 60);
      tip.innerHTML = `<b>${esc(d.name)}</b><br>${d.temp}°F · ${esc(d.start)}–${esc(d.end)} · ${durTxt(min)}<br>${d.done ? 'Done' : 'Click to mark done'}`;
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
      const d = S.dishes.find(x => x.id === bar.dataset.id); d.done = !d.done; save(); renderAll();
    });
  }

  /* ---------- seating ---------- */
  const SEATS = [[180, 72], [260, 72], [316, 150], [260, 228], [180, 228], [100, 228], [44, 150], [100, 72]];
  let selSeat = null;

  function renderSeats() {
    let out = `<rect class="table" x="78" y="104" width="204" height="92" rx="14"/>` +
              `<ellipse class="turkey" cx="180" cy="150" rx="34" ry="21"/>` +
              `<circle class="turkey" cx="143" cy="150" r="7" stroke="var(--bg)" stroke-width="3"/>` +
              `<circle class="turkey" cx="217" cy="150" r="7" stroke="var(--bg)" stroke-width="3"/>` +
              `<text class="head-label" x="180" y="14" text-anchor="middle">HEAD OF TABLE</text>`;
    SEATS.forEach(([x, y], i) => {
      const g = S.guests[i] || { name: '—' };
      const top = y < 104, end = x < 78 || x > 282;
      const ly = top ? y - 32 : end ? y - 32 : y + 42;
      out += `<g><circle class="seat${selSeat === i ? ' sel' : ''}" data-i="${i}" cx="${x}" cy="${y}" r="22"/>` +
             `<text class="seatno" x="${x}" y="${y + 3}" text-anchor="middle">${i + 1}</text>` +
             `<text class="name" x="${x}" y="${ly}" text-anchor="middle">${esc(g.name)}</text></g>`;
    });
    $('#seats').innerHTML = out;
    $('#seatHint').textContent = selSeat === null ? 'Tap two seats to swap' : `Seat ${selSeat + 1} picked — tap another`;
    $('#seatSelect').innerHTML = S.guests.map((g, i) => `<option value="${i}"${selSeat === i ? ' selected' : ''}>Seat ${i + 1} · ${esc(g.name)}</option>`).join('');
  }

  function bindSeats() {
    $('#seats').addEventListener('click', e => {
      const c = e.target.closest('.seat'); if (!c) return;
      const i = +c.dataset.i;
      if (selSeat === null) selSeat = i;
      else if (selSeat === i) selSeat = null;
      else { const t = S.guests[i]; S.guests[i] = S.guests[selSeat]; S.guests[selSeat] = t; selSeat = null; save(); }
      renderSeats(); renderTiles();
    });
    $('#seatForm').addEventListener('submit', e => {
      e.preventDefault();
      const i = +$('#seatSelect').value, name = $('#seatName').value.trim(); if (!name) return;
      S.guests[i].name = name; save(); $('#seatName').value = ''; selSeat = null; renderSeats();
    });
  }

  /* ---------- menu ---------- */
  function renderMenu() {
    const list = [...S.dishes].sort((a, b) => toH(a.start) - toH(b.start));
    $('#menu').innerHTML = list.map(d => {
      const min = Math.round((toH(d.end) - toH(d.start)) * 60);
      const meta = `${d.temp ? d.temp + '°F' : 'stovetop'} · ${d.start} · ${durTxt(min)}`;
      return `<li class="${d.done ? 'done' : ''}"><input type="checkbox" data-id="${d.id}"${d.done ? ' checked' : ''} aria-label="Done">` +
             `<span class="name"><i class="dot" style="background:${CAT[d.cat].c}"></i> ${esc(d.name)}</span>` +
             `<span class="meta">${meta} <button type="button" class="rm" data-id="${d.id}" title="Remove">×</button></span></li>`;
    }).join('');
    $('#menuHint').textContent = `${list.length} dishes · ${list.filter(d => d.temp).length} oven · ${list.filter(d => !d.temp).length} stovetop`;
  }

  function bindMenu() {
    $('#menu').addEventListener('click', e => {
      const rm = e.target.closest('.rm');
      if (rm) { S.dishes = S.dishes.filter(d => d.id !== rm.dataset.id); save(); renderAll(); return; }
      const cb = e.target.closest('input[type=checkbox]');
      if (cb) { const d = S.dishes.find(x => x.id === cb.dataset.id); d.done = cb.checked; save(); renderAll(); }
    });
    $('#dishForm').addEventListener('submit', e => {
      e.preventDefault();
      const name = $('#dName').value.trim(); if (!name) return;
      const cat = $('#dCat').value, temp = cat === 'stovetop' ? null : (+$('#dTemp').value || 350);
      const start = $('#dStart').value || '17:00', end = $('#dEnd').value || '17:30';
      S.dishes.push({ id: 'd' + Date.now(), name, cat, temp, start, end: toH(end) > toH(start) ? end : toHM(toH(start) + 0.5), done: false });
      save(); $('#dName').value = ''; renderAll();
    });
  }

  /* ---------- load chart ---------- */
  function renderLoad() {
    const hours = hourLoad(), W = 420, H = 150, padL = 8, padB = 22, padT = 16;
    const max = Math.max(1, ...hours.map(x => x.m)), bw = (W - padL - 8) / hours.length;
    const peak = hours.reduce((a, b) => b.m > a.m ? b : a);
    let out = `<line x1="${padL}" y1="${H - padB}" x2="${W - 8}" y2="${H - padB}" stroke="var(--line)"/>`;
    hours.forEach((x, i) => {
      const bh = (H - padT - padB) * x.m / max, x0 = padL + i * bw + 3, w = bw - 6;
      out += `<rect x="${x0}" y="${H - padB - bh}" width="${w}" height="${bh}" rx="3" fill="${x === peak ? 'var(--lime)' : '#3A4654'}"/>`;
      if (x.m > 0) out += `<text x="${x0 + w / 2}" y="${H - padB - bh - 4}" text-anchor="middle" class="val">${x.m}</text>`;
      if (x.h % 2 === 0) out += `<text x="${x0 + w / 2}" y="${H - 6}" text-anchor="middle">${toHM(x.h)}</text>`;
    });
    $('#load').innerHTML = out;
    const shared = hours.filter(x => x.c >= 2).map(x => x.h);
    $('#loadNote').textContent = shared.length
      ? `Peak ${toHM(peak.h)}–${toHM(peak.h + 1)}: ${peak.m} oven-minutes. Two dishes share the rack ${toHM(shared[0])}–${toHM(shared[shared.length - 1] + 1)}.`
      : `Peak ${toHM(peak.h)}–${toHM(peak.h + 1)}: ${peak.m} oven-minutes. Nothing overlaps.`;
  }

  /* ---------- settings ---------- */
  function bindSettings() {
    $('#dinnerAt').value = S.dinnerAt;
    $('#dinnerAt').addEventListener('change', e => { if (e.target.value) { S.dinnerAt = e.target.value; save(); tick(); renderChart(); } });
    $('#resetBtn').addEventListener('click', () => { localStorage.removeItem(KEY); S = seed(); save(); selSeat = null; $('#dinnerAt').value = S.dinnerAt; renderAll(); });
  }

  function renderAll() { renderTiles(); renderChart(); renderSeats(); renderMenu(); renderLoad(); tick(); }

  bindChart(); bindSeats(); bindMenu(); bindSettings();
  renderAll();
  setInterval(tick, 1000);
  setInterval(() => renderChart(), 60000); // keep the NOW line moving
})();

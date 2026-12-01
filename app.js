(() => {
  'use strict';

  const Engine = window.ScoutEngine;
  const STORAGE_KEY = 'scout-calcio-v1-state';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const els = {
    homeName: $('#homeName'), awayName: $('#awayName'), homeScore: $('#homeScore'), awayScore: $('#awayScore'),
    halfBadge: $('#halfBadge'), clock: $('#clock'), timerToggle: $('#timerToggle'), halfButton: $('#halfButton'),
    playerGrid: $('#playerGrid'), onFieldCount: $('#onFieldCount'), eventPrompt: $('#eventPrompt'),
    selectedPlayerChip: $('#selectedPlayerChip'), recentEvents: $('#recentEvents'), eventCount: $('#eventCount'),
    teamKpis: $('#teamKpis'), statsTableBody: $('#statsTableBody'), statsPlayerFilter: $('#statsPlayerFilter'),
    fullTimeline: $('#fullTimeline'), timelineFilterButtons: $('#timelineFilterButtons'), toast: $('#toast'),
    zoneSheet: $('#zoneSheet'), shotSheet: $('#shotSheet'), subSheet: $('#subSheet'), setupSheet: $('#setupSheet'),
    subOutList: $('#subOutList'), subInList: $('#subInList'), confirmSub: $('#confirmSub'),
    rosterEditor: $('#rosterEditor'), homeNameInput: $('#homeNameInput'), awayNameInput: $('#awayNameInput')
  };

  function initialPlayers() {
    return Array.from({ length: 18 }, (_, index) => {
      const starter = index < 11;
      return {
        id: `p${index + 1}`,
        number: index + 1,
        name: '',
        starter,
        onField: starter,
        stints: starter ? [{ in: 0, out: null }] : []
      };
    });
  }

  function initialState() {
    return {
      version: 1,
      match: {
        id: `match-${Date.now()}`,
        createdAt: new Date().toISOString(),
        homeName: 'Nostra squadra',
        awayName: 'Avversari',
        homeScore: 0,
        awayScore: 0,
        half: 1,
        elapsed: 0,
        running: false,
        startedAt: null
      },
      players: initialPlayers(),
      events: [],
      selectedPlayerId: null,
      nextActionId: 1,
      timelineFilter: 'all'
    };
  }

  function loadState() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!parsed || !parsed.match || !Array.isArray(parsed.players) || !Array.isArray(parsed.events)) return initialState();
      parsed.match.running = false;
      parsed.match.startedAt = null;
      parsed.timelineFilter = parsed.timelineFilter || 'all';
      parsed.nextActionId = parsed.nextActionId || 1;
      return parsed;
    } catch (_) {
      return initialState();
    }
  }

  let state = loadState();
  let pendingEvent = null;
  let selectedSubOut = null;
  let selectedSubIn = null;
  let toastTimer = null;

  function nowSecond() {
    const base = Number(state.match.elapsed) || 0;
    if (!state.match.running || !state.match.startedAt) return Math.floor(base);
    return Math.floor(base + (Date.now() - state.match.startedAt) / 1000);
  }

  function syncClockState() {
    if (state.match.running && state.match.startedAt) {
      state.match.elapsed = nowSecond();
      state.match.startedAt = Date.now();
    }
  }

  function persist() {
    const snapshot = JSON.parse(JSON.stringify(state));
    if (snapshot.match.running && snapshot.match.startedAt) {
      snapshot.match.elapsed = nowSecond();
      snapshot.match.running = false;
      snapshot.match.startedAt = null;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  }

  function playerById(id) {
    return state.players.find((p) => p.id === id);
  }

  function playersById() {
    return Object.fromEntries(state.players.map((p) => [p.id, p]));
  }

  function formatClock(seconds) {
    const min = Math.floor(seconds / 60).toString().padStart(2, '0');
    const sec = Math.floor(seconds % 60).toString().padStart(2, '0');
    return `${min}:${sec}`;
  }

  function minuteLabel(seconds) {
    return `${Math.floor(seconds / 60) + 1}'`;
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 1600);
  }

  function setSheet(sheet, open) {
    sheet.hidden = !open;
    document.body.style.overflow = open ? 'hidden' : '';
  }

  function renderHeader() {
    els.homeName.textContent = state.match.homeName;
    els.awayName.textContent = state.match.awayName;
    els.homeScore.textContent = state.match.homeScore;
    els.awayScore.textContent = state.match.awayScore;
    els.halfBadge.textContent = `${state.match.half}T`;
    els.clock.textContent = formatClock(nowSecond());
    els.timerToggle.textContent = state.match.running ? 'Ⅱ' : '▶';
    els.timerToggle.setAttribute('aria-label', state.match.running ? 'Pausa cronometro' : 'Avvia cronometro');
    els.halfButton.textContent = state.match.half === 1 ? 'Passa al 2T' : '2T in corso';
    els.halfButton.disabled = state.match.half === 2;
  }

  function renderPlayers() {
    const sorted = [...state.players].sort((a, b) => Number(b.onField) - Number(a.onField) || a.number - b.number);
    els.playerGrid.innerHTML = sorted.map((p) => `
      <button class="player-card ${p.onField ? '' : 'bench'} ${state.selectedPlayerId === p.id ? 'selected' : ''}" data-player="${p.id}" role="listitem">
        <b>#${escapeHtml(p.number)}</b><span>${escapeHtml(p.name || (p.onField ? 'in campo' : 'panchina'))}</span>
      </button>`).join('') + '<button class="bench-toggle" id="benchToggle">Mostra/nascondi panchina</button>';
    els.onFieldCount.textContent = `${state.players.filter((p) => p.onField).length} in campo`;
    const selected = playerById(state.selectedPlayerId);
    els.selectedPlayerChip.textContent = selected ? `#${selected.number} ${selected.name}`.trim() : 'Nessuno';
    els.eventPrompt.textContent = selected ? `Registra evento per #${selected.number}` : 'Scegli prima un giocatore';
    $$('.event-button').forEach((button) => { button.disabled = !selected; });
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  }

  function validEvents() {
    return state.events.filter((e) => !e.voided);
  }

  function renderRecent() {
    const events = validEvents().slice(-8).reverse();
    els.eventCount.textContent = validEvents().length;
    if (!events.length) {
      els.recentEvents.className = 'recent-events empty-state';
      els.recentEvents.textContent = 'Nessun evento registrato.';
      return;
    }
    const map = playersById();
    els.recentEvents.className = 'recent-events';
    els.recentEvents.innerHTML = events.map((event) => {
      const p = map[event.playerId];
      return `<div class="recent-row"><span class="event-minute">${minuteLabel(event.matchSecond)}</span><span class="event-player">${p ? `#${escapeHtml(p.number)}` : '—'}</span><div class="event-copy"><strong>${escapeHtml(Engine.describeEvent(event, map))}</strong><span>${escapeHtml(event.score || '')} · azione ${escapeHtml(event.actionId || '—')}</span></div></div>`;
    }).join('');
  }

  function addKpi(label, value, suffix = '', note = '') {
    return `<article class="kpi-card"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong>${suffix ? `<small>${escapeHtml(suffix)}</small>` : ''}${note ? `<span>${escapeHtml(note)}</span>` : ''}</article>`;
  }

  function renderStats() {
    const stats = Engine.computeStats(state.events, state.players, nowSecond());
    const selectedId = els.statsPlayerFilter.value || 'all';
    const s = selectedId === 'all' ? stats.team : stats.players[selectedId] || stats.team;
    if (selectedId === 'all') {
      els.teamKpis.innerHTML = [
        addKpi('Recuperi', s.recovery), addKpi('Recuperi alti', s.highRecovery), addKpi('Palle perse', s.loss),
        addKpi('Saldo possesso', s.possessionBalance > 0 ? `+${s.possessionBalance}` : s.possessionBalance),
        addKpi('Duelli vinti', s.duelPct, '%'), addKpi('Tiri', s.shot), addKpi('In porta', s.onTarget),
        addKpi('Precisione tiro', s.shotAccuracy, '%'), addKpi('Gol', s.goal), addKpi('Conversione', s.conversion, '%'),
        addKpi('Passaggi chiave', s.keyPass), addKpi('Assist', s.assist)
      ].join('');
    } else {
      els.teamKpis.innerHTML = [
        addKpi('Minuti', s.minutes), addKpi('Recuperi', s.recovery), addKpi('Recuperi / 90', s.recoveryPer90),
        addKpi('Palle perse', s.loss), addKpi('Saldo possesso', s.possessionBalance > 0 ? `+${s.possessionBalance}` : s.possessionBalance),
        addKpi('Duelli vinti', s.duelPct, '%'), addKpi('Dribbling riusciti', s.dribblePct, '%'), addKpi('Tiri', s.shot),
        addKpi('In porta', s.onTarget), addKpi('Gol', s.goal), addKpi('Passaggi chiave', s.keyPass), addKpi('Assist', s.assist)
      ].join('');
    }

    const rows = Object.values(stats.players)
      .filter((p) => p.minutes > 0 || p.recovery + p.loss + p.shot + p.keyPass > 0)
      .sort((a, b) => Number(playerById(b.playerId).onField) - Number(playerById(a.playerId).onField) || a.number - b.number);
    els.statsTableBody.innerHTML = rows.map((p) => `<tr><td><strong>#${escapeHtml(p.number)}</strong> ${escapeHtml(playerById(p.playerId).name)}</td><td>${p.minutes}</td><td>${p.recovery}</td><td>${p.interception}</td><td>${p.loss}</td><td>${p.possessionBalance > 0 ? '+' : ''}${p.possessionBalance}</td><td>${p.duelPct}%</td><td>${p.shot}</td><td>${p.onTarget}</td><td>${p.goal}</td><td>${p.keyPass}</td><td>${p.assist}</td></tr>`).join('');

    const current = els.statsPlayerFilter.value;
    els.statsPlayerFilter.innerHTML = '<option value="all">Tutta la squadra</option>' + state.players.map((p) => `<option value="${p.id}">#${escapeHtml(p.number)} ${escapeHtml(p.name)}</option>`).join('');
    els.statsPlayerFilter.value = current && (current === 'all' || playerById(current)) ? current : 'all';
  }

  function renderTimeline() {
    const types = [...new Set(state.events.map((e) => e.type))];
    els.timelineFilterButtons.innerHTML = ['all', ...types].map((type) => `<button data-filter="${type}" class="${state.timelineFilter === type ? 'active' : ''}">${type === 'all' ? 'Tutti gli eventi' : escapeHtml((Engine.EVENT_DEFS[type] || {}).label || type)}</button>`).join('');
    const map = playersById();
    const events = [...state.events].reverse().filter((e) => state.timelineFilter === 'all' || e.type === state.timelineFilter);
    if (!events.length) {
      els.fullTimeline.className = 'panel full-timeline empty-state';
      els.fullTimeline.textContent = 'Nessun evento registrato.';
      return;
    }
    els.fullTimeline.className = 'panel full-timeline';
    els.fullTimeline.innerHTML = events.map((e) => {
      const p = map[e.playerId];
      return `<div class="timeline-row ${e.voided ? 'voided' : ''}"><strong class="event-minute">${minuteLabel(e.matchSecond)}</strong><span class="event-player">${p ? `#${escapeHtml(p.number)}` : '—'}</span><div class="event-copy"><strong>${escapeHtml(Engine.describeEvent(e, map))}</strong><span>${e.voided ? 'annullato · ' : ''}${escapeHtml(p ? p.name : state.match.awayName)}</span></div><div><div class="timeline-score">${escapeHtml(e.score || '')}</div><div class="timeline-action">A${escapeHtml(e.actionId || '—')}</div></div></div>`;
    }).join('');
  }

  function renderAll() {
    renderHeader(); renderPlayers(); renderRecent(); renderStats(); renderTimeline();
  }

  function nextActionId(type, second) {
    const last = [...state.events].reverse().find((e) => !e.voided);
    if (!last) return state.nextActionId++;
    const previousEnds = (Engine.EVENT_DEFS[last.type] || {}).endsAction;
    if (!previousEnds && type !== 'opponent_goal' && second - last.matchSecond <= 20) return last.actionId;
    return state.nextActionId++;
  }

  function makeId() {
    return window.crypto && crypto.randomUUID ? crypto.randomUUID() : `e-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function recordEvent(type, outcome = null, zone = null, extra = {}) {
    syncClockState();
    const second = nowSecond();
    const playerId = extra.playerId || state.selectedPlayerId;
    if (type !== 'opponent_goal' && !playerId) { showToast('Seleziona prima un giocatore'); return; }
    const actionId = nextActionId(type, second);

    if (type === 'shot' && outcome === 'goal') state.match.homeScore += 1;
    if (type === 'opponent_goal') state.match.awayScore += 1;

    const event = {
      id: makeId(),
      createdAt: new Date().toISOString(),
      matchSecond: second,
      half: state.match.half,
      playerId: playerId || null,
      type,
      outcome,
      zone: zone || null,
      score: `${state.match.homeScore}-${state.match.awayScore}`,
      actionId,
      relatedPlayerId: extra.relatedPlayerId || null,
      assistPlayerId: null,
      originPlayerId: null,
      voided: false
    };

    if (type === 'shot' && outcome === 'goal') {
      const prior = validEvents().filter((e) => e.actionId === actionId && second - e.matchSecond <= 15);
      const keyPass = [...prior].reverse().find((e) => e.type === 'key_pass' && e.playerId !== playerId);
      const origin = prior.find((e) => (e.type === 'recovery' || e.type === 'interception') && second - e.matchSecond <= 12);
      if (keyPass) event.assistPlayerId = keyPass.playerId;
      if (origin) event.originPlayerId = origin.playerId;
    }

    state.events.push(event);
    state.selectedPlayerId = null;
    pendingEvent = null;
    persist();
    renderAll();
    const label = (Engine.EVENT_DEFS[type] || {}).label || type;
    showToast(`${label} registrato`);
  }

  function undoLast() {
    const event = [...state.events].reverse().find((e) => !e.voided);
    if (!event) { showToast('Nessun evento da annullare'); return; }
    event.voided = true;
    if (event.type === 'shot' && event.outcome === 'goal') state.match.homeScore = Math.max(0, state.match.homeScore - 1);
    if (event.type === 'opponent_goal') state.match.awayScore = Math.max(0, state.match.awayScore - 1);
    if (event.type === 'substitution') {
      const outgoing = playerById(event.playerId);
      const incoming = playerById(event.relatedPlayerId);
      const outgoingStint = [...outgoing.stints].reverse().find((s) => s.out === event.matchSecond);
      if (outgoingStint) outgoingStint.out = null;
      if (incoming.stints.length && incoming.stints[incoming.stints.length - 1].in === event.matchSecond) incoming.stints.pop();
      outgoing.onField = true;
      incoming.onField = false;
    }
    persist(); renderAll(); showToast('Ultimo evento annullato');
  }

  function openSubstitution() {
    selectedSubOut = null; selectedSubIn = null; els.confirmSub.disabled = true;
    els.subOutList.innerHTML = state.players.filter((p) => p.onField).map((p) => `<button data-sub-out="${p.id}">#${escapeHtml(p.number)}<br><small>${escapeHtml(p.name)}</small></button>`).join('');
    els.subInList.innerHTML = state.players.filter((p) => !p.onField).map((p) => `<button data-sub-in="${p.id}">#${escapeHtml(p.number)}<br><small>${escapeHtml(p.name)}</small></button>`).join('');
    setSheet(els.subSheet, true);
  }

  function confirmSubstitution() {
    if (!selectedSubOut || !selectedSubIn) return;
    syncClockState();
    const second = nowSecond();
    const outgoing = playerById(selectedSubOut);
    const incoming = playerById(selectedSubIn);
    const openStint = [...outgoing.stints].reverse().find((s) => s.out == null);
    if (openStint) openStint.out = second;
    incoming.stints.push({ in: second, out: null });
    outgoing.onField = false;
    incoming.onField = true;
    setSheet(els.subSheet, false);
    recordEvent('substitution', null, null, { playerId: outgoing.id, relatedPlayerId: incoming.id });
  }

  function openSetup() {
    els.homeNameInput.value = state.match.homeName;
    els.awayNameInput.value = state.match.awayName;
    els.rosterEditor.innerHTML = state.players.map((p) => `<div class="roster-row"><label>Numero<input type="number" min="1" max="99" value="${escapeHtml(p.number)}" data-roster-number="${p.id}"></label><label>Nome<input maxlength="24" value="${escapeHtml(p.name)}" data-roster-name="${p.id}" placeholder="Giocatore"></label></div>`).join('');
    setSheet(els.setupSheet, true);
  }

  function saveSetup() {
    state.match.homeName = els.homeNameInput.value.trim() || 'Nostra squadra';
    state.match.awayName = els.awayNameInput.value.trim() || 'Avversari';
    $$('[data-roster-number]').forEach((input) => {
      const p = playerById(input.dataset.rosterNumber);
      p.number = Math.max(1, Math.min(99, Number(input.value) || p.number));
    });
    $$('[data-roster-name]').forEach((input) => { playerById(input.dataset.rosterName).name = input.value.trim(); });
    persist(); renderAll(); setSheet(els.setupSheet, false); showToast('Configurazione salvata');
  }

  function download(name, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = name; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportName(extension) {
    const safe = state.match.homeName.toLowerCase().replace(/[^a-z0-9à-ÿ]+/gi, '-').replace(/(^-|-$)/g, '') || 'squadra';
    return `scout-${safe}-${new Date().toISOString().slice(0, 10)}.${extension}`;
  }

  function toggleTimer() {
    if (state.match.running) {
      state.match.elapsed = nowSecond();
      state.match.running = false;
      state.match.startedAt = null;
    } else {
      state.match.running = true;
      state.match.startedAt = Date.now();
    }
    persist(); renderHeader();
  }

  function switchHalf() {
    if (state.match.half === 2) return;
    syncClockState();
    state.match.elapsed = Math.max(state.match.elapsed, 45 * 60);
    state.match.half = 2;
    persist(); renderHeader(); showToast('Secondo tempo impostato');
  }

  function bindEvents() {
    els.timerToggle.addEventListener('click', toggleTimer);
    els.halfButton.addEventListener('click', switchHalf);
    $('#undoButton').addEventListener('click', undoLast);
    $('#opponentGoalButton').addEventListener('click', () => recordEvent('opponent_goal'));
    $('#substitutionButton').addEventListener('click', openSubstitution);
    $('#settingsButton').addEventListener('click', openSetup);
    $('#saveSetup').addEventListener('click', saveSetup);
    els.confirmSub.addEventListener('click', confirmSubstitution);

    els.playerGrid.addEventListener('click', (event) => {
      const card = event.target.closest('[data-player]');
      if (card) { state.selectedPlayerId = card.dataset.player; renderPlayers(); return; }
      if (event.target.closest('#benchToggle')) els.playerGrid.classList.toggle('show-bench');
    });

    $$('.event-button').forEach((button) => button.addEventListener('click', () => {
      if (!state.selectedPlayerId) return;
      if (button.dataset.special === 'shot') { setSheet(els.shotSheet, true); return; }
      const type = button.dataset.type;
      const outcome = button.dataset.outcome || null;
      if ((Engine.EVENT_DEFS[type] || {}).needsZone) {
        pendingEvent = { type, outcome };
        setSheet(els.zoneSheet, true);
      } else recordEvent(type, outcome);
    }));

    $$('[data-zone]').forEach((button) => button.addEventListener('click', () => {
      if (!pendingEvent) return;
      setSheet(els.zoneSheet, false);
      recordEvent(pendingEvent.type, pendingEvent.outcome, button.dataset.zone || null);
    }));

    $$('[data-shot]').forEach((button) => button.addEventListener('click', () => {
      setSheet(els.shotSheet, false);
      recordEvent('shot', button.dataset.shot);
    }));

    $$('.sheet-cancel').forEach((button) => button.addEventListener('click', () => {
      const backdrop = button.closest('.sheet-backdrop');
      setSheet(backdrop, false); pendingEvent = null;
    }));

    [els.zoneSheet, els.shotSheet, els.subSheet, els.setupSheet].forEach((sheet) => sheet.addEventListener('click', (event) => {
      if (event.target === sheet) { setSheet(sheet, false); pendingEvent = null; }
    }));

    els.subOutList.addEventListener('click', (event) => {
      const button = event.target.closest('[data-sub-out]'); if (!button) return;
      selectedSubOut = button.dataset.subOut;
      $$('button', els.subOutList).forEach((b) => b.classList.toggle('selected', b === button));
      els.confirmSub.disabled = !(selectedSubOut && selectedSubIn);
    });
    els.subInList.addEventListener('click', (event) => {
      const button = event.target.closest('[data-sub-in]'); if (!button) return;
      selectedSubIn = button.dataset.subIn;
      $$('button', els.subInList).forEach((b) => b.classList.toggle('selected', b === button));
      els.confirmSub.disabled = !(selectedSubOut && selectedSubIn);
    });

    $$('.nav-item').forEach((button) => button.addEventListener('click', () => {
      $$('.nav-item').forEach((item) => item.classList.toggle('active', item === button));
      $$('.view').forEach((view) => view.classList.toggle('active', view.id === button.dataset.view));
      if (button.dataset.view === 'statsView') renderStats();
      if (button.dataset.view === 'timelineView') renderTimeline();
    }));

    els.statsPlayerFilter.addEventListener('change', renderStats);
    els.timelineFilterButtons.addEventListener('click', (event) => {
      const button = event.target.closest('[data-filter]'); if (!button) return;
      state.timelineFilter = button.dataset.filter; renderTimeline();
    });
    $('#clearFilters').addEventListener('click', () => { state.timelineFilter = 'all'; renderTimeline(); });

    $('#exportJson').addEventListener('click', () => download(exportName('json'), JSON.stringify(state, null, 2), 'application/json'));
    $('#exportCsv').addEventListener('click', () => download(exportName('csv'), '\ufeff' + Engine.toCsv(state), 'text/csv;charset=utf-8'));
    $('#importJson').addEventListener('change', (event) => {
      const file = event.target.files[0]; if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const imported = JSON.parse(reader.result);
          if (!imported.match || !Array.isArray(imported.players) || !Array.isArray(imported.events)) throw new Error('Formato non valido');
          imported.match.running = false; imported.match.startedAt = null;
          state = imported; persist(); renderAll(); showToast('Backup importato');
        } catch (_) { showToast('File JSON non valido'); }
      };
      reader.readAsText(file);
      event.target.value = '';
    });
    $('#newMatch').addEventListener('click', () => {
      if (!window.confirm('Azzero punteggio, cronometro ed eventi? La rosa resterà disponibile.')) return;
      const names = state.players.map((p) => ({ number: p.number, name: p.name }));
      state = initialState();
      state.match.homeName = els.homeName.textContent;
      state.match.awayName = els.awayName.textContent;
      state.players.forEach((p, i) => Object.assign(p, names[i] || {}));
      persist(); renderAll(); showToast('Nuova partita pronta');
    });

    window.addEventListener('beforeunload', persist);
    window.addEventListener('keydown', (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); undoLast(); }
      if (event.key === 'Escape') $$('.sheet-backdrop:not([hidden])').forEach((sheet) => setSheet(sheet, false));
    });
  }

  bindEvents();
  renderAll();
  setInterval(renderHeader, 500);

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  }
})();

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.ScoutEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const EVENT_DEFS = {
    recovery: { label: 'Recupero', family: 'defense', needsZone: true },
    interception: { label: 'Intercetto', family: 'defense', needsZone: true },
    loss: { label: 'Palla persa', family: 'possession', needsZone: true, endsAction: true },
    duel: { label: 'Duello', family: 'defense' },
    dribble: { label: 'Dribbling', family: 'attack' },
    key_pass: { label: 'Passaggio chiave', family: 'creation' },
    cross: { label: 'Cross', family: 'creation' },
    foul: { label: 'Fallo', family: 'discipline' },
    card: { label: 'Cartellino', family: 'discipline' },
    shot: { label: 'Tiro', family: 'finishing' },
    save: { label: 'Parata', family: 'goalkeeping' },
    substitution: { label: 'Sostituzione', family: 'admin' },
    opponent_goal: { label: 'Gol avversario', family: 'admin', endsAction: true }
  };

  const OUTCOME_LABELS = {
    won: 'vinto', lost: 'perso', success: 'riuscito', fail: 'fallito',
    committed: 'fatto', suffered: 'subito', yellow: 'giallo', red: 'rosso',
    second_yellow: 'secondo giallo', goal: 'gol', saved: 'parato',
    off_target: 'fuori', woodwork: 'legno', blocked: 'respinto',
    held: 'bloccata', parried: 'respinta'
  };

  function pct(a, b) {
    return b ? Math.round((a / b) * 1000) / 10 : 0;
  }

  function blankPlayerStats(player) {
    return {
      playerId: player.id,
      number: player.number,
      name: player.name || `#${player.number}`,
      minutes: 0,
      recovery: 0,
      interception: 0,
      highRecovery: 0,
      loss: 0,
      dangerousLoss: 0,
      duelWon: 0,
      duelLost: 0,
      dribbleWon: 0,
      dribbleLost: 0,
      keyPass: 0,
      assist: 0,
      crossWon: 0,
      crossLost: 0,
      foulCommitted: 0,
      foulSuffered: 0,
      yellow: 0,
      red: 0,
      shot: 0,
      onTarget: 0,
      goal: 0,
      save: 0,
      possessionBalance: 0,
      dangerActions: 0,
      duelPct: 0,
      dribblePct: 0,
      crossPct: 0,
      shotAccuracy: 0,
      conversion: 0,
      recoveryPer90: 0,
      lossPer90: 0
    };
  }

  function minutesPlayed(player, currentSecond) {
    const stints = Array.isArray(player.stints) ? player.stints : [];
    const seconds = stints.reduce((sum, stint) => {
      const start = Number(stint.in) || 0;
      const end = stint.out == null ? currentSecond : Number(stint.out);
      return sum + Math.max(0, end - start);
    }, 0);
    return Math.round((seconds / 60) * 10) / 10;
  }

  function computeStats(events, players, currentSecond) {
    const map = {};
    players.forEach((p) => {
      map[p.id] = blankPlayerStats(p);
      map[p.id].minutes = minutesPlayed(p, currentSecond);
    });

    const team = {
      recovery: 0, interception: 0, highRecovery: 0, loss: 0,
      shot: 0, onTarget: 0, goal: 0, keyPass: 0, assist: 0,
      duelWon: 0, duelLost: 0, cards: 0, save: 0,
      possessionBalance: 0, duelPct: 0, shotAccuracy: 0, conversion: 0
    };

    events.filter((e) => !e.voided && e.playerId && map[e.playerId]).forEach((e) => {
      const s = map[e.playerId];
      switch (e.type) {
        case 'recovery':
          s.recovery += 1;
          if (e.zone === 'attack') s.highRecovery += 1;
          break;
        case 'interception':
          s.interception += 1;
          s.recovery += 1;
          if (e.zone === 'attack') s.highRecovery += 1;
          break;
        case 'loss':
          s.loss += 1;
          if (e.zone === 'defense') s.dangerousLoss += 1;
          break;
        case 'duel':
          if (e.outcome === 'won') s.duelWon += 1;
          else s.duelLost += 1;
          break;
        case 'dribble':
          if (e.outcome === 'success') s.dribbleWon += 1;
          else { s.dribbleLost += 1; s.loss += 1; }
          break;
        case 'key_pass':
          s.keyPass += 1;
          break;
        case 'cross':
          if (e.outcome === 'success') s.crossWon += 1;
          else s.crossLost += 1;
          break;
        case 'foul':
          if (e.outcome === 'committed') s.foulCommitted += 1;
          else s.foulSuffered += 1;
          break;
        case 'card':
          if (e.outcome === 'red' || e.outcome === 'second_yellow') s.red += 1;
          else s.yellow += 1;
          break;
        case 'shot':
          s.shot += 1;
          if (e.outcome === 'goal' || e.outcome === 'saved') s.onTarget += 1;
          if (e.outcome === 'goal') s.goal += 1;
          break;
        case 'save':
          s.save += 1;
          break;
      }
      if (e.assistPlayerId && map[e.assistPlayerId]) map[e.assistPlayerId].assist += 1;
      if (e.originPlayerId && map[e.originPlayerId]) map[e.originPlayerId].dangerActions += 1;
    });

    Object.values(map).forEach((s) => {
      s.possessionBalance = s.recovery - s.loss;
      s.duelPct = pct(s.duelWon, s.duelWon + s.duelLost);
      s.dribblePct = pct(s.dribbleWon, s.dribbleWon + s.dribbleLost);
      s.crossPct = pct(s.crossWon, s.crossWon + s.crossLost);
      s.shotAccuracy = pct(s.onTarget, s.shot);
      s.conversion = pct(s.goal, s.shot);
      s.recoveryPer90 = s.minutes ? Math.round((s.recovery / s.minutes) * 900) / 10 : 0;
      s.lossPer90 = s.minutes ? Math.round((s.loss / s.minutes) * 900) / 10 : 0;
      team.recovery += s.recovery;
      team.interception += s.interception;
      team.highRecovery += s.highRecovery;
      team.loss += s.loss;
      team.shot += s.shot;
      team.onTarget += s.onTarget;
      team.goal += s.goal;
      team.keyPass += s.keyPass;
      team.assist += s.assist;
      team.duelWon += s.duelWon;
      team.duelLost += s.duelLost;
      team.cards += s.yellow + s.red;
      team.save += s.save;
    });
    team.possessionBalance = team.recovery - team.loss;
    team.duelPct = pct(team.duelWon, team.duelWon + team.duelLost);
    team.shotAccuracy = pct(team.onTarget, team.shot);
    team.conversion = pct(team.goal, team.shot);
    return { players: map, team };
  }

  function describeEvent(event, playersById) {
    const def = EVENT_DEFS[event.type] || { label: event.type };
    let detail = def.label;
    if (event.outcome) detail += ` · ${OUTCOME_LABELS[event.outcome] || event.outcome}`;
    if (event.zone) {
      const zones = { defense: 'difesa', midfield: 'centro', attack: 'attacco' };
      detail += ` · ${zones[event.zone] || event.zone}`;
    }
    if (event.type === 'substitution' && event.relatedPlayerId) {
      const incoming = playersById[event.relatedPlayerId];
      detail = `Esce → entra #${incoming ? incoming.number : '?'}`;
    }
    return detail;
  }

  function toCsv(state) {
    const players = Object.fromEntries(state.players.map((p) => [p.id, p]));
    const headers = ['id','secondo','minuto','tempo','numero','giocatore','evento','esito','zona','punteggio','azione','assist','origine','annullato'];
    const q = (value) => `"${String(value == null ? '' : value).replace(/"/g, '""')}"`;
    const rows = state.events.map((e) => {
      const p = players[e.playerId];
      const assist = players[e.assistPlayerId];
      const origin = players[e.originPlayerId];
      return [
        e.id, e.matchSecond, Math.floor(e.matchSecond / 60) + 1, e.half,
        p ? p.number : '', p ? p.name : '', e.type, e.outcome || '', e.zone || '',
        e.score || '', e.actionId || '', assist ? assist.number : '', origin ? origin.number : '', Boolean(e.voided)
      ].map(q).join(',');
    });
    return [headers.join(','), ...rows].join('\n');
  }

  return { EVENT_DEFS, OUTCOME_LABELS, pct, computeStats, describeEvent, toCsv, minutesPlayed };
});

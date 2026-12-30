import { STONES_PER_TEAM, TEAMS } from './config.js';
import { distanceToButton, isCountingInHouse } from './sheet.js';

export function createMatchState(totalEnds = 8) {
  const hammerTeam = TEAMS.RED;
  const firstTurn = 1 - hammerTeam;
  return {
    totalEnds,
    currentEnd: 1,
    hammerTeam,
    currentTurn: firstTurn,
    stonesRemaining: [STONES_PER_TEAM, STONES_PER_TEAM],
    scores: [[], []],
    endHammers: [],
    totals: [0, 0],
    phase: firstTurn === TEAMS.RED ? 'AIM' : 'AI_THINK',
    lastEndResult: null,
    winner: null,
  };
}

export function computeHouseStandings(stones) {
  const counting = stones
    .filter((s) => isCountingInHouse(s))
    .map((s) => ({
      stone: s,
      dist: distanceToButton(s.x, s.y),
    }))
    .sort((a, b) => a.dist - b.dist);

  if (counting.length === 0) {
    return {
      counting: [],
      shotTeam: null,
      count: 0,
    };
  }

  const shotTeam = counting[0].stone.team;
  let count = 0;
  for (const entry of counting) {
    if (entry.stone.team === shotTeam) count++;
    else break;
  }

  return {
    counting,
    shotTeam,
    count,
  };
}

export function advanceTurnInEnd(match) {
  const totalLeft = match.stonesRemaining[0] + match.stonesRemaining[1];
  if (totalLeft <= 0) {
    return false;
  }
  const other = 1 - match.currentTurn;
  if (match.stonesRemaining[other] > 0) {
    match.currentTurn = other;
  }
  match.phase = match.currentTurn === TEAMS.RED ? 'AIM' : 'AI_THINK';
  return true;
}

export function finishCurrentEnd(match, stones) {
  const standings = computeHouseStandings(stones);
  match.endHammers.push(match.hammerTeam);

  if (standings.shotTeam === null) {
    match.scores[TEAMS.RED].push(0);
    match.scores[TEAMS.GOLD].push(0);
    match.lastEndResult = {
      end: match.currentEnd,
      winner: null,
      points: 0,
      blank: true,
      hammerTeam: match.hammerTeam,
    };
  } else {
    const winTeam = standings.shotTeam;
    const loseTeam = 1 - winTeam;
    match.scores[winTeam].push(standings.count);
    match.scores[loseTeam].push(0);
    match.totals[winTeam] += standings.count;
    match.lastEndResult = {
      end: match.currentEnd,
      winner: winTeam,
      points: standings.count,
      blank: false,
      hammerTeam: match.hammerTeam,
    };
    // Scoring team concedes hammer to the opponent
    match.hammerTeam = loseTeam;
  }

  const finishedScheduled = match.currentEnd >= match.totalEnds;
  if (finishedScheduled && match.totals[0] !== match.totals[1]) {
    match.phase = 'MATCH_OVER';
    match.winner = match.totals[0] > match.totals[1] ? TEAMS.RED : TEAMS.GOLD;
  } else {
    match.phase = 'END_SUMMARY';
  }
}

export function startNextEnd(match) {
  match.currentEnd += 1;
  match.stonesRemaining = [STONES_PER_TEAM, STONES_PER_TEAM];
  match.currentTurn = 1 - match.hammerTeam;
  match.phase = match.currentTurn === TEAMS.RED ? 'AIM' : 'AI_THINK';
}

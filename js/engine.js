/* ============================================================================
   engine.js  -  the RULES of Oware (Abapa version).

   Nothing in this file draws anything. It only knows the board, the seeds
   and the rules, which means students can restyle the whole game without
   ever touching it.

   BOARD LAYOUT (12 pits, numbered 0-11)

        North's row (player 1)     11  10   9   8   7   6      <- sown right-to-left
        South's row (player 0)      0   1   2   3   4   5      <- sown left-to-right

   Seeds always move COUNTER-CLOCKWISE:  0 -> 1 -> ... -> 5 -> 6 -> ... -> 11 -> 0
   Player 0 ("South") owns pits 0-5.  Player 1 ("North") owns pits 6-11.
   ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(); }
  else { root.OwareEngine = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var PITS = 12;
  var WIN_SCORE = 25;      // capture 25 or more seeds and you win
  var QUIET_LIMIT = 150;   // safety net: this many moves with no capture ends the game

  /** Which player owns pit i?  0 = South, 1 = North. */
  function ownerOf(i) { return i < 6 ? 0 : 1; }

  /** How many seeds are sitting on one player's side? */
  function seedsOn(pits, player) {
    var start = player === 0 ? 0 : 6, total = 0;
    for (var i = start; i < start + 6; i++) total += pits[i];
    return total;
  }

  /** A text fingerprint of the position (used to spot endless repetition). */
  function positionKey(pits, turn) { return pits.join(',') + '|' + turn; }

  /** Build a game state from scratch (also used by the tutorial for set-ups). */
  function createState(pits, scores, turn) {
    var s = {
      pits: pits.slice(),
      scores: (scores || [0, 0]).slice(),
      turn: turn || 0,
      over: false, winner: null, endReason: null,
      seen: {}, quiet: 0
    };
    s.seen[positionKey(s.pits, s.turn)] = 1;
    return s;
  }

  /** A brand-new game: 4 seeds in every pit, South to move. */
  function newGame() {
    return createState([4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4], [0, 0], 0);
  }

  function cloneState(s) {
    return {
      pits: s.pits.slice(), scores: s.scores.slice(), turn: s.turn,
      over: s.over, winner: s.winner, endReason: s.endReason,
      seen: Object.assign({}, s.seen), quiet: s.quiet
    };
  }

  /**
   * Lift every seed out of pit `from` and drop them one by one into the
   * following pits. If there are 12 or more seeds we skip the starting pit.
   * Returns the new pits, the list of pits that received a seed (in order),
   * and the pit that got the LAST seed.
   */
  function sowSeeds(pits, from) {
    var out = pits.slice();
    var n = out[from];
    out[from] = 0;
    var path = [], i = from;
    while (n > 0) {
      i = (i + 1) % PITS;
      if (i === from) continue;      // never drop a seed back into the pit we started from
      out[i] += 1;
      path.push(i);
      n--;
    }
    return { pits: out, path: path, last: i };
  }

  /**
   * Capturing: if the last seed landed on the OPPONENT's side and that pit now
   * holds exactly 2 or 3 seeds, take them. Then step backwards pit by pit and
   * keep taking while the pits are still on the opponent's side with 2 or 3.
   */
  function findCaptures(pits, last, player) {
    var opp = 1 - player, caps = [], i = last;
    while (ownerOf(i) === opp && (pits[i] === 2 || pits[i] === 3)) {
      caps.push({ pit: i, count: pits[i] });
      i = (i + 11) % PITS;           // one pit backwards
    }
    return caps;
  }

  /**
   * Which pits may the player to move choose?
   * Rule: if the opponent has NO seeds, you must make a move that gives them some.
   */
  function legalMoves(state) {
    if (state.over) return [];
    var p = state.turn, opp = 1 - p, start = p === 0 ? 0 : 6, mine = [];
    for (var i = start; i < start + 6; i++) if (state.pits[i] > 0) mine.push(i);
    if (seedsOn(state.pits, opp) === 0) {
      return mine.filter(function (m) {
        return seedsOn(sowSeeds(state.pits, m).pits, opp) > 0;
      });
    }
    return mine;
  }

  /** The game is over: decide the winner from the scores. */
  function finish(s, reason) {
    s.over = true;
    s.endReason = reason;
    s.winner = s.scores[0] > s.scores[1] ? 0 : (s.scores[1] > s.scores[0] ? 1 : null);
  }

  /** Each player keeps the seeds that are still on their own side. */
  function sweepOwnSides(s) {
    var info = { pits: s.pits.slice(), gain: [seedsOn(s.pits, 0), seedsOn(s.pits, 1)] };
    s.scores[0] += info.gain[0];
    s.scores[1] += info.gain[1];
    s.pits = s.pits.map(function () { return 0; });
    return info;
  }

  /**
   * Play a move. Returns null if the move is not allowed, otherwise a result:
   *   { player, from, seeds, path, last, captures:[{pit,count}], grandSlam,
   *     sweep, state }      <- `state` is the NEW state (the old one is untouched)
   * `opts.fast` skips repetition tracking (used by the AI when searching).
   */
  function applyMove(state, pit, opts) {
    var fast = !!(opts && opts.fast);
    if (state.over) return null;
    if (legalMoves(state).indexOf(pit) === -1) return null;

    var s = fast
      ? { pits: state.pits.slice(), scores: state.scores.slice(), turn: state.turn,
          over: false, winner: null, endReason: null, seen: state.seen, quiet: state.quiet }
      : cloneState(state);

    var player = s.turn, opp = 1 - player;
    var seeds = s.pits[pit];
    var sw = sowSeeds(s.pits, pit);
    s.pits = sw.pits;

    var caps = findCaptures(s.pits, sw.last, player);
    var total = caps.reduce(function (a, c) { return a + c.count; }, 0);
    var grandSlam = false;
    // "Grand slam": a move that would capture EVERY seed on the opponent's side
    // is allowed, but nothing is captured.
    if (caps.length && total === seedsOn(s.pits, opp)) { grandSlam = true; caps = []; total = 0; }
    caps.forEach(function (c) { s.pits[c.pit] = 0; });
    s.scores[player] += total;
    s.quiet = total > 0 ? 0 : s.quiet + 1;
    s.turn = opp;

    var res = { player: player, from: pit, seeds: seeds, path: sw.path, last: sw.last,
                captures: caps, grandSlam: grandSlam, sweep: null, state: s };

    // ---- Has the game ended? ----
    if (s.scores[0] >= WIN_SCORE || s.scores[1] >= WIN_SCORE) {
      finish(s, 'score');
    } else if (legalMoves(s).length === 0) {
      // The player to move cannot move: everybody keeps their own side.
      res.sweep = sweepOwnSides(s);
      finish(s, 'blocked');
    } else if (!fast) {
      var key = positionKey(s.pits, s.turn);
      s.seen[key] = (s.seen[key] || 0) + 1;
      if (s.seen[key] >= 3 || s.quiet >= QUIET_LIMIT) {
        res.sweep = sweepOwnSides(s);
        finish(s, 'repetition');
      }
    }
    return res;
  }

  return {
    PITS: PITS, WIN_SCORE: WIN_SCORE,
    ownerOf: ownerOf, seedsOn: seedsOn,
    newGame: newGame, createState: createState, cloneState: cloneState,
    legalMoves: legalMoves, applyMove: applyMove
  };
});

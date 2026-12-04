/* ============================================================================
   ai.js  -  the "thinking" part: powers the Hint button and the computer player.

   It looks a few moves ahead (a classic "minimax" search with alpha-beta
   pruning, written in the "negamax" style) and prefers moves that leave it
   with more captured seeds than the opponent.
   ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(require('./engine.js')); }
  else { root.OwareAI = factory(root.OwareEngine); }
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';

  /** Score a position from the point of view of the player to move. */
  function evaluate(s) {
    var me = s.turn, opp = 1 - me;
    return (s.scores[me] - s.scores[opp]) * 10 + (E.seedsOn(s.pits, me) - E.seedsOn(s.pits, opp)) * 0.4;
  }

  function negamax(s, depth, alpha, beta) {
    if (s.over) {
      if (s.winner === null) return 0;
      return s.winner === s.turn ? 1000 + depth : -(1000 + depth);
    }
    if (depth === 0) return evaluate(s);
    var moves = E.legalMoves(s), best = -Infinity;
    for (var k = 0; k < moves.length; k++) {
      var r = E.applyMove(s, moves[k], { fast: true });
      var v = -negamax(r.state, depth - 1, -beta, -alpha);
      if (v > best) best = v;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  }

  /** Every legal move with a score (best first). */
  function rankMoves(state, depth) {
    var ranked = E.legalMoves(state).map(function (m) {
      var r = E.applyMove(state, m, { fast: true });
      var captured = r.captures.reduce(function (a, c) { return a + c.count; }, 0);
      return { move: m, captured: captured, value: -negamax(r.state, depth - 1, -Infinity, Infinity) };
    });
    ranked.sort(function (a, b) { return b.value - a.value; });
    return ranked;
  }

  function pickRandom(list) { return list[Math.floor(Math.random() * list.length)]; }

  /** The computer's choice. level = 'easy' | 'normal' */
  function chooseMove(state, level) {
    var moves = E.legalMoves(state);
    if (!moves.length) return null;
    if (level === 'easy') {
      if (Math.random() < 0.35) return pickRandom(moves);          // sometimes just guess
      var quick = rankMoves(state, 1);                              // otherwise grab the biggest capture
      return pickRandom(quick.filter(function (q) { return q.value === quick[0].value; })).move;
    }
    var ranked = rankMoves(state, 4);
    return pickRandom(ranked.filter(function (q) { return q.value === ranked[0].value; })).move;
  }

  /** A suggestion for the Hint button. */
  function hint(state) {
    var ranked = rankMoves(state, 5);
    if (!ranked.length) return null;
    var best = ranked[0];
    return { move: best.move, captured: best.captured, seeds: state.pits[best.move] };
  }

  return { chooseMove: chooseMove, hint: hint, rankMoves: rankMoves };
});

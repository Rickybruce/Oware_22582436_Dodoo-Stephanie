/* ============================================================================
   tests.js  -  checks that the rules in engine.js behave correctly.
   Run in a browser:  open tests/engine.test.html
   Run in a terminal: node tests/tests.js
   ========================================================================== */
(function () {
  var isNode = typeof module === 'object' && module.exports;
  var E = isNode ? require('../js/engine.js') : window.OwareEngine;
  var AI = isNode ? require('../js/ai.js') : window.OwareAI;
  var results = [];

  function test(name, fn) {
    try { fn(); results.push({ name: name, ok: true }); }
    catch (e) { results.push({ name: name, ok: false, msg: e.message }); }
  }
  function eq(actual, expected, label) {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error((label || 'value') + ': expected ' + JSON.stringify(expected) + ' but got ' + JSON.stringify(actual));
    }
  }

  test('new game: 12 pits with 4 seeds each, South to move', function () {
    var s = E.newGame();
    eq(s.pits, [4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4]); eq(s.turn, 0); eq(s.scores, [0, 0]);
  });

  test('opening move sows counter-clockwise and passes the turn', function () {
    var r = E.applyMove(E.newGame(), 0);
    eq(r.state.pits, [0, 5, 5, 5, 5, 4, 4, 4, 4, 4, 4, 4]); eq(r.state.turn, 1);
  });

  test('cannot play an empty pit or the opponent\'s pit', function () {
    var s = E.createState([0, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4], [0, 0], 0);
    eq(E.applyMove(s, 0), null, 'empty pit');
    eq(E.applyMove(s, 7), null, 'opponent pit');
  });

  test('single capture: last seed makes 3 on the opponent\'s side', function () {
    var s = E.createState([4, 4, 0, 3, 4, 4, 2, 4, 4, 4, 4, 4], [0, 0], 0);
    var r = E.applyMove(s, 3);
    eq(r.captures, [{ pit: 6, count: 3 }]); eq(r.state.scores, [3, 0]); eq(r.state.pits[6], 0);
  });

  test('chain capture walks backwards through 2s and 3s', function () {
    var s = E.createState([4, 4, 4, 4, 4, 3, 1, 2, 1, 4, 4, 4], [0, 0], 0);
    var r = E.applyMove(s, 5);
    eq(r.captures.map(function (c) { return c.pit; }), [8, 7, 6]); eq(r.state.scores, [7, 0]);
  });

  test('no capture when the last seed lands on your OWN side', function () {
    var s = E.createState([1, 1, 0, 0, 0, 0, 2, 2, 2, 2, 2, 2], [0, 0], 0);
    var r = E.applyMove(s, 0);
    eq(r.captures, []); eq(r.state.scores, [0, 0]);
  });

  test('grand slam: capturing everything is allowed but captures nothing', function () {
    var s = E.createState([1, 0, 0, 0, 0, 3, 1, 2, 1, 0, 0, 0], [0, 0], 0);
    var r = E.applyMove(s, 5);
    eq(r.grandSlam, true); eq(r.captures, []); eq(r.state.scores, [0, 0]); eq(r.state.pits[8], 2);
  });

  test('12+ seeds skip the starting pit', function () {
    var s = E.createState([12, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1], [0, 0], 0);
    var r = E.applyMove(s, 0);
    eq(r.state.pits[0], 0, 'start pit stays empty'); eq(r.state.pits[1], 2, 'pit 1 gets two seeds');
  });

  test('feeding rule: with an empty opponent you must give them seeds', function () {
    var s = E.createState([1, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0, 0], [0, 0], 0);
    eq(E.legalMoves(s), [5]);
  });

  test('game ends when the player to move cannot move: each keeps their own side', function () {
    var s = E.createState([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2], [10, 10], 1);
    var r = E.applyMove(s, 11);
    eq(r.state.over, true); eq(r.state.endReason, 'blocked'); eq(r.state.scores, [12, 10]); eq(r.state.winner, 0);
  });

  test('reaching 25 captured seeds wins immediately', function () {
    var s = E.createState([4, 4, 4, 4, 4, 3, 1, 2, 1, 4, 4, 4], [20, 0], 0);
    var r = E.applyMove(s, 5);
    eq(r.state.over, true); eq(r.state.winner, 0); eq(r.state.endReason, 'score');
  });

  test('equal scores at the end is a draw', function () {
    // North plays its last 2 seeds onto South's side; South cannot feed, so South keeps them: 13 - 13
    var s = E.createState([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2], [11, 13], 1);
    var r = E.applyMove(s, 11);
    eq(r.state.over, true); eq(r.state.scores, [13, 13]); eq(r.state.winner, null);
  });

  test('1000 random games: seeds are conserved and every game ends', function () {
    for (var g = 0; g < 1000; g++) {
      var s = E.newGame(), moves = 0;
      while (!s.over) {
        var legal = E.legalMoves(s);
        if (!legal.length) throw new Error('game not over but no legal moves');
        var r = E.applyMove(s, legal[Math.floor(Math.random() * legal.length)]);
        s = r.state; moves++;
        var total = s.pits.reduce(function (a, b) { return a + b; }, 0) + s.scores[0] + s.scores[1];
        if (total !== 48) throw new Error('seeds not conserved: ' + total);
        if (moves > 2000) throw new Error('game did not end');
      }
    }
  });

  test('AI always returns a legal move (and is quick)', function () {
    var s = E.newGame(), t0 = Date.now();
    for (var i = 0; i < 12 && !s.over; i++) {
      var m = AI.chooseMove(s, 'normal');
      if (E.legalMoves(s).indexOf(m) === -1) throw new Error('illegal AI move ' + m);
      var h = AI.hint(s);
      if (E.legalMoves(s).indexOf(h.move) === -1) throw new Error('illegal hint ' + h.move);
      s = E.applyMove(s, m).state;
    }
    if (Date.now() - t0 > 20000) throw new Error('AI too slow');
  });

  // ---- report ----
  var failed = results.filter(function (r) { return !r.ok; }).length;
  var lines = results.map(function (r) { return (r.ok ? 'PASS  ' : 'FAIL  ') + r.name + (r.ok ? '' : '\n      -> ' + r.msg); });
  lines.push('', (results.length - failed) + ' passed, ' + failed + ' failed');
  if (isNode) { console.log(lines.join('\n')); if (failed) process.exit(1); }
  else {
    var pre = document.getElementById('out');
    pre.textContent = lines.join('\n'); pre.className = failed ? 'bad' : 'good';
  }
})();

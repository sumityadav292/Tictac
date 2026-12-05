(() => {
  "use strict";

  const cells = [...document.querySelectorAll(".cell")];
  const modeButtons = [...document.querySelectorAll(".mode")];
  const difficulty = document.getElementById("difficulty");
  const turnText = document.getElementById("turnText");
  const turnSymbol = document.getElementById("turnSymbol");
  const turnBanner = document.getElementById("turnBanner");
  const winLine = document.getElementById("winLine");
  const overlay = document.getElementById("resultOverlay");

  const wins = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];

  let board = Array(9).fill("");
  let player = "X";
  let mode = "computer";
  let over = false;
  let history = [];
  let round = 1;
  let soundOn = true;
  let audio = null;

  const score = { X: 0, O: 0, draw: 0, matches: 0 };

  function tone(freq = 440, duration = 0.08, type = "sine", volume = 0.03) {
    if (!soundOn) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audio ||= new AC();
      if (audio.state === "suspended") audio.resume();
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(volume, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start();
      osc.stop(audio.currentTime + duration);
    } catch (e) {}
  }

  function outcome(b) {
    for (const line of wins) {
      const [a, c, d] = line;
      if (b[a] && b[a] === b[c] && b[a] === b[d]) {
        return { winner: b[a], line };
      }
    }
    return b.every(Boolean) ? { winner: "draw", line: null } : null;
  }

  function updateScores() {
    document.getElementById("scoreX").textContent = score.X;
    document.getElementById("scoreO").textContent = score.O;
    document.getElementById("scoreDraw").textContent = score.draw;
    document.getElementById("matchesPlayed").textContent = score.matches;
    document.getElementById("winRate").textContent = score.matches
      ? Math.round((score.X / score.matches) * 100) + "%"
      : "0%";
  }

  function updateUI() {
    turnSymbol.textContent = player === "X" ? "×" : "○";
    turnSymbol.className = "turn-symbol " + player.toLowerCase();
    turnText.textContent = over
      ? "Round finished"
      : mode === "computer" && player === "O"
      ? "Computer move..."
      : mode === "computer"
      ? "Your turn (X)"
      : `Player ${player} turn`;

    turnBanner.style.borderColor =
      player === "X" ? "rgba(3, 105, 161, 0.35)" : "rgba(180, 83, 9, 0.35)";

    cells.forEach((c, i) => {
      c.disabled = over || !!board[i] || (mode === "computer" && player === "O");
      c.setAttribute(
        "aria-label",
        `Row ${Math.floor(i / 3) + 1} column ${i % 3 + 1}${board[i] ? ", " + board[i] : " empty"}`
      );
    });

    document.getElementById("undoMove").disabled = !history.length;
  }

  function render() {
    cells.forEach((c, i) => {
      c.innerHTML = board[i]
        ? `<span class="mark ${board[i].toLowerCase()}">${board[i] === "X" ? "×" : "○"}</span>`
        : "";
      c.classList.remove("winning");
    });
    winLine.style.opacity = "0";
    winLine.style.width = "0";
    updateUI();
  }

  function drawLine(line) {
    if (!line) return;
    const br = document.getElementById("board").getBoundingClientRect();
    const a = cells[line[0]].getBoundingClientRect();
    const b = cells[line[2]].getBoundingClientRect();
    const x = a.left + a.width / 2 - br.left;
    const y = a.top + a.height / 2 - br.top;
    const dx = b.left + b.width / 2 - br.left - x;
    const dy = b.top + b.height / 2 - br.top - y;
    winLine.style.left = x + "px";
    winLine.style.top = y + "px";
    winLine.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
    winLine.style.width = Math.hypot(dx, dy) + "px";
    winLine.style.opacity = "1";
  }

  function finish(result) {
    over = true;
    score.matches++;
    const title = document.getElementById("resultTitle");
    const message = document.getElementById("resultMessage");
    const icon = document.getElementById("resultIcon");

    if (result.winner === "draw") {
      score.draw++;
      title.textContent = "Draw";
      title.style.color = "var(--text)";
      icon.textContent = "=";
      message.textContent = "All squares are filled with no winning line.";
      tone(330, 0.18);
    } else {
      score[result.winner]++;
      title.textContent =
        mode === "computer" && result.winner === "O"
          ? "Computer Wins"
          : result.winner === "X"
          ? "Player X Wins"
          : "Player O Wins";
      title.style.color = result.winner === "X" ? "var(--accent-x)" : "var(--accent-o)";
      icon.textContent = result.winner === "X" ? "×" : "○";
      message.textContent =
        mode === "computer"
          ? result.winner === "X"
            ? "You completed three in a row."
            : "Computer completed three in a row."
          : `Player ${result.winner} completed three in a row.`;
      tone(523, 0.12, "triangle", 0.04);
      setTimeout(() => tone(659, 0.12, "triangle", 0.035), 95);
      setTimeout(() => tone(784, 0.18, "triangle", 0.035), 190);
    }

    result.line?.forEach((i) => cells[i].classList.add("winning"));
    drawLine(result.line);
    updateScores();
    updateUI();
    setTimeout(() => {
      overlay.hidden = false;
    }, 300);
  }

  function move(i, p = player) {
    if (over || board[i]) return false;
    history.push({ board: [...board], player, over });
    board[i] = p;
    tone(p === "X" ? 500 : 390, 0.07);
    const result = outcome(board);
    render();
    if (result) {
      finish(result);
      return true;
    }
    player = p === "X" ? "O" : "X";
    updateUI();
    return true;
  }

  function minimax(b, maximizing, depth) {
    const r = outcome(b);
    if (r) return r.winner === "O" ? 10 - depth : r.winner === "X" ? depth - 10 : 0;
    const empty = b.map((v, i) => (v ? null : i)).filter((i) => i !== null);
    let best = maximizing ? -Infinity : Infinity;
    for (const i of empty) {
      b[i] = maximizing ? "O" : "X";
      const s = minimax(b, !maximizing, depth + 1);
      b[i] = "";
      best = maximizing ? Math.max(best, s) : Math.min(best, s);
    }
    return best;
  }

  function bestMove() {
    const empty = board.map((v, i) => (v ? null : i)).filter((i) => i !== null);
    if (!empty.length) return null;
    if (difficulty.value === "easy") {
      return empty[Math.floor(Math.random() * empty.length)];
    }
    if (difficulty.value === "medium") {
      for (const i of empty) {
        board[i] = "O";
        const win = outcome(board)?.winner === "O";
        board[i] = "";
        if (win) return i;
      }
      for (const i of empty) {
        board[i] = "X";
        const block = outcome(board)?.winner === "X";
        board[i] = "";
        if (block) return i;
      }
      const pref = [4, 0, 2, 6, 8, 1, 3, 5, 7].filter((i) => empty.includes(i));
      return pref[Math.floor(Math.random() * Math.min(3, pref.length))];
    }
    let best = -Infinity;
    let choices = [];
    for (const i of empty) {
      board[i] = "O";
      const s = minimax(board, false, 0);
      board[i] = "";
      if (s > best) {
        best = s;
        choices = [i];
      } else if (s === best) {
        choices.push(i);
      }
    }
    return choices[Math.floor(Math.random() * choices.length)];
  }

  function aiMove() {
    if (over || mode !== "computer" || player !== "O") return;
    setTimeout(() => {
      if (over || mode !== "computer" || player !== "O") return;
      const i = bestMove();
      if (i !== null) move(i, "O");
    }, 360);
  }

  function newRound() {
    board = Array(9).fill("");
    player = "X";
    over = false;
    history = [];
    overlay.hidden = true;
    round++;
    document.getElementById("roundLabel").textContent = "Round " + String(round).padStart(2, "0");
    render();
    tone(600, 0.06, "triangle", 0.025);
  }

  function undo() {
    if (!history.length) return;
    overlay.hidden = true;
    let snap;
    const steps = mode === "computer" && history.length >= 2 ? 2 : 1;
    for (let i = 0; i < steps && history.length; i++) snap = history.pop();
    if (!snap) return;
    board = [...snap.board];
    player = snap.player;
    over = false;
    render();
    tone(280, 0.07);
  }

  cells.forEach((c) =>
    c.addEventListener("click", () => {
      if (mode === "computer" && player !== "X") return;
      if (move(Number(c.dataset.i)) && !over && mode === "computer" && player === "O") {
        aiMove();
      }
    })
  );

  modeButtons.forEach((b) =>
    b.addEventListener("click", () => {
      mode = b.dataset.mode;
      modeButtons.forEach((x) => x.classList.toggle("active", x === b));
      document.getElementById("playerOLabel").textContent =
        mode === "computer" ? "Computer / O" : "Player O";
      difficulty.disabled = mode === "friends";
      newRound();
    })
  );

  document.getElementById("newGame").addEventListener("click", newRound);
  document.getElementById("playAgain").addEventListener("click", newRound);
  document.getElementById("undoMove").addEventListener("click", undo);
  document.getElementById("resetScore").addEventListener("click", () => {
    score.X = score.O = score.draw = score.matches = 0;
    updateScores();
    newRound();
  });

  document.getElementById("soundToggle").addEventListener("click", (e) => {
    soundOn = !soundOn;
    e.currentTarget.textContent = soundOn ? "Sound: On" : "Sound: Off";
    if (soundOn) tone(640, 0.07);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key.toLowerCase() === "u" && !e.ctrlKey && !e.metaKey) undo();
    if (e.key === "Escape") overlay.hidden = true;
  });

  window.addEventListener("resize", () => {
    if (over) {
      const r = outcome(board);
      if (r?.line) drawLine(r.line);
    }
  });

  updateScores();
  render();
})();

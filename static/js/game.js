(() => {
  const FLAG_URL = (code) =>
    `https://cdn.jsdelivr.net/gh/lipis/flag-icons@main/flags/4x3/${code}.svg`;

  const gameEl = document.querySelector(".game");
  let regions;
  try { regions = JSON.parse(gameEl.dataset.regions); } catch { regions = ["All"]; }
  const totalRounds = parseInt(gameEl.dataset.rounds, 10) || 10;

  const flagImg = document.getElementById("flag-img");
  const scoreEl = document.getElementById("score");
  const roundEl = document.getElementById("round");
  const form = document.getElementById("guess-form");
  const input = document.getElementById("guess");
  const sugg = document.getElementById("suggestions");
  const result = document.getElementById("result");
  const resultTitle = document.getElementById("result-title");
  const resultText = document.getElementById("result-text");
  const playAgain = document.getElementById("play-again");

  let countries = [];
  let remaining = [];
  let current = null;
  let score = 0;
  let round = 0;
  let gameOver = false;
  let activeIdx = -1;

  async function loadCountries() {
    const params = new URLSearchParams();
    regions.forEach((r) => params.append("regions", r));
    const res = await fetch(`/api/countries?${params.toString()}`);
    countries = await res.json();
  }

  function resetDeck() {
    remaining = countries.slice();
    for (let i = remaining.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
    }
  }

  function nextFlag() {
    if (!remaining.length) return null;
    current = remaining.pop();
    round += 1;
    roundEl.textContent = round;
    flagImg.src = FLAG_URL(current.code);
    flagImg.alt = "Flag to guess";
    input.value = "";
    input.focus();
    closeSuggestions();
    return current;
  }

  function normalize(s) {
    return (s || "").trim().toLowerCase();
  }

  function renderSuggestions(matches) {
    sugg.innerHTML = "";
    activeIdx = -1;
    if (!matches.length) {
      closeSuggestions();
      return;
    }
    matches.slice(0, 8).forEach((c) => {
      const li = document.createElement("li");
      li.setAttribute("role", "option");
      li.dataset.name = c.name;
      li.textContent = c.name;
      li.addEventListener("mousedown", (e) => {
        e.preventDefault();
        input.value = c.name;
        closeSuggestions();
        input.focus();
      });
      sugg.appendChild(li);
    });
    sugg.classList.add("open");
  }

  function closeSuggestions() {
    sugg.classList.remove("open");
    sugg.innerHTML = "";
    activeIdx = -1;
  }

  function updateActive(delta) {
    const items = [...sugg.querySelectorAll("li")];
    if (!items.length) return;
    activeIdx = (activeIdx + delta + items.length) % items.length;
    items.forEach((el, i) => el.classList.toggle("active", i === activeIdx));
    items[activeIdx].scrollIntoView({ block: "nearest" });
  }

  function chooseActive() {
    const items = [...sugg.querySelectorAll("li")];
    if (activeIdx >= 0 && items[activeIdx]) {
      input.value = items[activeIdx].dataset.name;
      closeSuggestions();
      return true;
    }
    return false;
  }

  input.addEventListener("input", () => {
    const q = normalize(input.value);
    if (!q) {
      closeSuggestions();
      return;
    }
    const matches = countries.filter((c) => normalize(c.name).includes(q));
    renderSuggestions(matches);
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      updateActive(1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      updateActive(-1);
    } else if (e.key === "Enter") {
      if (chooseActive()) e.preventDefault();
    } else if (e.key === "Escape") {
      closeSuggestions();
    }
  });

  document.addEventListener("click", (e) => {
    if (!sugg.contains(e.target) && e.target !== input) closeSuggestions();
  });

  async function submitGuess() {
    if (gameOver || !current) return;
    const guess = input.value;
    if (!guess.trim()) return;

    const res = await fetch("/api/guess", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: current.code, guess }),
    });
    const data = await res.json();

    if (data.correct) {
      score += 1;
      scoreEl.textContent = score;
      if (round >= totalRounds || !remaining.length) {
        winGame();
      } else {
        nextFlag();
      }
    } else {
      loseGame(data.answer);
    }
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    submitGuess();
  });

  function showResult(winner, title, text) {
    gameOver = true;
    result.classList.remove("hidden", "win", "lose");
    result.classList.add(winner ? "win" : "lose");
    resultTitle.textContent = title;
    resultText.textContent = text;
    form.classList.add("hidden");
  }

  function winGame() {
    showResult(true, "You won!", `Perfect run — ${score}/${totalRounds} correct.`);
  }

  function loseGame(correctAnswer) {
    showResult(
      false,
      "Game over",
      `The flag was ${correctAnswer}. Final score: ${score}/${totalRounds}.`,
    );
  }

  playAgain.addEventListener("click", () => {
    score = 0;
    round = 0;
    gameOver = false;
    scoreEl.textContent = "0";
    result.classList.add("hidden");
    form.classList.remove("hidden");
    resetDeck();
    nextFlag();
  });

  (async () => {
    await loadCountries();
    resetDeck();
    nextFlag();
  })();
})();

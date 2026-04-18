(() => {
  const FLAG_URL = (code) =>
    `https://cdn.jsdelivr.net/gh/lipis/flag-icons@main/flags/4x3/${code}.svg`;

  const gameEl = document.querySelector(".game");
  const region = gameEl.dataset.region || "All";

  const flagImg = document.getElementById("flag-img");
  const scoreEl = document.getElementById("score");
  const form = document.getElementById("guess-form");
  const input = document.getElementById("guess");
  const sugg = document.getElementById("suggestions");
  const result = document.getElementById("result");
  const resultTitle = document.getElementById("result-title");
  const resultText = document.getElementById("result-text");
  const playAgain = document.getElementById("play-again");

  let countries = [];
  let current = null;
  let score = 0;
  let gameOver = false;
  let activeIdx = -1;

  async function loadCountries() {
    const res = await fetch(`/api/countries?region=${encodeURIComponent(region)}`);
    countries = await res.json();
  }

  function pickRandom() {
    if (!countries.length) return null;
    return countries[Math.floor(Math.random() * countries.length)];
  }

  function nextFlag() {
    current = pickRandom();
    if (!current) return;
    flagImg.src = FLAG_URL(current.code);
    flagImg.alt = "Flag to guess";
    input.value = "";
    input.focus();
    closeSuggestions();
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
    matches.slice(0, 8).forEach((c, i) => {
      const li = document.createElement("li");
      li.setAttribute("role", "option");
      li.dataset.name = c.name;

      const img = document.createElement("img");
      img.src = FLAG_URL(c.code);
      img.alt = "";

      const span = document.createElement("span");
      span.textContent = c.name;

      li.appendChild(img);
      li.appendChild(span);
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
    const matches = countries.filter((c) =>
      normalize(c.name).includes(q),
    );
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
      nextFlag();
    } else {
      endGame(data.answer);
    }
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    submitGuess();
  });

  function endGame(correctAnswer) {
    gameOver = true;
    result.classList.remove("hidden", "win", "lose");
    result.classList.add("lose");
    resultTitle.textContent = "Game over";
    resultText.textContent = `The flag was ${correctAnswer}. Final score: ${score}.`;
    form.classList.add("hidden");
  }

  playAgain.addEventListener("click", () => {
    score = 0;
    gameOver = false;
    scoreEl.textContent = "0";
    result.classList.add("hidden");
    form.classList.remove("hidden");
    nextFlag();
  });

  (async () => {
    await loadCountries();
    nextFlag();
  })();
})();

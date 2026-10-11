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
  const tierEmojiEl = document.getElementById("tier-emoji");
  const tierQuoteEl = document.getElementById("tier-quote");
  const memeVideoEl = document.getElementById("meme-video");
  const playAgain = document.getElementById("play-again");
  const shareBtn = document.getElementById("share");
  const SHARE_LABEL = shareBtn.textContent;

  const TIERS = [
    { min: 1.0, minRounds: 20, key: "goat",         name: "GOAT",         emoji: "🐐", quote: "That's why he's the GOAT, the GOAT!", videoId: "lPk_zyRKs1Q" },
    { min: 1.0, minRounds: 0,  key: "perfect",      name: "Perfect",      emoji: "✨", quote: "It was perfect.",                      videoId: "CpjH9M2SYsk" },
    { min: 0.75, minRounds: 0, key: "nice",         name: "Nice",         emoji: "👌", quote: "Nice.",                                videoId: "lg5WKsVnEA4" },
    { min: 0.5, minRounds: 0,  key: "alright",      name: "Alright",      emoji: "🤷", quote: "I mean, it's alright.",                videoId: "JXnGC6O5tOE" },
    { min: 0.25, minRounds: 0, key: "inconsistent", name: "Inconsistent", emoji: "🎲", quote: "Sometimes maybe good, sometimes maybe shit.", videoId: "Zp1cKEj-ZtM" },
    { min: 0.0, minRounds: 0,  key: "trash",        name: "Trash",        emoji: "💩", quote: "It's the biggest piece of dog shit.", videoId: "NiR_jJn3o2I" },
  ];

  function pickTier(s, total) {
    const pct = total ? s / total : 0;
    for (const t of TIERS) {
      if (pct >= t.min && total >= t.minRounds) return t;
    }
    return TIERS[TIERS.length - 1];
  }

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

  function showResult(winner, text) {
    gameOver = true;
    const tier = pickTier(score, totalRounds);
    result.className = `result tier-${tier.key} ${winner ? "win" : "lose"}`;
    result.classList.remove("hidden");
    tierEmojiEl.textContent = tier.emoji;
    resultTitle.textContent = tier.name;
    tierQuoteEl.textContent = `“${tier.quote}”`;
    resultText.textContent = text;
    memeVideoEl.innerHTML =
      `<iframe src="https://www.youtube.com/embed/${tier.videoId}?rel=0&modestbranding=1&playsinline=1" ` +
      `title="${tier.name} meme" loading="lazy" ` +
      `allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" ` +
      `referrerpolicy="strict-origin-when-cross-origin" ` +
      `allowfullscreen></iframe>`;
    const existingLink = memeVideoEl.nextElementSibling;
    if (existingLink && existingLink.classList.contains("meme-fallback")) {
      existingLink.remove();
    }
    const link = document.createElement("a");
    link.className = "meme-fallback";
    link.href = `https://www.youtube.com/watch?v=${tier.videoId}`;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = "Watch on YouTube ↗";
    memeVideoEl.insertAdjacentElement("afterend", link);
    form.classList.add("hidden");
  }

  function winGame() {
    showResult(true, `Perfect run — ${score}/${totalRounds} correct.`);
  }

  function loseGame(correctAnswer) {
    showResult(
      false,
      `The flag was ${correctAnswer}. Final score: ${score}/${totalRounds}.`,
    );
  }

  function shareText() {
    const tier = pickTier(score, totalRounds);
    const where = regions.includes("All") ? "all regions" : regions.join(", ");
    return (
      `Flag Finder ${tier.emoji} ${tier.name} — ${score}/${totalRounds} flags (${where})\n` +
      `Can you beat me?`
    );
  }

  function flashShare(label) {
    shareBtn.textContent = label;
    setTimeout(() => { shareBtn.textContent = SHARE_LABEL; }, 1800);
  }

  shareBtn.addEventListener("click", async () => {
    const text = shareText();
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Flag Finder", text, url });
        return;
      } catch (err) {
        if (err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      flashShare("Copied!");
    } catch {
      flashShare("Copy failed");
    }
  });

  playAgain.addEventListener("click", () => {
    score = 0;
    round = 0;
    gameOver = false;
    scoreEl.textContent = "0";
    result.classList.add("hidden");
    memeVideoEl.innerHTML = "";
    const fallback = memeVideoEl.nextElementSibling;
    if (fallback && fallback.classList.contains("meme-fallback")) fallback.remove();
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

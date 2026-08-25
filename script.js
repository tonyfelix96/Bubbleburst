/* ===========================================================
   Bubble Tap – Find the Correct Bubbles
   Vanilla JS game logic. No external libraries.
   =========================================================== */

// ---------- Level data -----------------------------------------------
// Add new rounds here: give a category name (shown in the instruction),
// a list of correct words and a list of incorrect ("distractor") words.
// The game picks 4 correct + a random 4-6 incorrect words from these lists.
const LEVELS = [
  {
    category: "MONTHS",
    correct: ["January", "March", "July", "December"],
    incorrect: ["Apple", "Banana", "Tiger", "Car", "Chair", "Blue"],
  },
  // Example of a second level – duplicate this block and edit the
  // words to add more categories (animals, colors, fruits, etc.)
  {
    category: "ANIMALS",
    correct: ["Tiger", "Elephant", "Dolphin", "Rabbit"],
    incorrect: ["Guitar", "October", "Purple", "Bicycle", "Pizza", "Kettle"],
  },
];

// Bubble artwork cropped from assets/Bullet_Asset.jpg (6 glossy balls).
const BUBBLE_IMAGES = [
  "assets/bubbles/bubble-1.png",
  "assets/bubbles/bubble-2.png",
  "assets/bubbles/bubble-3.png",
  "assets/bubbles/bubble-4.png",
  "assets/bubbles/bubble-5.png",
  "assets/bubbles/bubble-6.png",
];

// ---------- Game state --------------------------------------------------
const welcomeScreen = document.getElementById("welcome-screen");
const gameScreen = document.getElementById("game-screen");
const endScreen = document.getElementById("end-screen");
const letsGoBtn = document.getElementById("lets-go-btn");
const replayBtn = document.getElementById("replay-btn");

const gameArea = document.getElementById("game-area");
const instructionEl = document.getElementById("instruction");

const levelCompleteOverlay = document.getElementById("level-complete-overlay");
const levelCompleteText = document.getElementById("level-complete-text");

const soundPop = document.getElementById("sound-pop");
const soundCorrect = document.getElementById("sound-correct");
const soundWrong = document.getElementById("sound-wrong");
const soundClick = document.getElementById("sound-click");
const soundBgMusic = document.getElementById("sound-bg-music");
soundBgMusic.volume = 0.35;

let bubbles = [];        // active bubble objects {el, x, y, vx, vy, size, isCorrect}
let correctRemaining = 0;
let animationId = null;
let currentLevelIndex = 0;

// Safely play a sound; does nothing if the file is missing/blocked.
function playSound(audioEl) {
  if (!audioEl) return;
  try {
    audioEl.currentTime = 0;
    audioEl.play().catch(() => {});
  } catch (e) {
    /* audio not available – game continues silently */
  }
}

// ---------- Bubble creation ----------------------------------------------

function shuffle(array) {
  const arr = array.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickIncorrectWords(level) {
  const count = 4 + Math.floor(Math.random() * 3); // 4-6 incorrect bubbles
  return shuffle(level.incorrect).slice(0, count);
}

// Finds a random position inside the game area that doesn't overlap
// too heavily with bubbles already placed (rejection sampling).
function findFreeSpot(size, areaW, areaH, placed) {
  const maxAttempts = 60;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const x = Math.random() * (areaW - size);
    const y = Math.random() * (areaH - size);
    const overlaps = placed.some((p) => {
      const dx = x - p.x;
      const dy = y - p.y;
      const minDist = size / 2 + p.size / 2 + 8; // small gap between bubbles
      return Math.sqrt(dx * dx + dy * dy) < minDist;
    });
    if (!overlaps) return { x, y };
  }
  // Fallback: give up avoiding overlap after too many tries.
  return {
    x: Math.random() * (areaW - size),
    y: Math.random() * (areaH - size),
  };
}

function createBubbleElement(word, size, imageSrc) {
  const el = document.createElement("div");
  el.className = "bubble";
  el.style.width = `${size}px`;
  el.style.height = `${size}px`;
  el.style.backgroundImage = `url("${imageSrc}")`;

  const label = document.createElement("span");
  label.textContent = word;
  el.appendChild(label);

  return el;
}

function buildRound(level) {
  correctRemaining = level.correct.length;
  instructionEl.textContent = `Tap all the ${level.category}!`;

  const words = shuffle([
    ...level.correct.map((w) => ({ word: w, isCorrect: true })),
    ...pickIncorrectWords(level).map((w) => ({ word: w, isCorrect: false })),
  ]);

  const areaW = gameArea.clientWidth;
  const areaH = gameArea.clientHeight;
  const isSmallScreen = areaW < 700;

  const placed = [];

  words.forEach((item) => {
    // Vary bubble size a little for visual interest.
    const size = isSmallScreen
      ? 70 + Math.random() * 35
      : 90 + Math.random() * 55;

    const spot = findFreeSpot(size, areaW, areaH, placed);
    placed.push({ x: spot.x, y: spot.y, size });

    const imageSrc = BUBBLE_IMAGES[Math.floor(Math.random() * BUBBLE_IMAGES.length)];
    const el = createBubbleElement(item.word, size, imageSrc);
    gameArea.appendChild(el);

    // Each bubble drifts in a random direction at a slightly different speed.
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.35 + Math.random() * 0.5; // px per frame

    const bubble = {
      el,
      x: spot.x,
      y: spot.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size,
      isCorrect: item.isCorrect,
      alive: true,
    };

    el.style.transform = `translate(${bubble.x}px, ${bubble.y}px)`;
    el.style.setProperty("--tx", `${bubble.x}px`);
    el.style.setProperty("--ty", `${bubble.y}px`);

    el.addEventListener("click", () => handleBubbleTap(bubble));

    bubbles.push(bubble);
  });
}

// ---------- Movement loop -------------------------------------------------
// Bubbles float continuously and bounce softly off the game area edges.
function tick() {
  const areaW = gameArea.clientWidth;
  const areaH = gameArea.clientHeight;

  bubbles.forEach((b) => {
    if (!b.alive) return;

    b.x += b.vx;
    b.y += b.vy;

    // Bounce off the walls, clamping so bubbles never leave the area.
    if (b.x <= 0) {
      b.x = 0;
      b.vx *= -1;
    } else if (b.x >= areaW - b.size) {
      b.x = areaW - b.size;
      b.vx *= -1;
    }

    if (b.y <= 0) {
      b.y = 0;
      b.vy *= -1;
    } else if (b.y >= areaH - b.size) {
      b.y = areaH - b.size;
      b.vy *= -1;
    }

    b.el.style.transform = `translate(${b.x}px, ${b.y}px)`;
    b.el.style.setProperty("--tx", `${b.x}px`);
    b.el.style.setProperty("--ty", `${b.y}px`);
  });

  animationId = requestAnimationFrame(tick);
}

// ---------- Burst / particle effect ---------------------------------------

function spawnParticles(bubble) {
  const centerX = bubble.x + bubble.size / 2;
  const centerY = bubble.y + bubble.size / 2;
  const particleCount = 6 + Math.floor(Math.random() * 5); // 6-10 particles

  for (let i = 0; i < particleCount; i++) {
    const p = document.createElement("div");
    p.className = "particle";

    const angle = (Math.PI * 2 * i) / particleCount + Math.random() * 0.4;
    const distance = 30 + Math.random() * 30;
    const px = Math.cos(angle) * distance;
    const py = Math.sin(angle) * distance;

    p.style.setProperty("--px", `${px}px`);
    p.style.setProperty("--py", `${py}px`);
    p.style.left = `${centerX}px`;
    p.style.top = `${centerY}px`;
    p.style.background = "rgba(255, 255, 255, 0.85)";

    gameArea.appendChild(p);
    // Clean up the particle once its animation finishes.
    p.addEventListener("animationend", () => p.remove());
  }
}

// ---------- Tap handling ---------------------------------------------------

function handleBubbleTap(bubble) {
  if (!bubble.alive) return;

  if (bubble.isCorrect) {
    bubble.alive = false;
    playSound(soundPop);
    playSound(soundCorrect);

    spawnParticles(bubble);
    bubble.el.classList.add("bursting");
    bubble.el.addEventListener(
      "animationend",
      () => bubble.el.remove(),
      { once: true }
    );

    correctRemaining--;
    if (correctRemaining <= 0) {
      setTimeout(onLevelCleared, 400); // let the last burst play out first
    }
  } else {
    playSound(soundWrong);

    bubble.el.classList.remove("shake", "flash-red");
    // Force reflow so the animation restarts if the same bubble is tapped again quickly.
    void bubble.el.offsetWidth;
    bubble.el.classList.add("shake", "flash-red");

    setTimeout(() => {
      bubble.el.classList.remove("shake", "flash-red");
    }, 400);
  }
}

// ---------- Level progression -------------------------------------------

// Called once every correct bubble in the current level has been popped.
// Shows a "Level Complete" message, then either advances to the next
// level or, if this was the last one, shows the final "The End" screen.
function onLevelCleared() {
  cancelAnimationFrame(animationId);

  const isLastLevel = currentLevelIndex >= LEVELS.length - 1;

  if (isLastLevel) {
    endScreen.classList.remove("hidden");
    return;
  }

  levelCompleteText.textContent = `You found all the ${LEVELS[currentLevelIndex].category}!`;
  levelCompleteOverlay.classList.remove("hidden");

  setTimeout(() => {
    levelCompleteOverlay.classList.add("hidden");
    currentLevelIndex++;
    startLevel(currentLevelIndex);
  }, 1800);
}

// ---------- Round setup / reset --------------------------------------------

function clearBoard() {
  bubbles.forEach((b) => b.el.remove());
  bubbles = [];
  document.querySelectorAll(".particle").forEach((p) => p.remove());
}

// Builds one level's bubbles – used both for the very first level and
// when advancing from a completed level.
function startLevel(levelIndex) {
  clearBoard();
  cancelAnimationFrame(animationId);

  buildRound(LEVELS[levelIndex]);
  animationId = requestAnimationFrame(tick);
}

// Resets progress and starts the whole game over from level 1.
function startNewGame() {
  currentLevelIndex = 0;

  welcomeScreen.classList.add("hidden");
  endScreen.classList.add("hidden");
  levelCompleteOverlay.classList.add("hidden");
  gameScreen.classList.remove("hidden");

  startLevel(currentLevelIndex);
}

// Browsers only allow audio to start on a real user gesture, so background
// music is (re)started from these button handlers rather than on page load.
function handleMenuButtonClick() {
  playSound(soundClick);
  soundBgMusic.play().catch(() => {});
  startNewGame();
}

letsGoBtn.addEventListener("click", handleMenuButtonClick);
replayBtn.addEventListener("click", handleMenuButtonClick);

// Show the welcome screen first; the game itself starts via "Let's Go".
window.addEventListener("load", () => {
  welcomeScreen.classList.remove("hidden");
});

const STORAGE_KEY = "h_test_trainer_v2";

const H_POINTS = {
  center: [380, 170],
  left: [220, 170],
  right: [540, 170],
  leftUp: [220, 80],
  leftDown: [220, 260],
  rightUp: [540, 80],
  rightDown: [540, 260],
};

const CASES = [
  {
    id: "r_cn6",
    prompt: "H-test: on right gaze, the right eye cannot abduct and diplopia worsens to the right. Most likely lesion?",
    diagnosis: "Right CN VI palsy (abducens)",
    explanation: ["Weak right lateral rectus.", "Horizontal diplopia is greatest on gaze toward the lesion side."],
    focusPoints: ["center", "right"],
    gaze: "right",
    eyeOffsets: { left: [10, 0], right: [0, 0] },
    weak: ["Right lateral rectus"],
    overacting: ["Right medial rectus (unopposed)"]
  },
  {
    id: "l_cn6",
    prompt: "H-test: on left gaze, the left eye cannot abduct. Which lesion best explains this?",
    diagnosis: "Left CN VI palsy (abducens)",
    explanation: ["Weak left lateral rectus.", "Face turn to lesion side can reduce diplopia."],
    focusPoints: ["center", "left"],
    gaze: "left",
    eyeOffsets: { left: [0, 0], right: [-10, 0] },
    weak: ["Left lateral rectus"],
    overacting: ["Left medial rectus (unopposed)"]
  },
  {
    id: "r_cn4",
    prompt: "H-test: right eye has trouble depressing in adduction (down-and-in position) with vertical diplopia. Lesion?",
    diagnosis: "Right CN IV palsy (trochlear)",
    explanation: ["Weak right superior oblique.", "Symptoms often worse with reading or descending stairs."],
    focusPoints: ["center", "left", "leftDown"],
    gaze: "leftDown",
    eyeOffsets: { left: [-8, 12], right: [8, -2] },
    weak: ["Right superior oblique"],
    overacting: ["Right inferior oblique"]
  },
  {
    id: "l_cn4",
    prompt: "H-test: left eye has trouble depressing in adduction (down-and-in). What lesion is most likely?",
    diagnosis: "Left CN IV palsy (trochlear)",
    explanation: ["Weak left superior oblique.", "Compensatory head tilt away from lesion can improve alignment."],
    focusPoints: ["center", "right", "rightDown"],
    gaze: "rightDown",
    eyeOffsets: { left: [-8, -2], right: [8, 12] },
    weak: ["Left superior oblique"],
    overacting: ["Left inferior oblique"]
  },
  {
    id: "r_cn3",
    prompt: "Right eye is " +
      "down-and-out" +
      " in primary gaze with weak adduction/elevation/depression. Most likely lesion?",
    diagnosis: "Right CN III palsy (oculomotor)",
    explanation: ["Weak MR, SR, IR, IO (often with ptosis).", "Unopposed LR and SO pull eye down-and-out."],
    focusPoints: ["center", "right", "rightUp", "rightDown", "left", "leftUp", "leftDown"],
    gaze: "center",
    eyeOffsets: { left: [0, 0], right: [18, 12] },
    weak: ["Right MR, SR, IR, IO"],
    overacting: ["Right LR and SO (relative)"]
  },
  {
    id: "l_cn3",
    prompt: "Left eye sits down-and-out in primary position with poor adduction/elevation/depression. Which lesion?",
    diagnosis: "Left CN III palsy (oculomotor)",
    explanation: ["Weak MR, SR, IR, IO (often ptosis).", "Possible pupillary involvement if parasympathetic fibers affected."],
    focusPoints: ["center", "right", "rightUp", "rightDown", "left", "leftUp", "leftDown"],
    gaze: "center",
    eyeOffsets: { left: [-18, 12], right: [0, 0] },
    weak: ["Left MR, SR, IR, IO"],
    overacting: ["Left LR and SO (relative)"]
  }
];

function defaultState() {
  return Object.fromEntries(CASES.map((c) => [c.id, { ease: 2.5, intervalDays: 0, reps: 0, due: Date.now() }]));
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return { ...defaultState(), ...saved };
  } catch {
    return defaultState();
  }
}

const state = loadState();
let currentCase = null;

const promptEl = document.getElementById("prompt");
const answerEl = document.getElementById("answer");
const queueEl = document.getElementById("queueStats");
const orbitScene = document.getElementById("orbitScene");
const hMap = document.getElementById("hMap");

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getDueCases() {
  const now = Date.now();
  return CASES.filter((c) => state[c.id].due <= now).sort((a, b) => state[a.id].due - state[b.id].due);
}

function pickNextCase() {
  const due = getDueCases();
  currentCase = due[0] || CASES.slice().sort((a, b) => state[a.id].due - state[b.id].due)[0];
  render();
}

function schedule(card, rating) {
  const item = state[card.id];
  const quality = [1, 2, 4, 5][rating];
  item.ease = Math.max(1.3, item.ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));

  if (rating === 0) {
    item.reps = 0;
    item.intervalDays = 0;
    item.due = Date.now() + 60 * 1000;
  } else if (item.reps === 0) {
    item.reps = 1;
    item.intervalDays = 1;
  } else if (item.reps === 1) {
    item.reps = 2;
    item.intervalDays = 3;
  } else {
    item.reps += 1;
    item.intervalDays = Math.max(1, Math.round(item.intervalDays * item.ease * (rating === 3 ? 1.2 : 1)));
  }

  if (rating > 0) item.due = Date.now() + item.intervalDays * 24 * 60 * 60 * 1000;
}

function gazeVector(gaze) {
  const map = {
    center: [0, 0], left: [-10, 0], right: [10, 0],
    leftUp: [-8, -8], leftDown: [-8, 8], rightUp: [8, -8], rightDown: [8, 8],
  };
  return map[gaze] || [0, 0];
}

function renderOrbit(card) {
  const [dx, dy] = gazeVector(card.gaze);
  const left = [170 + dx + card.eyeOffsets.left[0], 120 + dy + card.eyeOffsets.left[1]];
  const right = [430 + dx + card.eyeOffsets.right[0], 120 + dy + card.eyeOffsets.right[1]];

  orbitScene.innerHTML = `
    <svg class="orbit-svg" viewBox="0 0 620 250" role="img" aria-label="Orbital position diagram for current lesion">
      <rect x="5" y="5" width="610" height="240" rx="14" fill="#f4f8ff" stroke="#cad9ef"/>
      <ellipse cx="170" cy="120" rx="95" ry="63" fill="#fff" stroke="#5879a8" stroke-width="3"/>
      <ellipse cx="430" cy="120" rx="95" ry="63" fill="#fff" stroke="#5879a8" stroke-width="3"/>
      <circle cx="${left[0]}" cy="${left[1]}" r="21" fill="#5f85be"/>
      <circle cx="${right[0]}" cy="${right[1]}" r="21" fill="#5f85be"/>
      <text x="20" y="30" fill="#24476f" font-size="17">Simulated gaze target: ${card.gaze}</text>
      <text x="20" y="52" fill="#24476f" font-size="15">Diagnosis focus: ${card.diagnosis}</text>
    </svg>
    <div class="legend">
      <span><strong>Weak:</strong> ${card.weak.join(", ")}</span>
      <span><strong>Relative overaction:</strong> ${card.overacting.join(", ")}</span>
    </div>`;
}

function renderHMap(card) {
  const keys = ["leftUp", "left", "leftDown", "center", "rightUp", "right", "rightDown"];
  const path = keys.map((k, i) => `${i === 0 ? "M" : "L"} ${H_POINTS[k][0]} ${H_POINTS[k][1]}`).join(" ");

  hMap.innerHTML = `
    <path d="${path}" fill="none" stroke="#89a9d8" stroke-width="8" stroke-linecap="round"/>
    <line x1="220" y1="80" x2="220" y2="260" stroke="#89a9d8" stroke-width="8" />
    <line x1="540" y1="80" x2="540" y2="260" stroke="#89a9d8" stroke-width="8" />
    ${Object.entries(H_POINTS).map(([key, [x, y]]) => `
      <circle class="h-node ${card.focusPoints.includes(key) ? "active" : ""}" cx="${x}" cy="${y}" r="11" />
      <text class="h-label" x="${x + 13}" y="${y - 10}">${key}</text>
    `).join("")}
  `;
}

function render() {
  promptEl.textContent = currentCase.prompt;
  answerEl.innerHTML = `
    <p><strong>${currentCase.diagnosis}</strong></p>
    <ul>${currentCase.explanation.map((x) => `<li>${x}</li>`).join("")}</ul>
  `;

  renderOrbit(currentCase);
  renderHMap(currentCase);

  const due = getDueCases().length;
  const next = new Date(state[currentCase.id].due).toLocaleString();
  queueEl.textContent = `${due} card(s) due now • ${CASES.length} total • next review ${next}`;
}

document.querySelectorAll("[data-rate]").forEach((btn) => {
  btn.addEventListener("click", () => {
    schedule(currentCase, Number(btn.dataset.rate));
    save();
    document.getElementById("answerBox").open = false;
    pickNextCase();
  });
});

document.getElementById("resetBtn").addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY);
  location.reload();
});

pickNextCase();

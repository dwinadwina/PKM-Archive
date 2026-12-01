import {
  detectiveCases,
  domains,
  innovations,
  interestOptions,
  methods,
  outcomes,
  problems,
  solutionFormats,
  targetOptions,
} from "./idea-playground-data.js";

const playground = document.querySelector("#idea-playground");
const workspace = document.querySelector("#playground-workspace");
const workspaceContent = document.querySelector("#workspace-content");
const workspaceLabel = document.querySelector("#workspace-game-label");
const storageNote = document.querySelector("#playground-storage-note");
const STORAGE_KEY = "pkmIdeaPlaygroundProgress:v1";
const builderStepCount = 5;
const detectiveQuestionCount = detectiveCases.reduce((total, item) => total + item.questions.length, 0);

if (!playground || !workspace || !workspaceContent || !workspaceLabel || !storageNote) {
  throw new Error("PKM Idea Playground markup is incomplete.");
}

const games = {
  hunter: { title: "Title Hunter", difficulty: "Pemula", time: "4–6 menit" },
  swipe: { title: "Swipe Your Idea", difficulty: "Pemula", time: "5–8 menit" },
  builder: { title: "Title Builder", difficulty: "Menengah", time: "6–8 menit" },
  detective: { title: "Idea Detective", difficulty: "Menengah", time: "10–14 menit" },
  analyzer: { title: "Title Analyzer", difficulty: "Pemula", time: "3–5 menit" },
};

const swipeDeck = problems.flatMap((problem) => problem.routes.map((route, routeIndex) => ({
  id: `${problem.id}-${routeIndex + 1}`,
  problemId: problem.id,
  domain: problem.area,
  context: problem.gap,
  rationale: problem.rationale,
  ...route,
})));

const defaultState = () => ({
  version: 1,
  xp: 0,
  carry: {},
  savedItems: [],
  hunter: { form: {}, result: null, complete: false, score: 0 },
  swipe: { index: 0, likedIds: [], passedIds: [], score: 0, complete: false, bonusAwarded: false },
  builder: { step: 0, answers: Array(builderStepCount).fill(""), awardedSteps: [], score: 0, complete: false, feedback: "" },
  detective: { questionIndex: 0, selectedIndex: null, feedback: null, score: 0, answers: [], complete: false },
  analyzer: { draft: {}, result: null, score: 0, complete: false },
});

let storageIssue = "";
let storageAdapter = null;
let initialized = false;
let state = defaultState();
let activeGame = null;
let currentShare = { title: "", text: "" };
let swipePointer = null;

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function loadState(rawSerialized) {
  const initial = defaultState();
  try {
    const serialized = rawSerialized !== undefined ? rawSerialized : localStorage.getItem(STORAGE_KEY);
    if (!serialized) return initial;

    const stored = typeof serialized === "string" ? JSON.parse(serialized) : serialized;
    if (!isRecord(stored) || stored.version !== 1) {
      throw new Error("The saved progress has an unsupported format.");
    }

    const hunter = isRecord(stored.hunter) ? stored.hunter : {};
    const swipe = isRecord(stored.swipe) ? stored.swipe : {};
    const builder = isRecord(stored.builder) ? stored.builder : {};
    const detective = isRecord(stored.detective) ? stored.detective : {};
    const analyzer = isRecord(stored.analyzer) ? stored.analyzer : {};

    return {
      ...initial,
      xp: Number.isFinite(stored.xp) && stored.xp >= 0 ? Math.floor(stored.xp) : 0,
      carry: isRecord(stored.carry) ? stored.carry : {},
      savedItems: Array.isArray(stored.savedItems) ? stored.savedItems.filter(isRecord).slice(0, 40) : [],
      hunter: {
        ...initial.hunter,
        form: isRecord(hunter.form) ? hunter.form : {},
        result: isRecord(hunter.result) ? hunter.result : null,
        complete: hunter.complete === true,
        score: Number.isFinite(hunter.score) ? hunter.score : 0,
      },
      swipe: {
        ...initial.swipe,
        index: Number.isInteger(swipe.index) ? Math.min(swipeDeck.length, Math.max(0, swipe.index)) : 0,
        likedIds: Array.isArray(swipe.likedIds) ? swipe.likedIds.filter((id) => typeof id === "string") : [],
        passedIds: Array.isArray(swipe.passedIds) ? swipe.passedIds.filter((id) => typeof id === "string") : [],
        score: Number.isFinite(swipe.score) ? swipe.score : 0,
        complete: swipe.complete === true,
        bonusAwarded: swipe.bonusAwarded === true,
      },
      builder: {
        ...initial.builder,
        step: Number.isInteger(builder.step) ? Math.min(builderStepCount, Math.max(0, builder.step)) : 0,
        answers: Array.isArray(builder.answers)
          ? Array.from({ length: builderStepCount }, (_, index) => String(builder.answers[index] || ""))
          : initial.builder.answers,
        awardedSteps: Array.isArray(builder.awardedSteps) ? builder.awardedSteps.filter(Number.isInteger) : [],
        score: Number.isFinite(builder.score) ? builder.score : 0,
        complete: builder.complete === true,
        feedback: typeof builder.feedback === "string" ? builder.feedback : "",
      },
      detective: {
        ...initial.detective,
        questionIndex: Number.isInteger(detective.questionIndex) ? Math.min(detectiveQuestionCount, Math.max(0, detective.questionIndex)) : 0,
        selectedIndex: Number.isInteger(detective.selectedIndex) ? detective.selectedIndex : null,
        feedback: isRecord(detective.feedback) ? detective.feedback : null,
        score: Number.isFinite(detective.score) ? detective.score : 0,
        answers: Array.isArray(detective.answers) ? detective.answers : [],
        complete: detective.complete === true,
      },
      analyzer: {
        ...initial.analyzer,
        draft: isRecord(analyzer.draft) ? analyzer.draft : {},
        result: isRecord(analyzer.result) ? analyzer.result : null,
        score: Number.isFinite(analyzer.score) ? analyzer.score : 0,
        complete: analyzer.complete === true,
      },
    };
  } catch (error) {
    storageIssue = "Progres sebelumnya tidak dapat dibaca. Permainan tetap bisa digunakan dan progres baru akan dicoba disimpan.";
    console.error("Could not load PKM Idea Playground progress:", error);
    return initial;
  }
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function normalizeText(value) {
  return String(value ?? "")
    .toLocaleLowerCase("id")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function persistState() {
  const serialized = JSON.stringify(state);
  try {
    localStorage.setItem(STORAGE_KEY, serialized);
    storageIssue = "";
  } catch (error) {
    storageIssue = "Penyimpanan lokal tidak tersedia. Progres mungkin hilang saat tab ini ditutup.";
    console.error("Could not save PKM Idea Playground progress:", error);
  }
  if (storageAdapter?.saveProgress) {
    Promise.resolve(storageAdapter.saveProgress(serialized)).catch((error) => {
      storageIssue = "Gagal menyinkronkan progres ke akun. Perubahan tersimpan sementara di perangkat ini.";
      console.error("Could not sync PKM Idea Playground progress:", error);
      updateStorageNote();
    });
  }
  updateStorageNote();
  renderProfile();
  renderSavedItems();
}

function updateStorageNote() {
  storageNote.textContent = storageIssue
    || storageAdapter?.defaultNote
    || "Progres dan ide tersimpan di akunmu. Saran permainan bukan penilaian atau panduan resmi seleksi.";
  storageNote.classList.toggle("storage-warning", Boolean(storageIssue));
}

function renderProfile() {
  const level = Math.floor(state.xp / 100) + 1;
  const progress = state.xp % 100;
  const ranks = ["Penjelajah", "Pengamat", "Perumus", "Perancang", "Pengembang", "Inovator"];
  const rank = ranks[Math.min(level - 1, ranks.length - 1)];
  const fill = document.querySelector("#playground-level-progress");
  const track = fill?.parentElement;

  document.querySelector("#playground-level").textContent = `Level ${level}`;
  document.querySelector("#playground-rank").textContent = rank;
  document.querySelector("#playground-points").textContent = `${state.xp} point terkumpul`;
  document.querySelector("#playground-next-level").textContent = `${100 - progress} point menuju level berikutnya`;
  if (fill) fill.style.width = `${progress}%`;
  track?.setAttribute("aria-valuenow", String(progress));
}

function renderSavedItems() {
  const list = document.querySelector("#playground-saved-list");
  const count = document.querySelector("#playground-saved-count");
  const empty = document.querySelector("#playground-saved-empty");
  if (!list || !count || !empty) return;

  const saved = state.savedItems.slice().reverse();
  count.textContent = String(saved.length);
  empty.hidden = saved.length > 0;
  list.innerHTML = saved.map((item) => `
    <article class="saved-idea-card">
      <div>
        <span>${escapeHtml(games[item.gameId]?.title || "Idea Playground")}</span>
        <h4>${escapeHtml(item.title)}</h4>
        <details><summary>Lihat catatan</summary><p>${escapeHtml(item.text).replace(/\n/g, "<br />")}</p></details>
      </div>
      <div class="saved-idea-actions">
        <button type="button" data-saved-action="copy" data-saved-id="${escapeHtml(item.id)}">Salin</button>
        <button type="button" data-saved-action="remove" data-saved-id="${escapeHtml(item.id)}" aria-label="Hapus ${escapeHtml(item.title)}">Hapus</button>
      </div>
    </article>
  `).join("");
}

function addXP(points) {
  state.xp += points;
}

function makeId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function setGameMessage(message, isError = false) {
  const status = workspace.hidden
    ? document.querySelector("#playground-feedback")
    : workspaceContent.querySelector("[data-game-live]");
  if (!status) return;
  status.textContent = message;
  status.classList.toggle("game-message-error", isError);
}

function setCurrentShare(title, text) {
  currentShare = { title, text };
}

function resultToolbar() {
  return `
    <div class="game-result-tools">
      <button type="button" data-action="save-result">Simpan hasil</button>
      <button type="button" data-action="copy-result">Salin hasil</button>
      <button type="button" data-action="replay">Main lagi</button>
    </div>
    <p class="game-live-message" data-game-live role="status"></p>
  `;
}

function gameHeader(gameId, progress, progressLabel, score) {
  const game = games[gameId];
  return `
    <header class="game-play-header">
      <div class="game-play-heading">
        <div>
          <p>${escapeHtml(game.difficulty)} <span>·</span> ${escapeHtml(game.time)}</p>
          <h3 class="workspace-title" tabindex="-1">${escapeHtml(game.title)}</h3>
        </div>
        <strong class="game-run-score">${score} point</strong>
      </div>
      <div class="game-progress-track" role="progressbar" aria-label="Progres ${escapeHtml(game.title)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(progress)}">
        <span style="width:${Math.max(0, Math.min(100, progress))}%"></span>
      </div>
      <div class="game-progress-caption"><span>${escapeHtml(progressLabel)}</span><span>${Math.round(progress)}%</span></div>
    </header>
  `;
}

function optionList(items, selected = "", emptyLabel = "Pilih salah satu") {
  return `<option value="">${escapeHtml(emptyLabel)}</option>${items.map((item) => `
    <option value="${escapeHtml(item.value)}" ${item.value === selected ? "selected" : ""}>${escapeHtml(item.label)}</option>
  `).join("")}`;
}

function datalist(id, values) {
  return `<datalist id="${escapeHtml(id)}">${values.map((value) => `<option value="${escapeHtml(value)}"></option>`).join("")}</datalist>`;
}

function applyCarryToBuilder() {
  const carry = state.carry;
  const mappings = [carry.problem, carry.target, carry.method, carry.innovation, carry.outcome];
  const answers = [...state.builder.answers];
  mappings.forEach((value, index) => {
    if (!answers[index] && typeof value === "string") answers[index] = value;
  });
  state.builder.answers = answers;
}

function updateProgressMeter(percent, caption) {
  const track = workspaceContent.querySelector(".game-progress-track");
  const fill = track?.querySelector("span");
  const captionNode = workspaceContent.querySelector(".game-progress-caption span:first-child");
  if (fill) fill.style.width = `${Math.max(0, Math.min(100, percent))}%`;
  track?.setAttribute("aria-valuenow", String(Math.round(percent)));
  if (captionNode) captionNode.textContent = caption;
  const percentNode = workspaceContent.querySelector(".game-progress-caption span:last-child");
  if (percentNode) percentNode.textContent = `${Math.round(percent)}%`;
}

function hunterOptionsMarkup() {
  const form = state.hunter.form;
  const problemOptions = problems.map((problem) => ({ value: problem.id, label: `${problem.title} · ${problem.area}` }));
  return `
    <form class="idea-game-form hunter-form" data-game-form="hunter">
      <div class="game-form-intro">
        <span class="game-step-tag">RACIK ARAH GAGASAN</span>
        <p>Isi pilihan yang paling mendekati minatmu. Kamu tetap bisa mengubah hasilnya setelah permainan.</p>
      </div>
      <div class="game-form-grid">
        <label class="game-field"><span>1. Minat yang ingin kamu eksplorasi</span>
          <select name="interest" required>${optionList(interestOptions.map((item) => ({ value: item, label: item })), form.interest, "Pilih minat")}</select>
        </label>
        <label class="game-field"><span>2. Bidang keilmuan yang ingin digunakan</span>
          <select name="domain" required>${optionList(domains.map((item) => ({ value: item, label: item })), form.domain, "Pilih bidang")}</select>
        </label>
        <label class="game-field"><span>3. Permasalahan yang menarik perhatianmu</span>
          <select name="problem" required>${optionList(problemOptions, form.problem, "Pilih konteks masalah")}</select>
        </label>
        <label class="game-field"><span>4. Siapa yang ingin kamu bantu atau libatkan?</span>
          <input name="target" list="hunter-targets" value="${escapeHtml(form.target || "")}" placeholder="Pilih atau tulis sasaran yang spesifik" minlength="3" maxlength="100" required />
          ${datalist("hunter-targets", targetOptions)}
        </label>
        <label class="game-field"><span>5. Bentuk solusi yang ingin dikembangkan</span>
          <select name="solution" required>${optionList(solutionFormats.map((item) => ({ value: item, label: item })), form.solution, "Pilih bentuk solusi")}</select>
        </label>
        <label class="game-field"><span>Metode yang ingin dicoba <small>Opsional</small></span>
          <input name="method" list="hunter-methods" value="${escapeHtml(form.method || "")}" placeholder="Misalnya: uji kinerja prototipe" maxlength="100" />
          ${datalist("hunter-methods", methods)}
        </label>
      </div>
      <div class="hunter-progress-hint" data-hunter-progress role="status"></div>
      <button class="game-primary-button" type="submit">Racik rekomendasi ide <span>→</span></button>
      <p class="game-live-message" data-game-live role="status"></p>
    </form>
  `;
}

function renderHunter() {
  if (state.hunter.complete && state.hunter.result) {
    renderHunterResult();
    return;
  }
  const filled = ["interest", "domain", "problem", "target", "solution"]
    .filter((key) => String(state.hunter.form[key] || "").trim()).length;
  workspaceContent.innerHTML = `
    ${gameHeader("hunter", (filled / 5) * 100, `${filled} dari 5 pilihan utama terisi`, state.hunter.score)}
    ${hunterOptionsMarkup()}
  `;
  updateHunterProgress();
}

function updateHunterProgress() {
  const form = workspaceContent.querySelector('[data-game-form="hunter"]');
  if (!form) return;
  const values = Object.fromEntries(new FormData(form).entries());
  const required = ["interest", "domain", "problem", "target", "solution"];
  const filled = required.filter((key) => String(values[key] || "").trim()).length;
  const hint = form.querySelector("[data-hunter-progress]");
  if (hint) {
    hint.textContent = filled === required.length
      ? "Pilihan lengkap. Susun rekomendasi dan telaah alasan eksplorasinya."
      : `Lengkapi ${required.length - filled} pilihan utama untuk membuka rekomendasi.`;
  }
  updateProgressMeter((filled / required.length) * 100, `${filled} dari ${required.length} pilihan utama terisi`);
}

function phraseCase(value) {
  const text = String(value || "").trim().replace(/[.!?;:]+$/u, "");
  return text && !/^[A-Z]{2,}\b/.test(text)
    ? text.charAt(0).toLocaleLowerCase("id") + text.slice(1)
    : text;
}

function submitHunter(form) {
  const values = Object.fromEntries(new FormData(form).entries());
  Object.keys(values).forEach((key) => { values[key] = String(values[key]).trim(); });
  if (["interest", "domain", "problem", "target", "solution"].some((key) => !values[key])) {
    setGameMessage("Lengkapi lima pilihan utama sebelum meminta rekomendasi.", true);
    return;
  }

  const problem = problems.find((item) => item.id === values.problem);
  if (!problem) {
    setGameMessage("Konteks masalah tidak ditemukan. Pilih kembali dari daftar.", true);
    return;
  }
  const route = problem.routes[0];
  const method = values.method || route.method;
  const innovation = route.innovation;
  const result = {
    data: values,
    rationale: `${problem.rationale} Minat pada ${values.interest.toLocaleLowerCase("id")} dan lensa ${values.domain} memberi sudut eksplorasi; sasaran yang dipilih membantu membatasi konteksnya.`,
    titles: [
      `Pengembangan ${phraseCase(values.solution)} bagi ${values.target} untuk menjawab ${problem.gap}`,
      `Perancangan ${phraseCase(innovation)} untuk ${values.target} melalui ${phraseCase(method)}`,
      `Uji ${phraseCase(innovation)} sebagai ${phraseCase(values.solution)} pada konteks ${problem.title.toLocaleLowerCase("id")}`,
    ],
  };
  state.hunter.form = values;
  state.hunter.result = result;
  state.hunter.complete = true;
  state.hunter.score = 25;
  state.carry = {
    domain: values.domain,
    problem: problem.gap,
    target: values.target,
    method,
    innovation,
    outcome: route.outcome,
  };
  addXP(25);
  persistState();
  renderHunterResult();
}

function setNextButton(gameId, label, carry = false, newSession = false, title = "") {
  return `<button type="button" class="game-next-button" data-start-game="${escapeHtml(gameId)}" ${carry ? 'data-use-carry="true"' : ""} ${newSession ? 'data-new-session="true"' : ""} ${title ? `data-title="${escapeHtml(title)}"` : ""}>${escapeHtml(label)} <span>→</span></button>`;
}

function renderTitleCards(titles, actionName = "analyze-title") {
  return `<div class="generated-title-list">${titles.map((title, index) => `
    <article class="generated-title-card">
      <span>ALTERNATIF ${String(index + 1).padStart(2, "0")}</span>
      <h4>${escapeHtml(title)}</h4>
      <button type="button" data-action="${escapeHtml(actionName)}" data-title="${escapeHtml(title)}">Uji judul ini <span>→</span></button>
    </article>
  `).join("")}</div>`;
}

function renderHunterResult() {
  const result = state.hunter.result;
  if (!result) {
    state.hunter.complete = false;
    renderHunter();
    return;
  }
  const titlesText = result.titles.map((title, index) => `${index + 1}. ${title}`).join("\n");
  const shareText = `Title Hunter — ${result.data.domain}\n\n${result.rationale}\n\nAlternatif judul:\n${titlesText}\n\nGagasan awal untuk dikembangkan; periksa kebutuhan, metode, dan kebaruan sebelum digunakan.`;
  setCurrentShare("Hasil Title Hunter", shareText);
  workspaceContent.innerHTML = `
    ${gameHeader("hunter", 100, "Racikan ide selesai", state.hunter.score)}
    <section class="game-result-panel">
      <p class="game-result-eyebrow">ARAH GAGASAN TERBUKA</p>
      <h4>${escapeHtml(result.data.interest)}</h4>
      <p>${escapeHtml(result.rationale)}</p>
      <div class="game-insight-note"><strong>Pertanyaan untuk langkah berikutnya</strong><span>Siapa yang mengalami masalah ini, dan bukti apa yang perlu dikumpulkan untuk memastikan kebutuhannya?</span></div>
      ${renderTitleCards(result.titles)}
      <p class="game-disclaimer">Alternatif ini adalah bahan eksplorasi, bukan judul resmi atau jaminan kelolosan seleksi.</p>
      <div class="game-result-next">${setNextButton("builder", "Kembangkan di Title Builder", true)}${setNextButton("swipe", "Cari sudut lain", false, true)}</div>
      ${resultToolbar()}
    </section>
  `;
}

const builderSteps = [
  {
    key: "problem",
    title: "Rumuskan masalah yang ingin dijawab",
    prompt: "Tuliskan kondisi atau kesenjangan yang ingin kamu teliti. Hindari memasukkan solusi sebelum masalahnya jelas.",
    examples: problems.map((problem) => problem.gap),
    feedback: "Rumusan masalah yang spesifik memudahkanmu menentukan siapa yang terdampak dan bukti apa yang perlu dicari.",
  },
  {
    key: "target",
    title: "Tentukan objek atau sasaran",
    prompt: "Siapa pengguna, komunitas, organisme, proses, atau lingkungan yang menjadi fokus gagasanmu?",
    examples: targetOptions,
    feedback: "Sasaran yang terdefinisi membantu menjaga lingkup penelitian tetap realistis.",
  },
  {
    key: "method",
    title: "Pilih pendekatan atau metode",
    prompt: "Pilih cara untuk memahami masalah atau menguji solusi. Sesuaikan metode dengan pertanyaan yang ingin dijawab.",
    examples: methods,
    feedback: "Metode sebaiknya menghasilkan bukti yang langsung menjawab rumusan masalah.",
  },
  {
    key: "innovation",
    title: "Tentukan inovasi yang akan dieksplorasi",
    prompt: "Tuliskan teknologi, rancangan, proses, layanan, atau pendekatan baru yang akan kamu kembangkan atau uji.",
    examples: innovations,
    feedback: "Jelaskan apa yang berbeda dan bagaimana kamu akan membuktikan manfaatnya.",
  },
  {
    key: "outcome",
    title: "Tentukan hasil atau dampak yang ingin dicapai",
    prompt: "Pilih perubahan yang ingin diamati. Buat hasilnya cukup konkret untuk dievaluasi.",
    examples: outcomes,
    feedback: "Hasil yang terukur membuat hubungan antara masalah, metode, dan solusi lebih mudah ditelaah.",
  },
];

function renderBuilder() {
  if (state.builder.complete) {
    renderBuilderResult();
    return;
  }
  const stepIndex = Math.min(state.builder.step, builderStepCount - 1);
  const step = builderSteps[stepIndex];
  const value = state.builder.answers[stepIndex] || "";
  const percent = (stepIndex / builderStepCount) * 100;
  const suggestions = step.examples.slice(0, 6);
  workspaceContent.innerHTML = `
    ${gameHeader("builder", percent, `Langkah ${stepIndex + 1} dari ${builderStepCount}`, state.builder.score)}
    <form class="idea-game-form builder-form" data-game-form="builder">
      ${state.builder.feedback ? `<p class="builder-step-feedback" role="status">${escapeHtml(state.builder.feedback)}</p>` : ""}
      <div class="builder-step-heading"><span>LANGKAH ${String(stepIndex + 1).padStart(2, "0")} / 05</span><h4>${escapeHtml(step.title)}</h4><p>${escapeHtml(step.prompt)}</p></div>
      <label class="game-field builder-answer-field">
        <span>${escapeHtml(step.title)}</span>
        <textarea name="answer" list="builder-suggestions" rows="3" minlength="3" maxlength="180" required placeholder="Tulis dengan bahasamu sendiri">${escapeHtml(value)}</textarea>
        ${datalist("builder-suggestions", step.examples)}
      </label>
      <div class="suggestion-chip-list" aria-label="Contoh untuk langkah ini">
        ${suggestions.map((example) => `<button type="button" data-action="builder-suggest" data-value="${escapeHtml(example)}">${escapeHtml(example)}</button>`).join("")}
      </div>
      <p class="builder-guidance">Contoh hanya pemantik. Pilih atau tulis konteks yang benar-benar ingin kamu teliti.</p>
      <div class="builder-navigation">
        <button type="button" class="game-secondary-button" data-action="builder-back-step" ${stepIndex === 0 ? "disabled" : ""}>← Sebelumnya</button>
        <button type="submit" class="game-primary-button">${stepIndex === builderStepCount - 1 ? "Susun alternatif judul" : "Simpan & lanjut"} <span>→</span></button>
      </div>
      <p class="game-live-message" data-game-live role="status"></p>
    </form>
  `;
}

function builderTitles(answers) {
  const [problem, target, method, innovation, outcome] = answers;
  return [
    `Pengembangan ${phraseCase(innovation)} bagi ${target} melalui ${phraseCase(method)} untuk ${phraseCase(outcome)}`,
    `Pemanfaatan ${phraseCase(innovation)} bagi ${target} untuk menjawab ${phraseCase(problem)}`,
    `Perancangan ${phraseCase(innovation)} bagi ${target}: ${phraseCase(method)}`,
  ];
}

function submitBuilder(form) {
  const answer = String(new FormData(form).get("answer") || "").trim();
  if (answer.length < 3) {
    setGameMessage("Tambahkan sedikit konteks agar langkah ini cukup jelas untuk dikembangkan.", true);
    return;
  }
  const stepIndex = Math.min(state.builder.step, builderStepCount - 1);
  state.builder.answers[stepIndex] = answer;
  state.builder.feedback = builderSteps[stepIndex].feedback;
  if (!state.builder.awardedSteps) state.builder.awardedSteps = [];
  if (!state.builder.awardedSteps.includes(stepIndex)) {
    state.builder.awardedSteps.push(stepIndex);
    state.builder.score += 5;
    addXP(5);
  }

  if (stepIndex === builderStepCount - 1) {
    state.builder.step = builderStepCount;
    state.builder.complete = true;
    state.builder.titles = builderTitles(state.builder.answers);
    state.builder.score += 10;
    addXP(10);
    state.carry = {
      problem: state.builder.answers[0],
      target: state.builder.answers[1],
      method: state.builder.answers[2],
      innovation: state.builder.answers[3],
      outcome: state.builder.answers[4],
    };
    persistState();
    renderBuilderResult();
    return;
  }

  state.builder.step = stepIndex + 1;
  persistState();
  renderBuilder();
}

function renderBuilderResult() {
  const titles = Array.isArray(state.builder.titles) ? state.builder.titles : builderTitles(state.builder.answers);
  const [problem, target, method, innovation, outcome] = state.builder.answers;
  const question = `Bagaimana ${method.toLocaleLowerCase("id")} dapat membantu ${target} mengembangkan ${innovation.toLocaleLowerCase("id")} untuk ${outcome} dalam konteks ${problem}?`;
  const shareText = `Title Builder — rumusan gagasan\n\nMasalah: ${problem}\nSasaran: ${target}\nMetode: ${method}\nInovasi: ${innovation}\nHasil yang dituju: ${outcome}\n\nPertanyaan awal:\n${question}\n\nAlternatif judul:\n${titles.map((title, index) => `${index + 1}. ${title}`).join("\n")}\n\nPeriksa kembali kelayakan, kebaruan, dan kesesuaian metode dengan pembimbing atau sumber tepercaya.`;
  setCurrentShare("Rancangan Title Builder", shareText);
  workspaceContent.innerHTML = `
    ${gameHeader("builder", 100, "Lima tahap perumusan selesai", state.builder.score)}
    <section class="game-result-panel">
      <p class="game-result-eyebrow">RANGKAIAN GAGASANMU</p>
      <h4>Masalah → sasaran → metode → inovasi → dampak</h4>
      <p class="builder-research-question"><strong>Pertanyaan awal</strong><br />${escapeHtml(question)}</p>
      ${renderTitleCards(titles)}
      <p class="game-disclaimer">Ini adalah draf untuk membantu diskusi. Pastikan rancangan sesuai bukti, sumber daya, etika, dan panduan PKM yang berlaku.</p>
      <div class="game-result-next">${setNextButton("analyzer", "Uji judul di Title Analyzer", false, false, titles[0])}${setNextButton("detective", "Uji cara berpikir di Idea Detective", false, true)}</div>
      ${resultToolbar()}
    </section>
  `;
}

function getLikedSwipeIdeas() {
  const liked = new Set(state.swipe.likedIds);
  return swipeDeck.filter((idea) => liked.has(idea.id));
}

function saveSwipeIdea(idea) {
  const id = `swipe-${idea.id}`;
  if (state.savedItems.some((item) => item.id === id)) return;
  const text = `Permasalahan: ${idea.context}\nBidang: ${idea.domain}\nPendekatan: ${idea.idea}\nInovasi: ${idea.innovation}\nMetode eksplorasi: ${idea.method}\nHasil yang dapat dikaji: ${idea.outcome}`;
  state.savedItems.push({ id, type: "idea", gameId: "swipe", title: idea.idea, text });
  state.savedItems = state.savedItems.slice(-40);
}

function swipeCardMarkup(idea, index) {
  const problem = problems.find((item) => item.id === idea.problemId);
  return `
    <article class="swipe-card-front" tabindex="0" aria-label="Kartu inspirasi ${index + 1} dari ${swipeDeck.length}">
      <div class="swipe-card-art">
        <span>${escapeHtml(idea.domain)}</span>
        <span class="swipe-card-mark" aria-hidden="true">${String(index + 1).padStart(2, "0")}</span>
        <div class="swipe-card-orbit" aria-hidden="true"></div>
      </div>
      <div class="swipe-card-copy">
        <p class="swipe-card-kicker">GAGASAN ${String(index + 1).padStart(2, "0")} / ${swipeDeck.length}</p>
        <h4>${escapeHtml(idea.idea)}</h4>
        <p>${escapeHtml(idea.context)}.</p>
        <div class="swipe-card-tags"><span>${escapeHtml(idea.innovation)}</span><span>${escapeHtml(idea.method)}</span></div>
        <details class="swipe-card-detail"><summary>Mengapa menarik untuk dieksplorasi?</summary><p>${escapeHtml(problem?.rationale || "Uji kebutuhan dan kelayakan gagasan dengan calon pengguna.")}</p></details>
      </div>
      <span class="swipe-stamp swipe-stamp-like" aria-hidden="true">SIMPAN</span>
      <span class="swipe-stamp swipe-stamp-pass" aria-hidden="true">LEWATI</span>
    </article>
  `;
}

function renderSwipe() {
  if (state.swipe.complete) {
    renderSwipeResult();
    return;
  }
  if (state.swipe.index >= swipeDeck.length) {
    finishSwipe();
    return;
  }
  const index = state.swipe.index;
  const idea = swipeDeck[index];
  const progress = (index / swipeDeck.length) * 100;
  workspaceContent.innerHTML = `
    ${gameHeader("swipe", progress, `Kartu ${index + 1} dari ${swipeDeck.length}`, state.swipe.score)}
    <div class="swipe-game-layout">
      <div class="swipe-instructions">
        <p class="game-step-tag">PILIH DENGAN INTUISIMU</p>
        <h4>Masalah mana yang membuatmu penasaran?</h4>
        <p>Geser kartu ke kanan untuk menyimpan atau ke kiri untuk melewati. Kamu juga bisa memakai tombol.</p>
        <div class="swipe-choice-legend"><span>← Lewati</span><span>Simpan →</span></div>
        <p class="swipe-liked-count">${state.swipe.likedIds.length} gagasan tersimpan di perjalanan ini</p>
      </div>
      <div class="swipe-stage" aria-label="Kartu inspirasi">
        <div class="swipe-card-back" aria-hidden="true"></div>
        ${swipeCardMarkup(idea, index)}
        <div class="swipe-controls">
          <button type="button" class="swipe-pass-button" data-action="swipe-pass" aria-label="Lewati gagasan ini">Lewati <span>←</span></button>
          <button type="button" class="swipe-like-button" data-action="swipe-like" aria-label="Simpan gagasan ini">Simpan <span>♥</span></button>
        </div>
      </div>
    </div>
    <p class="game-live-message" data-game-live role="status"></p>
  `;
}

function finishSwipe() {
  state.swipe.complete = true;
  if (!state.swipe.bonusAwarded) {
    state.swipe.score += 10;
    state.swipe.bonusAwarded = true;
    addXP(10);
  }
  const liked = getLikedSwipeIdeas();
  if (liked.length > 0) {
    const first = liked[0];
    const problem = problems.find((item) => item.id === first.problemId);
    state.carry = {
      domain: first.domain,
      problem: first.context,
      target: problem?.targets[0] || "",
      method: first.method,
      innovation: first.innovation,
      outcome: first.outcome,
    };
  }
  persistState();
  renderSwipeResult();
}

function recordSwipe(liked) {
  if (activeGame !== "swipe" || state.swipe.complete) return;
  const idea = swipeDeck[state.swipe.index];
  if (!idea) return;

  if (liked) {
    state.swipe.likedIds.push(idea.id);
    state.swipe.score += 5;
    addXP(5);
    saveSwipeIdea(idea);
  } else {
    state.swipe.passedIds.push(idea.id);
    state.swipe.score += 1;
    addXP(1);
  }
  state.swipe.index += 1;
  persistState();
  renderSwipe();
  workspaceContent.querySelector(".swipe-card-front")?.focus({ preventScroll: true });
}

function renderSwipeResult() {
  const liked = getLikedSwipeIdeas();
  const areaCounts = new Map();
  liked.forEach((idea) => areaCounts.set(idea.domain, (areaCounts.get(idea.domain) || 0) + 1));
  const topArea = [...areaCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  let combination = "Belum ada kombinasi yang dipilih. Coba simpan beberapa kartu, lalu bandingkan kebutuhan dan pendekatannya.";
  if (liked.length >= 2) {
    const first = liked[0];
    const second = liked[1];
    const firstProblem = problems.find((item) => item.id === first.problemId);
    combination = `Uji kemungkinan menggabungkan konteks “${first.context}” dengan pendekatan “${second.innovation}”. Mulai dengan memeriksa kebutuhan ${firstProblem?.targets[0] || "sasaran terkait"} dan kelayakan metode ${second.method.toLocaleLowerCase("id")}.`;
  } else if (liked.length === 1) {
    combination = `Kartu “${liked[0].idea}” dapat menjadi titik awal. Perjelas siapa yang terdampak, bukti apa yang tersedia, dan bagaimana pendekatannya akan diuji.`;
  }

  const likedMarkup = liked.length
    ? `<ul class="liked-idea-list">${liked.map((idea) => `<li><strong>${escapeHtml(idea.idea)}</strong><span>${escapeHtml(idea.domain)} · ${escapeHtml(idea.innovation)}</span></li>`).join("")}</ul>`
    : `<p class="game-empty-note">Kamu melewati semua kartu. Tidak masalah—gunakan Title Hunter untuk memilih konteks yang lebih dekat dengan minatmu.</p>`;
  const shareText = `Swipe Your Idea — rangkuman\n\nKartu dijelajahi: ${state.swipe.index} dari ${swipeDeck.length}\nKartu disimpan: ${liked.length}\nBidang yang paling sering dipilih: ${topArea || "Belum ada pilihan"}\n\nKombinasi untuk diuji:\n${combination}\n\nIde tersimpan:\n${liked.map((idea, index) => `${index + 1}. ${idea.idea} (${idea.domain})`).join("\n") || "Belum ada kartu yang disimpan."}`;
  setCurrentShare("Rangkuman Swipe Your Idea", shareText);
  workspaceContent.innerHTML = `
    ${gameHeader("swipe", 100, `${state.swipe.index} kartu dijelajahi · ${liked.length} disimpan`, state.swipe.score)}
    <section class="game-result-panel">
      <p class="game-result-eyebrow">POLA MINATMU</p>
      <h4>${liked.length ? `Kamu menyimpan ${liked.length} gagasan` : "Perjalanan eksplorasimu selesai"}</h4>
      <p>${topArea ? `Bidang yang paling sering kamu pilih: ${escapeHtml(topArea)}.` : "Belum ada satu bidang yang dominan. Itu bisa menjadi petunjuk untuk menjelajah lebih luas."}</p>
      <div class="game-insight-note"><strong>Kombinasi untuk diuji</strong><span>${escapeHtml(combination)}</span></div>
      ${likedMarkup}
      <p class="game-disclaimer">Kesamaan minat adalah pemantik diskusi, bukan bukti kebaruan atau kelayakan proposal.</p>
      <div class="game-result-next">${setNextButton("builder", "Rangkai pilihanmu di Title Builder", liked.length > 0, liked.length === 0)}${setNextButton("hunter", "Cari arah gagasan lain", false, true)}</div>
      ${resultToolbar()}
    </section>
  `;
}

function currentDetectiveQuestion() {
  const questionIndex = state.detective.questionIndex;
  const caseIndex = Math.floor(questionIndex / 4);
  const caseItem = detectiveCases[caseIndex];
  if (!caseItem) return null;
  const questionWithinCase = questionIndex % 4;
  const question = caseItem.questions[questionWithinCase];
  const offset = (questionIndex * 3 + caseIndex) % question.choices.length;
  const choices = question.choices.map((choice, index) => ({ choice, index }));
  const displayedChoices = [...choices.slice(offset), ...choices.slice(0, offset)];
  return {
    caseItem,
    questionWithinCase,
    question,
    displayedChoices,
    answerIndex: displayedChoices.findIndex((choice) => choice.index === question.answer),
  };
}

function renderDetective() {
  if (state.detective.complete || state.detective.questionIndex >= detectiveQuestionCount) {
    state.detective.complete = true;
    renderDetectiveResult();
    return;
  }
  const current = currentDetectiveQuestion();
  if (!current) {
    setGameMessage("Tantangan tidak ditemukan. Mulai ulang permainan untuk memuat ulang kasus.", true);
    return;
  }
  const { caseItem, questionWithinCase, question, displayedChoices } = current;
  const labels = ["Akar masalah", "Tingkat urgensi", "Solusi relevan", "Peluang kebaruan"];
  const progress = (state.detective.questionIndex / detectiveQuestionCount) * 100;
  const feedback = state.detective.feedback;
  const isLastQuestion = state.detective.questionIndex === detectiveQuestionCount - 1;
  const isLastInCase = questionWithinCase === caseItem.questions.length - 1;
  workspaceContent.innerHTML = `
    ${gameHeader("detective", progress, `Kasus ${Math.floor(state.detective.questionIndex / 4) + 1} dari ${detectiveCases.length} · Tantangan ${state.detective.questionIndex + 1} dari ${detectiveQuestionCount}`, state.detective.score)}
    <section class="detective-case-panel">
      <div class="detective-case-heading"><span>${escapeHtml(caseItem.domain)}</span><span>KASUS ${String(Math.floor(state.detective.questionIndex / 4) + 1).padStart(2, "0")}</span></div>
      <h4>${escapeHtml(caseItem.title)}</h4>
      <p>${escapeHtml(caseItem.scenario)}</p>
      <p class="detective-case-note">Skenario latihan untuk pembelajaran; bukan laporan kasus terverifikasi.</p>
    </section>
    <section class="detective-question-panel">
      <p class="game-step-tag">${escapeHtml(labels[questionWithinCase])}</p>
      <h4>${escapeHtml(question.prompt)}</h4>
      ${feedback ? `
        <div class="detective-feedback ${feedback.correct ? "is-correct" : "is-review"}" role="status">
          <strong>${feedback.correct ? "Tepat—+10 poin latihan" : "Belum tepat—gunakan pembahasan untuk meninjau"}</strong>
          <p>Jawaban paling sesuai: ${escapeHtml(question.choices[question.answer])}</p>
          <p>${escapeHtml(question.feedback)}</p>
        </div>
        <button type="button" class="game-primary-button" data-action="detective-next">${isLastQuestion ? "Lihat hasil investigasi" : isLastInCase ? "Lanjut ke kasus berikutnya" : "Tantangan berikutnya"} <span>→</span></button>
      ` : `
        <div class="detective-answer-list" role="group" aria-label="Pilih jawaban">
          ${displayedChoices.map(({ choice }, index) => `
            <button type="button" class="detective-answer ${state.detective.selectedIndex === index ? "is-selected" : ""}" data-action="detective-select" data-answer-index="${index}" aria-pressed="${state.detective.selectedIndex === index}">
              <span>${String.fromCharCode(65 + index)}</span>${escapeHtml(choice)}
            </button>
          `).join("")}
        </div>
        <button type="button" class="game-primary-button" data-action="detective-check" ${state.detective.selectedIndex === null ? "disabled" : ""}>Periksa jawaban <span>→</span></button>
      `}
    </section>
    <p class="game-live-message" data-game-live role="status"></p>
  `;
}

function submitDetectiveAnswer() {
  const current = currentDetectiveQuestion();
  if (!current || state.detective.selectedIndex === null) return;
  const { question, answerIndex } = current;
  const correct = state.detective.selectedIndex === answerIndex;
  const answer = { selectedIndex: state.detective.selectedIndex, correct };
  state.detective.answers[state.detective.questionIndex] = answer;
  state.detective.feedback = { correct, explanation: question.feedback };
  if (correct) {
    state.detective.score += 10;
    addXP(10);
  } else {
    addXP(2);
  }
  persistState();
  renderDetective();
}

function nextDetectiveQuestion() {
  if (state.detective.questionIndex >= detectiveQuestionCount - 1) {
    state.detective.complete = true;
    addXP(15);
    persistState();
    renderDetectiveResult();
    return;
  }
  state.detective.questionIndex += 1;
  state.detective.selectedIndex = null;
  state.detective.feedback = null;
  persistState();
  renderDetective();
}

function renderDetectiveResult() {
  const maximum = detectiveQuestionCount * 10;
  const percent = Math.round((state.detective.score / maximum) * 100);
  const summary = percent >= 75
    ? "Kamu konsisten membedakan gejala, akar masalah, dan solusi yang dapat diuji."
    : percent >= 45
      ? "Kamu sudah menemukan beberapa pola. Tinjau kembali hubungan antara bukti masalah dan pilihan solusi."
      : "Investigasi awal selesai. Coba ulangi sambil memisahkan asumsi dari informasi yang benar-benar tersedia.";
  const lastCase = detectiveCases[detectiveCases.length - 1];
  state.carry = { domain: lastCase.domain, problem: lastCase.scenario };
  const shareText = `Idea Detective — hasil investigasi\n\nSkor latihan: ${state.detective.score} dari ${maximum}\nTantangan: ${detectiveQuestionCount}\n\n${summary}\n\nPelajaran utama: rumuskan masalah berdasarkan bukti, tentukan urgensi sesuai konteks, lalu pilih solusi yang dapat diuji.`;
  setCurrentShare("Hasil Idea Detective", shareText);
  workspaceContent.innerHTML = `
    ${gameHeader("detective", 100, `${detectiveQuestionCount} tantangan selesai`, state.detective.score)}
    <section class="game-result-panel detective-result">
      <p class="game-result-eyebrow">INVESTIGASI SELESAI</p>
      <h4>${state.detective.score} / ${maximum} poin latihan</h4>
      <div class="detective-score-ring" style="--score:${percent}%"><strong>${percent}%</strong><span>ketepatan jawaban</span></div>
      <p>${escapeHtml(summary)}</p>
      <div class="game-insight-note"><strong>Gunakan pola ini pada idemu</strong><span>Catat gejala, validasi akar masalah dengan pihak terkait, bandingkan urgensi, dan jelaskan mengapa solusi lebih sesuai daripada alternatif lain.</span></div>
      <p class="game-disclaimer">Skor mencerminkan jawaban pada latihan kasus ini saja; bukan evaluasi resmi atas proposal.</p>
      <div class="game-result-next">
        ${setNextButton("builder", "Kembangkan kasus terakhir di Title Builder", true)}
      </div>
      ${resultToolbar()}
    </section>
  `;
}

function analyzerFormMarkup() {
  const draft = state.analyzer.draft;
  return `
    <form class="idea-game-form analyzer-form" data-game-form="analyzer">
      <div class="game-form-intro">
        <span class="game-step-tag">PEMERIKSAAN STRUKTUR</span>
        <p>Analisis berjalan di perangkat ini menggunakan petunjuk kata dan isianmu. Semakin lengkap konteksnya, semakin berguna umpan baliknya.</p>
      </div>
      <label class="game-field analyzer-title-field"><span>Judul yang ingin kamu periksa</span>
        <textarea name="title" rows="3" minlength="8" maxlength="220" required placeholder="Tulis judul PKM yang sedang kamu kembangkan">${escapeHtml(draft.title || "")}</textarea>
      </label>
      <div class="game-form-grid analyzer-context-grid">
        <label class="game-field"><span>Masalah atau konteks <small>Opsional</small></span>
          <textarea name="problem" rows="2" maxlength="320" placeholder="Kondisi apa yang ingin dijawab?">${escapeHtml(draft.problem || "")}</textarea>
        </label>
        <label class="game-field"><span>Objek atau sasaran <small>Opsional</small></span>
          <input name="target" list="analyzer-targets" maxlength="100" value="${escapeHtml(draft.target || "")}" placeholder="Siapa atau apa yang menjadi fokus?" />
          ${datalist("analyzer-targets", targetOptions)}
        </label>
        <label class="game-field"><span>Metode atau pendekatan <small>Opsional</small></span>
          <input name="method" list="analyzer-methods" maxlength="100" value="${escapeHtml(draft.method || "")}" placeholder="Bagaimana idemu akan diuji?" />
          ${datalist("analyzer-methods", methods)}
        </label>
        <label class="game-field"><span>Inovasi atau solusi <small>Opsional</small></span>
          <input name="innovation" list="analyzer-innovations" maxlength="120" value="${escapeHtml(draft.innovation || "")}" placeholder="Apa yang dikembangkan atau dibandingkan?" />
          ${datalist("analyzer-innovations", innovations)}
        </label>
        <label class="game-field"><span>Hasil yang ingin dicapai <small>Opsional</small></span>
          <input name="outcome" list="analyzer-outcomes" maxlength="140" value="${escapeHtml(draft.outcome || "")}" placeholder="Perubahan apa yang dapat diamati?" />
          ${datalist("analyzer-outcomes", outcomes)}
        </label>
      </div>
      <div class="analyzer-local-note"><span aria-hidden="true">i</span><p>Ini pemeriksaan heuristik untuk membantu revisi. Bukan penilaian resmi, prediksi, atau jaminan lolos seleksi PKM.</p></div>
      <button class="game-primary-button" type="submit">Periksa struktur judul <span>→</span></button>
      <p class="game-live-message" data-game-live role="status"></p>
    </form>
  `;
}

function renderAnalyzer() {
  if (state.analyzer.complete && state.analyzer.result) {
    renderAnalyzerResult();
    return;
  }
  const draft = state.analyzer.draft;
  const filled = ["title", "problem", "target", "method", "innovation", "outcome"]
    .filter((key) => String(draft[key] || "").trim()).length;
  workspaceContent.innerHTML = `
    ${gameHeader("analyzer", (filled / 6) * 100, `${filled} dari 6 unsur konteks terisi`, state.analyzer.score)}
    ${analyzerFormMarkup()}
  `;
  updateAnalyzerProgress();
}

function updateAnalyzerProgress() {
  const form = workspaceContent.querySelector('[data-game-form="analyzer"]');
  if (!form) return;
  const values = Object.fromEntries(new FormData(form).entries());
  const fields = ["title", "problem", "target", "method", "innovation", "outcome"];
  const filled = fields.filter((key) => String(values[key] || "").trim()).length;
  updateProgressMeter((filled / fields.length) * 100, `${filled} dari ${fields.length} unsur konteks terisi`);
}

function findMention(text, list) {
  const normalized = normalizeText(text);
  return list.find((item) => {
    const phrase = normalizeText(item);
    return phrase.length > 3 && normalized.includes(phrase);
  }) || "";
}

function analyzeTitle(draft) {
  const title = String(draft.title || "").trim();
  const titleNormalized = normalizeText(title);
  const allText = normalizeText([title, draft.problem, draft.target, draft.method, draft.innovation, draft.outcome].join(" "));
  const wordCount = titleNormalized ? titleNormalized.split(" ").length : 0;
  const problemMention = findMention(titleNormalized, problems.map((item) => item.title))
    || findMention(titleNormalized, problems.map((item) => item.gap));
  const targetMention = findMention(titleNormalized, targetOptions);
  const methodMention = findMention(titleNormalized, methods);
  const innovationMention = findMention(titleNormalized, innovations);
  const outcomeMention = findMention(titleNormalized, outcomes);
  const outcomeWords = /\b(untuk|guna|agar|mendukung|meningkatkan|mengurangi|memperkuat|mengoptimalkan|mempermudah)\b/u.test(titleNormalized);

  const checks = [
    {
      label: "Fokus dan panjang judul",
      complete: wordCount >= 6 && wordCount <= 24,
      note: wordCount < 6
        ? "Judul cukup singkat untuk dibaca, tetapi mungkin masih terlalu luas. Tambahkan konteks yang membatasi ruang lingkup."
        : wordCount > 24
          ? "Judul memuat banyak unsur. Pertimbangkan menghapus frasa yang tidak membantu menjelaskan fokus."
          : "Panjang judul memberi ruang untuk menyebut fokus tanpa terlalu melebar.",
    },
    {
      label: "Permasalahan",
      complete: String(draft.problem || "").trim().length >= 20 || Boolean(problemMention),
      note: String(draft.problem || "").trim().length >= 20 || problemMention
        ? "Konteks masalah sudah mulai terlihat. Pastikan pernyataannya didukung observasi atau sumber."
        : "Masalah belum tampak spesifik. Tambahkan konteks masalah dan bukti awal yang bisa diverifikasi.",
    },
    {
      label: "Objek atau sasaran",
      complete: String(draft.target || "").trim().length >= 3 || Boolean(targetMention),
      note: String(draft.target || "").trim().length >= 3 || targetMention
        ? "Objek atau sasaran sudah disebut. Cek apakah cakupannya realistis untuk waktu dan sumber daya tim."
        : "Sasaran belum jelas. Sebutkan pengguna, komunitas, organisme, proses, atau lingkungan yang menjadi fokus.",
    },
    {
      label: "Metode atau pendekatan",
      complete: String(draft.method || "").trim().length >= 3 || Boolean(methodMention),
      note: String(draft.method || "").trim().length >= 3 || methodMention
        ? "Pendekatan sudah terindikasi. Hubungkan metode dengan pertanyaan dan jenis bukti yang dibutuhkan."
        : "Cara menguji gagasan belum terlihat. Tentukan metode yang dapat menjawab pertanyaan penelitian.",
    },
    {
      label: "Inovasi atau solusi",
      complete: String(draft.innovation || "").trim().length >= 3 || Boolean(innovationMention),
      note: String(draft.innovation || "").trim().length >= 3 || innovationMention
        ? "Unsur solusi sudah disebut. Jelaskan perbedaannya dari pendekatan yang telah digunakan."
        : "Unsur solusi masih umum. Jelaskan apa yang akan dikembangkan, dibandingkan, atau diuji.",
    },
    {
      label: "Relevansi dan hasil",
      complete: String(draft.outcome || "").trim().length >= 8 || Boolean(outcomeMention) || outcomeWords,
      note: String(draft.outcome || "").trim().length >= 8 || outcomeMention || outcomeWords
        ? "Arah hasil mulai terbaca. Pastikan hasil yang diharapkan dapat diamati, bukan hanya diklaim."
        : "Hubungan solusi dengan kebutuhan belum jelas. Nyatakan perubahan yang ingin diamati.",
    },
  ];

  const missing = checks.filter((check) => !check.complete);
  const focusTerm = title.replace(/[.!?;:]+$/u, "").trim();
  const explicitProblem = String(draft.problem || "").trim() || problemMention;
  const problemText = explicitProblem || focusTerm;
  const target = String(draft.target || "").trim() || targetMention;
  const method = String(draft.method || "").trim() || methodMention;
  const innovation = String(draft.innovation || "").trim() || innovationMention;
  const outcome = String(draft.outcome || "").trim() || outcomeMention;
  const phraseInnovation = phraseCase(innovation || "solusi yang dirancang");
  const phraseTarget = phraseCase(target);
  const phraseMethod = phraseCase(method);
  const phraseOutcome = phraseCase(outcome);
  const phraseProblem = phraseCase(explicitProblem);
  const problemIncludesTarget = Boolean(target && normalizeText(explicitProblem).includes(normalizeText(target)));
  const alternativeTitles = [
    `Pengembangan ${phraseInnovation}${target ? ` bagi ${phraseTarget}` : ""}${method ? ` melalui ${phraseMethod}` : ""}${outcome ? ` untuk ${phraseOutcome}` : ""}`,
    explicitProblem
      ? `Kajian ${phraseProblem}${target && !problemIncludesTarget ? ` pada ${phraseTarget}` : ""}${method ? ` menggunakan ${phraseMethod}` : ""}`
      : `Kajian kebutuhan${target ? ` pada ${phraseTarget}` : " dalam konteks yang dipilih"}${method ? ` melalui ${phraseMethod}` : ""}`,
    `Rancang Bangun ${phraseInnovation}${target ? ` bagi ${phraseTarget}` : ""}${outcome ? ` untuk ${phraseOutcome}` : ""}`,
  ];
  const recommendations = missing.length
    ? missing.map((check) => check.note)
    : ["Semua unsur pemeriksaan memiliki petunjuk. Sekarang uji kembali apakah setiap unsur punya bukti, metode, dan batasan yang jelas."];

  return {
    wordCount,
    checks,
    recommendations,
    alternatives: [...new Set(alternativeTitles)],
    detected: { problem: problemText, target, method, innovation, outcome },
    summary: `${checks.filter((check) => check.complete).length} dari ${checks.length} unsur terdeteksi dari judul dan konteks yang kamu masukkan.`,
    allText,
  };
}

function submitAnalyzer(form) {
  const values = Object.fromEntries(new FormData(form).entries());
  Object.keys(values).forEach((key) => { values[key] = String(values[key]).trim(); });
  if (values.title.length < 8) {
    setGameMessage("Masukkan judul yang cukup lengkap agar dapat diperiksa.", true);
    return;
  }
  const result = analyzeTitle(values);
  state.analyzer.draft = values;
  state.analyzer.result = result;
  state.analyzer.complete = true;
  state.analyzer.score += 20;
  addXP(20);
  state.carry = {
    problem: values.problem || result.detected.problem,
    target: values.target || result.detected.target,
    method: values.method || result.detected.method,
    innovation: values.innovation || result.detected.innovation,
    outcome: values.outcome || result.detected.outcome,
  };
  persistState();
  renderAnalyzerResult();
}

function renderAnalyzerResult() {
  const result = state.analyzer.result;
  if (!result) {
    state.analyzer.complete = false;
    renderAnalyzer();
    return;
  }
  const draft = state.analyzer.draft;
  const shareText = `Title Analyzer — catatan revisi\n\nJudul: ${draft.title}\n${result.summary}\n\n${result.checks.map((check) => `${check.complete ? "✓" : "•"} ${check.label}: ${check.note}`).join("\n")}\n\nRekomendasi:\n${result.recommendations.map((item, index) => `${index + 1}. ${item}`).join("\n")}\n\nAlternatif struktur:\n${result.alternatives.map((item, index) => `${index + 1}. ${item}`).join("\n")}\n\nAnalisis ini bersifat heuristik dan bukan penilaian resmi atau jaminan lolos seleksi PKM.`;
  setCurrentShare("Catatan Title Analyzer", shareText);
  workspaceContent.innerHTML = `
    ${gameHeader("analyzer", 100, "Pemeriksaan struktur selesai", state.analyzer.score)}
    <section class="game-result-panel analyzer-result">
      <p class="game-result-eyebrow">CATATAN PENGEMBANGAN JUDUL</p>
      <h4>${escapeHtml(result.summary)}</h4>
      <p class="analyzer-original-title">${escapeHtml(draft.title)}</p>
      <div class="analyzer-check-list">${result.checks.map((check) => `
        <article class="analyzer-check ${check.complete ? "is-detected" : "needs-detail"}">
          <span>${check.complete ? "Terlihat" : "Perlu dirinci"}</span>
          <h5>${escapeHtml(check.label)}</h5>
          <p>${escapeHtml(check.note)}</p>
        </article>
      `).join("")}</div>
      <div class="analyzer-recommendations"><h5>Langkah revisi yang bisa dicoba</h5><ul>${result.recommendations.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul></div>
      <div class="analyzer-alternatives"><h5>Beberapa alternatif struktur</h5><p>Gunakan hanya bagian yang sesuai dengan isi risetmu; alternatif ini tidak memverifikasi kebaruan.</p>
        <div class="generated-title-list">${result.alternatives.map((title, index) => `
          <article class="generated-title-card"><span>STRUKTUR ${String(index + 1).padStart(2, "0")}</span><h4>${escapeHtml(title)}</h4></article>
        `).join("")}</div>
      </div>
      <p class="game-disclaimer">Analisis ini memakai heuristik lokal dari kata dan konteks yang dimasukkan. Bukan penilaian resmi, prediksi, atau jaminan lolos seleksi PKM.</p>
      <div class="game-result-next">${setNextButton("builder", "Susun ulang di Title Builder", true)}${setNextButton("detective", "Uji konsep di Idea Detective", false, true)}</div>
      ${resultToolbar()}
    </section>
  `;
}

function renderActiveGame() {
  workspaceLabel.textContent = games[activeGame].title;
  if (activeGame === "hunter") renderHunter();
  else if (activeGame === "swipe") renderSwipe();
  else if (activeGame === "builder") renderBuilder();
  else if (activeGame === "detective") renderDetective();
  else if (activeGame === "analyzer") renderAnalyzer();
}

function resetGameSession(gameId) {
  const initial = defaultState();
  state[gameId] = initial[gameId];
}

function startGame(gameId, options = {}) {
  if (!games[gameId]) {
    storageNote.textContent = "Permainan yang diminta tidak ditemukan. Muat ulang halaman untuk mencoba kembali.";
    storageNote.classList.add("storage-warning");
    return;
  }
  if (options.newSession) resetGameSession(gameId);
  if (options.useCarry && gameId === "builder") {
    resetGameSession("builder");
    applyCarryToBuilder();
  }
  if (options.title && gameId === "analyzer") {
    resetGameSession("analyzer");
    state.analyzer.draft = { title: options.title };
  }

  activeGame = gameId;
  workspace.hidden = false;
  renderActiveGame();
  persistState();
  workspace.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  workspaceContent.querySelector(".workspace-title")?.focus({ preventScroll: true });
}

function exitWorkspace() {
  workspace.hidden = true;
  playground.querySelector('[data-start-game]')?.focus({ preventScroll: true });
  playground.querySelector(".playground-game-grid").scrollIntoView({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    block: "start",
  });
}

function resetCurrentGame() {
  if (!activeGame) return;
  const oldDraft = activeGame === "analyzer" ? { ...state.analyzer.draft } : null;
  resetGameSession(activeGame);
  if (activeGame === "analyzer" && oldDraft) state.analyzer.draft = oldDraft;
  if (activeGame === "builder") applyCarryToBuilder();
  persistState();
  renderActiveGame();
  workspaceContent.querySelector(".workspace-title")?.focus({ preventScroll: true });
}

function saveCurrentResult() {
  if (!currentShare.title || !currentShare.text || !activeGame) {
    setGameMessage("Belum ada hasil yang bisa disimpan.", true);
    return;
  }
  const alreadySaved = state.savedItems.some((item) => item.type === "result"
    && item.gameId === activeGame && item.title === currentShare.title && item.text === currentShare.text);
  if (alreadySaved) {
    setGameMessage("Hasil ini sudah ada di Ruang ide tersimpan.");
    return;
  }
  state.savedItems.push({
    id: makeId("result"),
    type: "result",
    gameId: activeGame,
    title: currentShare.title,
    text: currentShare.text,
  });
  state.savedItems = state.savedItems.slice(-40);
  persistState();
  setGameMessage("Hasil tersimpan di Ruang ide tersimpan.");
}

async function copyText(text, successMessage) {
  try {
    if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is unavailable in this browser context.");
    await navigator.clipboard.writeText(text);
    setGameMessage(successMessage);
  } catch (error) {
    console.error("Could not copy PKM Idea Playground content:", error);
    setGameMessage("Browser tidak mengizinkan penyalinan otomatis. Pilih teks hasil lalu salin secara manual.", true);
  }
}

function updateFormDraft(form) {
  const values = Object.fromEntries(new FormData(form).entries());
  Object.keys(values).forEach((key) => { values[key] = String(values[key]); });
  if (form.dataset.gameForm === "hunter") {
    state.hunter.form = values;
    persistState();
    updateHunterProgress();
  } else if (form.dataset.gameForm === "builder") {
    state.builder.answers[state.builder.step] = values.answer || "";
    persistState();
    updateProgressMeter((state.builder.step / builderStepCount) * 100, `Langkah ${state.builder.step + 1} dari ${builderStepCount}`);
  } else if (form.dataset.gameForm === "analyzer") {
    state.analyzer.draft = values;
    persistState();
    updateAnalyzerProgress();
  }
}

function handleWorkspaceSubmit(event) {
  const form = event.target.closest("form[data-game-form]");
  if (!form) return;
  event.preventDefault();
  if (form.dataset.gameForm === "hunter") submitHunter(form);
  else if (form.dataset.gameForm === "builder") submitBuilder(form);
  else if (form.dataset.gameForm === "analyzer") submitAnalyzer(form);
}

async function clearAllProgress() {
  if (!window.confirm("Hapus semua progres, ide yang disimpan, dan hasil permainan di akunmu?")) return;
  try {
    localStorage.removeItem(STORAGE_KEY);
    state = defaultState();
    activeGame = null;
    currentShare = { title: "", text: "" };
    workspace.hidden = true;
    storageIssue = "";
    if (storageAdapter?.clearProgress) {
      await storageAdapter.clearProgress(JSON.stringify(state));
    }
    updateStorageNote();
    renderProfile();
    renderSavedItems();
    playground.querySelector(".playground-game-grid").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    storageIssue = "Progres tidak dapat dihapus dari penyimpanan akun. Coba kembali beberapa saat lagi.";
    console.error("Could not clear PKM Idea Playground progress:", error);
    updateStorageNote();
  }
}

function handlePlaygroundClick(event) {
  if (!(event.target instanceof Element)) return;
  const startButton = event.target.closest("[data-start-game]");
  if (startButton) {
    startGame(startButton.dataset.startGame, {
      useCarry: startButton.dataset.useCarry === "true",
      newSession: startButton.dataset.newSession === "true",
      title: startButton.dataset.title || "",
    });
    return;
  }

  const savedAction = event.target.closest("[data-saved-action]");
  if (savedAction) {
    const item = state.savedItems.find((saved) => saved.id === savedAction.dataset.savedId);
    if (!item) return;
    if (savedAction.dataset.savedAction === "remove") {
      state.savedItems = state.savedItems.filter((saved) => saved.id !== item.id);
      persistState();
    } else if (savedAction.dataset.savedAction === "copy") {
      copyText(`${item.title}\n\n${item.text}`, "Catatan tersalin.");
    }
    return;
  }

  const actionButton = event.target.closest("[data-action], [data-playground-action]");
  if (!actionButton) return;
  const action = actionButton.dataset.action || actionButton.dataset.playgroundAction;

  if (action === "back") {
    exitWorkspace();
  } else if (action === "clear-progress") {
    clearAllProgress();
  } else if (action === "replay") {
    resetCurrentGame();
  } else if (action === "save-result") {
    saveCurrentResult();
  } else if (action === "copy-result") {
    copyText(currentShare.text, "Hasil permainan tersalin.");
  } else if (action === "swipe-like") {
    recordSwipe(true);
  } else if (action === "swipe-pass") {
    recordSwipe(false);
  } else if (action === "analyze-title") {
    const title = actionButton.dataset.title || "";
    startGame("analyzer", { title });
  } else if (action === "builder-suggest") {
    const input = workspaceContent.querySelector('[data-game-form="builder"] textarea[name="answer"]');
    if (input) {
      input.value = actionButton.dataset.value || "";
      state.builder.answers[state.builder.step] = input.value;
      persistState();
      input.focus();
    }
  } else if (action === "builder-back-step") {
    if (state.builder.step > 0) {
      state.builder.step -= 1;
      state.builder.feedback = "";
      persistState();
      renderBuilder();
      workspaceContent.querySelector('textarea[name="answer"]')?.focus({ preventScroll: true });
    }
  } else if (action === "detective-select") {
    state.detective.selectedIndex = Number(actionButton.dataset.answerIndex);
    persistState();
    renderDetective();
  } else if (action === "detective-check") {
    submitDetectiveAnswer();
  } else if (action === "detective-next") {
    nextDetectiveQuestion();
  }
}

function bindSwipeInteractions() {
  workspace.addEventListener("pointerdown", (event) => {
    if (activeGame !== "swipe" || event.button !== 0) return;
    const card = event.target.closest(".swipe-card-front");
    if (!card) return;
    swipePointer = { card, startX: event.clientX, startY: event.clientY };
    card.setPointerCapture(event.pointerId);
  });

  workspace.addEventListener("pointermove", (event) => {
    if (!swipePointer) return;
    const deltaX = event.clientX - swipePointer.startX;
    const deltaY = event.clientY - swipePointer.startY;
    if (Math.abs(deltaX) < Math.abs(deltaY)) return;
    swipePointer.card.style.transform = `translateX(${deltaX}px) rotate(${deltaX / 18}deg)`;
    swipePointer.card.dataset.direction = deltaX >= 0 ? "like" : "pass";
  });

  workspace.addEventListener("pointerup", (event) => {
    if (!swipePointer) return;
    const deltaX = event.clientX - swipePointer.startX;
    const deltaY = event.clientY - swipePointer.startY;
    const card = swipePointer.card;
    swipePointer = null;
    if (Math.abs(deltaX) > 85 && Math.abs(deltaX) > Math.abs(deltaY)) {
      recordSwipe(deltaX > 0);
    } else {
      card.style.transform = "";
      delete card.dataset.direction;
    }
  });

  workspace.addEventListener("pointercancel", () => {
    if (!swipePointer) return;
    swipePointer.card.style.transform = "";
    delete swipePointer.card.dataset.direction;
    swipePointer = null;
  });

  workspace.addEventListener("keydown", (event) => {
    if (activeGame !== "swipe" || !event.target.closest(".swipe-card-front") || event.target.closest("button")) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      recordSwipe(true);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      recordSwipe(false);
    }
  });
}

export function initIdeaPlayground(adapter = {}) {
  storageAdapter = adapter;
  storageIssue = "";
  state = loadState(adapter.initialProgress);
  activeGame = null;
  currentShare = { title: "", text: "" };
  workspace.hidden = true;

  if (!initialized) {
    playground.addEventListener("click", handlePlaygroundClick);
    workspaceContent.addEventListener("submit", handleWorkspaceSubmit);
    workspaceContent.addEventListener("input", (event) => {
      const form = event.target.closest("form[data-game-form]");
      if (form) updateFormDraft(form);
    });
    bindSwipeInteractions();
    initialized = true;
  }

  updateStorageNote();
  renderProfile();
  renderSavedItems();
}

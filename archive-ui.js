const FAVORITES_KEY = "pkm-archive-favorites-v1";

function readFavoriteIds() {
  try {
    const stored = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]");
    return new Set(Array.isArray(stored) ? stored.filter((id) => typeof id === "string") : []);
  } catch (error) {
    console.error("Could not read saved PKM favorites:", error);
    return new Set();
  }
}

const favoriteIds = readFavoriteIds();

function updateFavoriteButton(button) {
  const isFavorite = favoriteIds.has(button.dataset.projectId);
  button.classList.toggle("is-favorite", isFavorite);
  button.setAttribute("aria-pressed", String(isFavorite));
  button.setAttribute("aria-label", isFavorite ? "Hapus dari judul favorit" : "Simpan ke judul favorit");
  button.title = isFavorite ? "Hapus dari judul favorit" : "Simpan ke judul favorit";
}

function syncFavoriteButtons() {
  document.querySelectorAll(".favorite-button[data-project-id]").forEach((button) => {
    updateFavoriteButton(button);
  });
}

window.addEventListener("storage", (event) => {
  if (event.key !== FAVORITES_KEY && event.key !== null) return;
  favoriteIds.clear();
  readFavoriteIds().forEach((id) => favoriteIds.add(id));
  syncFavoriteButtons();
});

function createFavoriteButton(projectId) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "favorite-button";
  button.dataset.projectId = projectId;
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/></svg>';

  button.addEventListener("click", () => {
    const nextFavorites = new Set(favoriteIds);
    if (nextFavorites.has(projectId)) nextFavorites.delete(projectId);
    else nextFavorites.add(projectId);

    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify([...nextFavorites]));
    } catch (error) {
      console.error("Could not save PKM favorites in this browser:", error);
      return;
    }

    favoriteIds.clear();
    nextFavorites.forEach((id) => favoriteIds.add(id));
    syncFavoriteButtons();
  });

  updateFavoriteButton(button);
  return button;
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString("id-ID");
}

function formatCompactRupiah(value) {
  if (!Number.isFinite(value)) return "—";
  if (value >= 1_000_000_000) {
    return `Rp${(value / 1_000_000_000).toLocaleString("id-ID", { maximumFractionDigits: 2 })} miliar`;
  }
  if (value >= 1_000_000) {
    return `Rp${(value / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 2 })} jt`;
  }
  return `Rp${formatNumber(Math.round(value))}`;
}

function getFundingCounter(value) {
  if (!Number.isFinite(value)) return { target: 0, prefix: "", suffix: "", decimals: 0 };
  if (value >= 1_000_000_000) {
    return { target: value / 1_000_000_000, prefix: "Rp", suffix: " miliar", decimals: 2 };
  }
  if (value >= 1_000_000) {
    return { target: value / 1_000_000, prefix: "Rp", suffix: " jt", decimals: 2 };
  }
  return { target: Math.round(value), prefix: "Rp", suffix: "", decimals: 0 };
}

function formatRupiah(value) {
  if (!Number.isFinite(value) || value <= 0) return null;
  return `Rp${formatNumber(Math.round(value))}`;
}

export function animateArchiveMetrics(container) {
  const counters = container?.querySelectorAll(".archive-metric-value[data-count-target]");
  if (!counters?.length) return;

  const showFinalValues = () => {
    counters.forEach((counter) => {
      counter.textContent = counter.dataset.countFinal;
    });
  };

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
    showFinalValues();
    return;
  }

  const animateCounter = (counter, index) => {
    const target = Number(counter.dataset.countTarget);
    const decimals = Number(counter.dataset.countDecimals);
    const prefix = counter.dataset.countPrefix || "";
    const suffix = counter.dataset.countSuffix || "";
    const finalValue = counter.dataset.countFinal;
    const duration = 1800;

    window.setTimeout(() => {
      const startedAt = performance.now();
      const update = (now) => {
        const progress = Math.min(1, (now - startedAt) / duration);
        const easedProgress = 1 - (1 - progress) ** 3;
        const currentValue = target * easedProgress;
        counter.textContent = progress === 1
          ? finalValue
          : `${prefix}${currentValue.toLocaleString("id-ID", { maximumFractionDigits: decimals })}${suffix}`;
        if (progress < 1) requestAnimationFrame(update);
      };

      requestAnimationFrame(update);
    }, index * 70);
  };

  const observer = new IntersectionObserver((entries, currentObserver) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      currentObserver.unobserve(entry.target);
      counters.forEach(animateCounter);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });

  observer.observe(container);
}

export function renderArchiveMetrics(container, metrics) {
  if (!container || !metrics) return;

  const fundingCounter = getFundingCounter(metrics.fundingTotal);
  const cards = [
    { icon: "📚", label: "Judul PKM", value: formatNumber(metrics.titleCount), target: metrics.titleCount, detail: `${metrics.yearStart}–${metrics.yearEnd}` },
    { icon: "🏆", label: "PIMNAS", value: formatNumber(metrics.pimnasCount), target: metrics.pimnasCount, detail: "judul dengan jejak PIMNAS" },
    { icon: "🏫", label: "Perguruan tinggi", value: formatNumber(metrics.campusCount), target: metrics.campusCount, detail: "kampus terwakili" },
    { icon: "🎯", label: "Jenis skema", value: formatNumber(metrics.schemeCount), target: metrics.schemeCount, detail: "skema dalam arsip" },
    {
      icon: "💰",
      label: "Dana tercatat",
      value: formatCompactRupiah(metrics.fundingTotal),
      ...fundingCounter,
      detail: `pada ${formatNumber(metrics.fundingCount)} judul`,
    },
  ];

  container.replaceChildren(...cards.map(({ icon, label, value, target, prefix = "", suffix = "", decimals = 0, detail }, index) => {
    const card = document.createElement("article");
    card.className = "archive-metric-card";
    card.dataset.reveal = "";
    card.style.setProperty("--reveal-delay", `${index * 75}ms`);

    const iconEl = document.createElement("span");
    iconEl.className = "archive-metric-icon";
    iconEl.setAttribute("aria-hidden", "true");
    iconEl.textContent = icon;

    const labelEl = document.createElement("span");
    labelEl.className = "archive-metric-label";
    labelEl.textContent = label;

    const valueEl = document.createElement("strong");
    valueEl.className = "archive-metric-value";
    valueEl.dataset.countTarget = String(Number(target) || 0);
    valueEl.dataset.countDecimals = String(decimals);
    valueEl.dataset.countPrefix = prefix;
    valueEl.dataset.countSuffix = suffix;
    valueEl.dataset.countFinal = value;
    valueEl.setAttribute("aria-label", value);
    valueEl.textContent = `${prefix}${(0).toLocaleString("id-ID")}${suffix}`;

    const detailEl = document.createElement("small");
    detailEl.className = "archive-metric-detail";
    detailEl.textContent = detail;

    card.append(iconEl, labelEl, valueEl, detailEl);
    return card;
  }));
}

export function renderArchiveMetricsNote(element, metrics) {
  if (!element || !metrics) return;
  element.textContent = `Nominal pendanaan/insentif tercatat pada ${formatNumber(metrics.fundingCount)} dari ${formatNumber(metrics.titleCount)} judul; nilai sumber bukan bukti dana telah ditransfer. ${formatNumber(metrics.fundingMissingCount)} judul belum mencantumkan nominal. ${formatNumber(metrics.verificationCount)} entri perlu verifikasi.`;
}

function createProjectInfoIcon(kind) {
  const namespace = "http://www.w3.org/2000/svg";
  const icon = document.createElementNS(namespace, "svg");
  icon.classList.add("project-info-icon");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("aria-hidden", "true");

  if (kind === "campus") {
    const building = document.createElementNS(namespace, "path");
    building.setAttribute("d", "M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6M9 10h.01M15 10h.01");
    icon.append(building);
  } else if (kind === "leader") {
    const head = document.createElementNS(namespace, "circle");
    head.setAttribute("cx", "12");
    head.setAttribute("cy", "8");
    head.setAttribute("r", "4");
    const shoulders = document.createElementNS(namespace, "path");
    shoulders.setAttribute("d", "M5 21v-1a7 7 0 0 1 14 0v1");
    icon.append(head, shoulders);
  } else {
    const cap = document.createElementNS(namespace, "path");
    cap.setAttribute("d", "m2 9 10-5 10 5-10 5L2 9Zm4 2v5c3.5 2.5 8.5 2.5 12 0v-5m4-2v6");
    icon.append(cap);
  }
  return icon;
}

function formatProjectTitle(value) {
  return String(value || "")
    .normalize("NFKC")
    .replace(/^:\s*/, "")
    .replace(/^- (?=Grallfena Oksida)/, "")
    .replace("Grallfena Oksida berbasis Limbah bKardus Termodifiklasil", "Grafena Oksida berbasis Limbah Kardus Termodifikasi")
    .replace("ELcimobsaohr bPeenwtarna Batik", "Limbah Pewarna Batik")
    .replace("pada l Akseptabilitas", "pada Akseptabilitas")
    .replace("InsectsasFu dtaunr eFoo-d", "Insects as Future Food");
}

export function createProjectCard(project, { dark = false } = {}) {
  const card = document.createElement("article");
  card.className = `project-card${dark ? " project-card--dark" : ""}`;

  const top = document.createElement("div");
  top.className = "project-card-top";

  const tags = document.createElement("div");
  tags.className = "project-card-tags";
  const addTag = (text, className) => {
    if (!text) return;
    const tag = document.createElement("span");
    tag.className = `project-chip ${className}`;
    tag.textContent = text;
    tags.append(tag);
    return tag;
  };
  addTag(project.year, "project-chip-year");
  addTag(project.scheme, "project-chip-scheme");
  if (project.isPimnas) {
    addTag("PIMNAS", "project-chip-pimnas");
  }
  for (const award of project.teamAwards || []) {
    addTag(award, "project-chip-pimnas");
  }
  const fundingText = formatRupiah(project.funding);
  const fundingTag = addTag(fundingText || "Nominal belum tercatat", fundingText ? "project-chip-funding" : "project-chip-funding-missing");
  fundingTag?.setAttribute("aria-label", fundingText ? `Nominal ${fundingText}` : "Nominal belum tercatat");

  const favoriteButton = createFavoriteButton(String(project.id || ""));
  top.append(tags, favoriteButton);

  const title = document.createElement("h3");
  title.textContent = formatProjectTitle(project.title) || "Judul PKM belum tersedia";

  const information = document.createElement("div");
  information.className = "project-card-information";
  const campus = document.createElement("span");
  campus.className = "project-card-campus";
  campus.setAttribute("aria-label", `Kampus: ${project.campus || "belum tercatat"}`);
  const campusText = document.createElement("span");
  campusText.className = "project-card-info-text";
  campusText.textContent = project.campus || "Kampus belum tercatat";
  campus.append(createProjectInfoIcon("campus"), campusText);
  information.append(campus);

  if (project.leader) {
    const leader = document.createElement("span");
    leader.className = "project-card-leader";
    leader.setAttribute("aria-label", `Ketua: ${project.leader}`);
    const leaderText = document.createElement("span");
    leaderText.className = "project-card-info-text";
    leaderText.textContent = project.leader;
    leader.append(createProjectInfoIcon("leader"), leaderText);
    information.append(leader);
  }

  if (project.supervisor) {
    const supervisor = document.createElement("span");
    supervisor.className = "project-card-supervisor";
    supervisor.setAttribute("aria-label", `Dosen pembimbing: ${project.supervisor}`);
    const supervisorText = document.createElement("span");
    supervisorText.className = "project-card-info-text";
    supervisorText.textContent = project.supervisor;
    supervisor.append(createProjectInfoIcon("supervisor"), supervisorText);
    information.append(supervisor);
  }

  for (const { nama, penghargaan } of project.individualAwards || []) {
    const award = document.createElement("span");
    award.textContent = ["Penghargaan individu", penghargaan, nama].filter(Boolean).join(" · ");
    information.append(award);
  }

  const footer = document.createElement("div");
  footer.className = "project-card-footer";
  if (project.status) {
    const status = document.createElement("span");
    status.className = "project-status";
    status.textContent = project.status.replace(/_/g, " ");
    footer.append(status);
  }

  if (project.scheme) {
    const related = document.createElement("a");
    related.className = "project-related-link";
    related.href = `./dashboard.html?scheme=${encodeURIComponent(project.scheme)}#demo-archive`;
    related.textContent = "Jelajahi skema ini";
    footer.append(related);
  }

  card.append(top, title, information, footer);
  return card;
}

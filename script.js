import summary from "virtual:archive-summary";
import { createProjectCard, renderArchiveMetrics, renderArchiveMetricsNote } from "./archive-ui.js";

const menuToggle = document.querySelector(".menu-toggle");
const navLinks = document.querySelector(".nav-links");
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
const loginButton = document.querySelector(".login-btn");
const publicSearchInput = document.querySelector("#public-search");
const publicSearchButton = document.querySelector("#public-search-button");

document.documentElement.classList.add("has-motion");

function closeMenu() {
  navLinks?.classList.remove("open");
  menuToggle?.setAttribute("aria-expanded", "false");
}

menuToggle?.addEventListener("click", () => {
  const isOpen = navLinks?.classList.toggle("open") ?? false;
  menuToggle.setAttribute("aria-expanded", String(isOpen));
});

function goToDashboard(params = {}, hash = "") {
  const url = new URL("./dashboard.html", window.location.href);
  Object.entries(params).forEach(([key, value]) => {
    if (value) url.searchParams.set(key, String(value));
  });
  if (hash) url.hash = hash;
  window.location.href = url.toString();
}

loginButton?.addEventListener("click", () => goToDashboard());

function submitPublicSearch() {
  const query = publicSearchInput?.value.trim() || "";
  goToDashboard(query ? { q: query } : {}, "#demo-archive");
}

publicSearchButton?.addEventListener("click", submitPublicSearch);
publicSearchInput?.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    submitPublicSearch();
  }
});

function scrollToTarget(target) {
  const previousBehavior = document.documentElement.style.scrollBehavior;
  document.documentElement.style.scrollBehavior = "auto";
  target.scrollIntoView({ behavior: "auto", block: "start" });
  document.documentElement.style.scrollBehavior = previousBehavior;
}

document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  const target = document.querySelector(link.hash);
  if (!target) return;

  event.preventDefault();
  closeMenu();
  if (!motionPreference.matches && document.startViewTransition) {
    document.startViewTransition(() => {
      history.pushState(null, "", link.hash);
      scrollToTarget(target);
    });
  } else {
    history.pushState(null, "", link.hash);
    scrollToTarget(target);
  }
});

const revealObserver = new IntersectionObserver((entries, observer) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add("is-visible");
    observer.unobserve(entry.target);
  });
}, { threshold: 0.14, rootMargin: "0px 0px -35px 0px" });

document.querySelectorAll("[data-reveal]").forEach((element) => revealObserver.observe(element));

const sectionObserver = new IntersectionObserver((entries) => {
  const visibleSection = entries
    .filter((entry) => entry.isIntersecting)
    .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
  if (!visibleSection) return;

  document.querySelectorAll(".nav-links a").forEach((link) => {
    const isActive = link.hash === `#${visibleSection.target.id}`;
    link.classList.toggle("active", isActive);
    if (isActive) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
}, { threshold: [0.1, 0.25, 0.5], rootMargin: "-15% 0px -60% 0px" });

document.querySelectorAll("main > section[id]").forEach((section) => sectionObserver.observe(section));

// Populate archive summary on landing page
const years = Object.keys(summary.years || {}).sort((a, b) => Number(a) - Number(b));
const latestYear = years[years.length - 1];
const yearRangeEl = document.querySelector("#landing-year-range");
if (yearRangeEl && years.length) {
  yearRangeEl.textContent = years.length > 1 ? `${years[0]}—${latestYear}` : latestYear;
}

const teasersContainer = document.querySelector(".archive-teasers");
const previewTitle = document.querySelector("#preview-title");
const previewNote = document.querySelector("#preview-note");
const previewSearch = document.querySelector("#preview-search");
const previewYearFrom = document.querySelector("#preview-year-from");
const previewYearTo = document.querySelector("#preview-year-to");
const previewCampus = document.querySelector("#preview-campus");
const previewSort = document.querySelector("#preview-sort");
const previewFundingMin = document.querySelector("#preview-funding-min");
const previewFundingMax = document.querySelector("#preview-funding-max");
const previewSchemes = document.querySelector("#preview-schemes");
const previewResultsCount = document.querySelector("#preview-results-count");
const previewReset = document.querySelector("#preview-reset");
const querySuggestions = document.querySelector(".archive-filter-suggestions");
const allLandingPreviews = summary.landingPreview || Object.values(summary.years || {}).flatMap(({ preview = [] }) => preview);
const allPimnasPreviews = summary.pimnasPreview || Object.values(summary.years || {}).flatMap(({ pimnasPreview = [] }) => pimnasPreview);
const allPreviewItems = [...allLandingPreviews, ...allPimnasPreviews];
const previewState = { schemes: new Set() };
const searchFields = new Set(["kampus", "campus", "pimnas", "dana", "funding", "skim", "skema", "scheme", "ketua", "leader", "dosen", "dospem", "pembimbing", "tahun", "year", "judul", "title"]);
const normalizeSearchText = (value) => String(value || "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLocaleLowerCase("id")
  .replace(/[^a-z0-9]+/g, " ")
  .trim();
const hasPimnas = (item) => item.timeline?.some((entry) => entry.tahap?.toLowerCase() === "pimnas");

function parseSearchQuery(query) {
  const tokens = query.match(/[a-z]+:"[^"]*"|"[^"]+"|\S+/gi) || [];
  const terms = [];
  const filters = [];
  tokens.forEach((token) => {
    const match = token.match(/^([a-z]+):(.+)$/i);
    if (!match) {
      terms.push(token.replace(/^"|"$/g, ""));
      return;
    }

    const field = match[1].toLowerCase();
    const value = match[2].replace(/^"|"$/g, "");
    if (!value) return;
    if (!searchFields.has(field)) {
      terms.push(token);
      return;
    }
    filters.push({ field, value });
  });
  return { terms, filters };
}

function matchesCampus(campus, query) {
  const normalizedCampus = normalizeSearchText(campus);
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return true;
  const acronym = normalizedCampus.split(" ").map((word) => word[0]).join("");
  return normalizedCampus.includes(normalizedQuery) || acronym.includes(normalizedQuery.replace(/\s/g, ""));
}

function matchesScheme(scheme, query) {
  const normalizedScheme = normalizeSearchText(scheme).replace(/^pkm\s*/, "").replace(/\s/g, "");
  const normalizedQuery = normalizeSearchText(query).replace(/^pkm\s*/, "").replace(/\s/g, "");
  return normalizedScheme === normalizedQuery;
}

function parseFundingQuery(value) {
  const match = value.match(/^(>=|<=|>|<|=)?\s*([\d.,]+)\s*(jt|juta|miliar|m|rb|ribu)?$/i);
  if (!match) return null;
  const amountText = match[2].replace(",", ".");
  const amount = Number(amountText);
  if (!Number.isFinite(amount)) return null;
  const unit = (match[3] || "").toLowerCase();
  const multiplier = unit === "jt" || unit === "juta" ? 1_000_000
    : unit === "m" || unit === "miliar" ? 1_000_000_000
      : unit === "rb" || unit === "ribu" ? 1_000 : 1;
  return { operator: match[1] || "=", amount: amount * multiplier };
}

function matchesFundingQuery(funding, query) {
  if (!Number.isFinite(funding) || funding <= 0) return false;
  const parsed = parseFundingQuery(query);
  if (!parsed) return false;
  if (parsed.operator === ">") return funding > parsed.amount;
  if (parsed.operator === ">=") return funding >= parsed.amount;
  if (parsed.operator === "<") return funding < parsed.amount;
  if (parsed.operator === "<=") return funding <= parsed.amount;
  return funding === parsed.amount;
}

function matchesSearchFilters(item, parsedQuery, selectedSchemes) {
  const searchText = normalizeSearchText([
    item.title, item.campus, item.leader, item.supervisor, item.scheme, item.year,
  ].filter(Boolean).join(" "));
  if (parsedQuery.terms.some((term) => !searchText.includes(normalizeSearchText(term)))) return false;

  const itemIsPimnas = hasPimnas(item);
  const schemeSelection = [...selectedSchemes].filter((scheme) => scheme !== "PIMNAS");
  if (selectedSchemes.has("PIMNAS") && !itemIsPimnas) return false;
  if (schemeSelection.length && !schemeSelection.includes(item.scheme)) return false;

  return parsedQuery.filters.every(({ field, value }) => {
    if (field === "kampus" || field === "campus") return matchesCampus(item.campus, value);
    if (field === "pimnas") {
      const wantsPimnas = ["ya", "yes", "true", "1"].includes(value.toLowerCase());
      const wantsNoPimnas = ["tidak", "no", "false", "0"].includes(value.toLowerCase());
      return wantsPimnas ? itemIsPimnas : wantsNoPimnas ? !itemIsPimnas : false;
    }
    if (field === "dana" || field === "funding") return matchesFundingQuery(item.funding, value);
    if (field === "skim" || field === "skema" || field === "scheme") return matchesScheme(item.scheme, value);
    if (field === "ketua" || field === "leader") return normalizeSearchText(item.leader).includes(normalizeSearchText(value));
    if (field === "dosen" || field === "dospem" || field === "pembimbing") {
      return normalizeSearchText(item.supervisor).includes(normalizeSearchText(value));
    }
    if (field === "tahun" || field === "year") return String(item.year) === value;
    if (field === "judul" || field === "title") return normalizeSearchText(item.title).includes(normalizeSearchText(value));
    return false;
  });
}

function populatePreviewFilters() {
  const yearsInPreview = [...new Set(allPreviewItems.map((item) => String(item.year)))]
    .sort((a, b) => Number(b) - Number(a));
  [previewYearFrom, previewYearTo].forEach((select) => {
    if (!select) return;
    const allYearsOption = document.createElement("option");
    allYearsOption.value = "";
    allYearsOption.textContent = "Semua tahun";
    select.replaceChildren(allYearsOption, ...yearsInPreview.map((year) => {
      const option = document.createElement("option");
      option.value = year;
      option.textContent = year;
      return option;
    }));
  });

  if (previewCampus) {
    const campuses = [...new Set(allPreviewItems.map((item) => item.campus).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, "id"));
    previewCampus.replaceChildren(new Option("Semua universitas", ""), ...campuses.map((campus) => new Option(campus, campus)));
  }

  if (previewSchemes) {
    const schemes = [...new Set(allPreviewItems.map((item) => item.scheme).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, "id"));
    const choices = ["PIMNAS", ...schemes];
    previewSchemes.replaceChildren(...choices.map((scheme) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "archive-scheme-chip";
      button.textContent = scheme;
      button.dataset.scheme = scheme;
      if (scheme === "PIMNAS") button.classList.add("archive-scheme-chip-pimnas");
      button.setAttribute("aria-pressed", "false");
      return button;
    }));
  }
}

function getFilteredPreviews() {
  const query = previewSearch?.value.trim() || "";
  const parsedQuery = parseSearchQuery(query);
  const queryRequiresPimnas = parsedQuery.filters.some(({ field, value }) =>
    field === "pimnas" && ["ya", "yes", "true", "1"].includes(value.toLowerCase()));
  const pool = previewState.schemes.has("PIMNAS") || queryRequiresPimnas ? allPimnasPreviews : allLandingPreviews;
  const fromYear = Number(previewYearFrom?.value) || null;
  const toYear = Number(previewYearTo?.value) || null;
  const campus = previewCampus?.value || "";
  const minimumFunding = previewFundingMin?.value === "" ? null : Number(previewFundingMin?.value) * 1_000_000;
  const maximumFunding = previewFundingMax?.value === "" ? null : Number(previewFundingMax?.value) * 1_000_000;
  const filtered = pool.filter((item) => {
    const funding = Number.isFinite(item.funding) && item.funding > 0 ? item.funding : null;
    return matchesSearchFilters(item, parsedQuery, previewState.schemes)
      && (!fromYear || Number(item.year) >= fromYear)
      && (!toYear || Number(item.year) <= toYear)
      && (!campus || item.campus === campus)
      && (minimumFunding === null || (funding !== null && funding >= minimumFunding))
      && (maximumFunding === null || (funding !== null && funding <= maximumFunding));
  });

  const sort = previewSort?.value || "newest";
  filtered.sort((a, b) => {
    if (sort === "title-asc") return (a.title || "").localeCompare(b.title || "", "id");
    if (sort === "oldest") return Number(a.year) - Number(b.year);
    if (sort === "funding-asc" || sort === "funding-desc") {
      const aFunding = Number.isFinite(a.funding) && a.funding > 0 ? a.funding : null;
      const bFunding = Number.isFinite(b.funding) && b.funding > 0 ? b.funding : null;
      if (aFunding === null && bFunding !== null) return 1;
      if (bFunding === null && aFunding !== null) return -1;
      if (aFunding !== null && bFunding !== null && aFunding !== bFunding) {
        return sort === "funding-desc" ? bFunding - aFunding : aFunding - bFunding;
      }
    }
    return Number(b.year) - Number(a.year) || (a.title || "").localeCompare(b.title || "", "id");
  });
  return { pool, filtered };
}

function hasActivePreviewFilters() {
  return Boolean(
    previewSearch?.value.trim()
    || previewYearFrom?.value
    || previewYearTo?.value
    || previewCampus?.value
    || previewFundingMin?.value
    || previewFundingMax?.value
    || previewState.schemes.size
    || (previewSort?.value && previewSort.value !== "newest"),
  );
}

function createLockedPreview(item) {
  const lockedPreview = document.createElement("div");
  lockedPreview.className = "archive-locked-preview";

  const card = createProjectCard(item);
  card.setAttribute("aria-hidden", "true");
  card.setAttribute("inert", "");

  const overlay = document.createElement("div");
  overlay.className = "archive-locked-preview-overlay";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "stats-gate-button";
  const hiddenTitleCount = document.createElement("strong");
  hiddenTitleCount.textContent = Math.max(0, summary.metrics.titleCount - 5).toLocaleString("id-ID");
  button.append("Masuk untuk melihat ", hiddenTitleCount, " judul lainnya");
  button.addEventListener("click", () => goToDashboard({}, "#demo-archive"));
  overlay.append(button);
  lockedPreview.append(card, overlay);
  return lockedPreview;
}

function renderLandingPreviews() {
  if (!teasersContainer) return;
  const { pool, filtered } = getFilteredPreviews();
  const showLockedPreview = !hasActivePreviewFilters() && filtered.length > 5;
  const visibleItems = showLockedPreview ? filtered.slice(0, 5) : filtered;

  if (previewTitle) previewTitle.textContent = "Sorotan judul PKM";
  if (previewNote) {
    previewNote.textContent = `Maksimal 3 cuplikan umum dan 3 cuplikan PIMNAS per tahun dari ${summary.metrics.yearStart}–${summary.metrics.yearEnd}; arsip lengkap tersedia di dashboard.`;
  }
  teasersContainer.setAttribute("aria-label", "Cuplikan judul PKM");
  if (previewResultsCount) {
    if (showLockedPreview) {
      const hiddenTitleCount = document.createElement("strong");
      hiddenTitleCount.textContent = Math.max(0, summary.metrics.titleCount - 5).toLocaleString("id-ID");
      previewResultsCount.replaceChildren("5 judul ditampilkan · Masuk untuk melihat ", hiddenTitleCount, " judul lainnya.");
    } else {
      previewResultsCount.textContent = `Menampilkan ${filtered.length} dari ${pool.length} cuplikan.`;
    }
  }

  if (!filtered.length) {
    const empty = document.createElement("p");
    empty.className = "archive-preview-empty";
    empty.textContent = pool.length
      ? "Tidak ada cuplikan yang cocok. Coba ubah atau reset filter."
      : "Belum ada cuplikan judul.";
    teasersContainer.replaceChildren(empty);
    return;
  }

  const cards = visibleItems.map((item) => createProjectCard(item));
  if (showLockedPreview) cards.push(...filtered.slice(5, 8).map((item) => createLockedPreview(item)));
  teasersContainer.replaceChildren(...cards);
}

populatePreviewFilters();
[previewSearch, previewYearFrom, previewYearTo, previewCampus, previewSort, previewFundingMin, previewFundingMax]
  .forEach((control) => {
    if (!control) return;
    control.addEventListener(control instanceof HTMLInputElement ? "input" : "change", renderLandingPreviews);
  });
previewSchemes?.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest("button[data-scheme]");
  if (!button) return;
  const scheme = button.dataset.scheme;
  if (previewState.schemes.has(scheme)) previewState.schemes.delete(scheme);
  else previewState.schemes.add(scheme);
  previewSchemes.querySelectorAll("button[data-scheme]").forEach((schemeButton) => {
    const selected = previewState.schemes.has(schemeButton.dataset.scheme);
    schemeButton.classList.toggle("active", selected);
    schemeButton.setAttribute("aria-pressed", String(selected));
  });
  renderLandingPreviews();
});
querySuggestions?.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest("button[data-query-chip]");
  if (!button || !previewSearch) return;
  previewSearch.value = [previewSearch.value.trim(), button.dataset.queryChip].filter(Boolean).join(" ");
  previewSearch.dispatchEvent(new Event("input", { bubbles: true }));
  previewSearch.focus();
});
previewReset?.addEventListener("click", () => {
  if (previewSearch) previewSearch.value = "";
  if (previewYearFrom) previewYearFrom.value = "";
  if (previewYearTo) previewYearTo.value = "";
  if (previewCampus) previewCampus.value = "";
  if (previewSort) previewSort.value = "newest";
  if (previewFundingMin) previewFundingMin.value = "";
  if (previewFundingMax) previewFundingMax.value = "";
  previewState.schemes.clear();
  previewSchemes?.querySelectorAll("button").forEach((button) => {
    button.classList.remove("active");
    button.setAttribute("aria-pressed", "false");
  });
  renderLandingPreviews();
});
renderLandingPreviews();

// Timeline section
const timelineYears = document.querySelector(".timeline-years");
const timelineStatus = document.querySelector(".timeline-status");
const timelineResults = document.querySelector(".timeline-results");
const timelineLink = document.querySelector("#timeline-link");

renderArchiveMetrics(document.querySelector("#landing-metrics"), summary.metrics);
renderArchiveMetricsNote(document.querySelector("#landing-metrics-note"), summary.metrics);

function renderTimelineYear(selectedYear) {
  const yearData = summary.years?.[selectedYear];
  if (timelineStatus) {
    const yearEl = document.createElement("strong");
    yearEl.textContent = selectedYear;
    const countText = (yearData?.count || 0).toLocaleString("id-ID");
    const coverageNote = summary.coverage?.[selectedYear] ? ` · ${summary.coverage[selectedYear]}` : "";
    timelineStatus.replaceChildren("Tahun ", yearEl, ` dipilih · ${countText} judul tercatat${coverageNote}`);
  }

  if (timelineLink) {
    timelineLink.href = `./dashboard.html?year=${encodeURIComponent(selectedYear)}#demo-archive`;
  }

  if (!timelineResults) return;
  const previews = yearData?.preview || [];
  if (!previews.length) {
    const empty = document.createElement("p");
    empty.className = "timeline-empty";
    empty.textContent = `Belum ada cuplikan arsip untuk tahun ${selectedYear}.`;
    timelineResults.replaceChildren(empty);
    return;
  }

  timelineResults.replaceChildren(...previews.map((item) => createProjectCard(item, { dark: true })));
}

if (timelineYears && years.length) {
  const buttons = years.map((year) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = year;
    btn.setAttribute("aria-pressed", "false");
    return btn;
  });
  timelineYears.append(...buttons);

  const selectYear = (year) => {
    buttons.forEach((btn) => {
      const active = btn.textContent === year;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    renderTimelineYear(year);
  };

  timelineYears.addEventListener("click", (event) => {
    if (!(event.target instanceof HTMLButtonElement)) return;
    selectYear(event.target.textContent.trim());
  });

  selectYear(latestYear);
}

const hero = document.querySelector(".hero");
hero?.addEventListener("pointermove", (event) => {
  const bounds = hero.getBoundingClientRect();
  const x = ((event.clientX - bounds.left) / bounds.width) * 100;
  const y = ((event.clientY - bounds.top) / bounds.height) * 100;
  hero.style.setProperty("--glow-x", `${x}%`);
  hero.style.setProperty("--glow-y", `${y}%`);
}, { passive: true });

const scrollProgress = document.querySelector(".scroll-progress");
let progressFrame = 0;
window.addEventListener("scroll", () => {
  if (progressFrame) return;
  progressFrame = requestAnimationFrame(() => {
    const scrollableHeight = document.documentElement.scrollHeight - window.innerHeight;
    const progress = scrollableHeight > 0 ? window.scrollY / scrollableHeight : 0;
    scrollProgress?.style.setProperty("transform", `scaleX(${Math.min(1, Math.max(0, progress))})`);
    progressFrame = 0;
  });
}, { passive: true });

import summary from "virtual:archive-summary";

const menuToggle = document.querySelector(".menu-toggle");
const navLinks = document.querySelector(".nav-links");
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
const loginButton = document.querySelector(".login-btn");
const statLoginButton = document.querySelector("[data-stat-login]");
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
statLoginButton?.addEventListener("click", () => goToDashboard({}, "#demo-archive"));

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
if (teasersContainer && latestYear) {
  const previews = summary.years[latestYear]?.preview || [];
  teasersContainer.replaceChildren(...previews.slice(0, 3).map((item) => {
    const card = document.createElement("article");
    card.className = "stats-card teaser-card";

    const tags = document.createElement("div");
    tags.className = "teaser-tags";
    [latestYear, item.scheme, `${(summary.years[latestYear]?.count || 0).toLocaleString("id-ID")} judul`].forEach((text) => {
      const span = document.createElement("span");
      span.textContent = text;
      tags.append(span);
    });

    const title = document.createElement("h3");
    title.textContent = item.title;

    const campus = document.createElement("p");
    campus.textContent = item.campus;

    card.append(tags, title, campus);
    return card;
  }));
}

// Timeline section
const timelineYears = document.querySelector(".timeline-years");
const timelineStatus = document.querySelector(".timeline-status");
const timelineResults = document.querySelector(".timeline-results");
const timelineLink = document.querySelector("#timeline-link");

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

  timelineResults.replaceChildren(...previews.map((item) => {
    const card = document.createElement("article");
    card.className = "timeline-project-card";

    const meta = document.createElement("div");
    meta.className = "timeline-project-meta";
    [selectedYear, item.scheme, item.campus].forEach((val) => {
      const badge = document.createElement("span");
      badge.textContent = val;
      meta.append(badge);
    });

    const title = document.createElement("h3");
    title.textContent = item.title;

    const note = document.createElement("p");
    note.textContent = `Cuplikan arsip tahun ${selectedYear} · Masuk untuk penelusuran lengkap`;

    card.append(meta, title, note);
    return card;
  }));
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

import { demoProjects } from "./projects.js";

const menuToggle = document.querySelector(".menu-toggle");
const navLinks = document.querySelector(".nav-links");
const main = document.querySelector("main");
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
const loginButton = document.querySelector(".login-btn");
const dashboard = document.querySelector(".demo-dashboard");
const projectList = document.querySelector("#demo-projects");
const emptyResults = document.querySelector("#demo-empty");
const resultCount = document.querySelector("#demo-result-count");
const demoSessionKey = "pkmArchiveDemoSession";

document.documentElement.classList.add("has-motion");

menuToggle?.addEventListener("click", () => {
  const isOpen = navLinks?.classList.toggle("open") ?? false;
  menuToggle.setAttribute("aria-expanded", String(isOpen));
});

const landingNavigation = [
  ["Beranda", "#home"],
  ["Arsip", "#archive"],
  ["Idea Playground", "#idea-playground"],
  ["Linimasa", "#timeline"],
  ["Tentang PKM", "#features"],
  ["FAQ", "#faq"],
];
const demoNavigation = [
  ["Dashboard", "#dashboard"],
  ["Arsip Dummy", "#demo-archive"],
];

function updateNavigation(isDemo) {
  const items = isDemo ? demoNavigation : landingNavigation;
  navLinks.replaceChildren(...items.map(([label, href], index) => {
    const link = document.createElement("a");
    link.href = href;
    link.textContent = label;
    if (index === 0) link.classList.add("active");
    return link;
  }));
}

function closeMenu() {
  navLinks?.classList.remove("open");
  menuToggle?.setAttribute("aria-expanded", "false");
}

function scrollToTarget(target) {
  const previousBehavior = document.documentElement.style.scrollBehavior;
  document.documentElement.style.scrollBehavior = "auto";
  target.scrollIntoView({ behavior: "auto", block: "start" });
  document.documentElement.style.scrollBehavior = previousBehavior;
}

function transitionView(update) {
  if (motionPreference.matches) {
    update();
    return;
  }

  if (document.startViewTransition) {
    document.startViewTransition(update);
    return;
  }

  main?.classList.add("is-changing");
  window.setTimeout(() => {
    update();
    requestAnimationFrame(() => main?.classList.remove("is-changing"));
  }, 180);
}

function navigateTo(target, hash, addHistory = true) {
  transitionView(() => {
    if (addHistory && hash) history.pushState(null, "", hash);
    scrollToTarget(target);
  });
}

function setDemoMode(isDemo, addHistory = true, destination = "#dashboard") {
  transitionView(() => {
    main.dataset.page = isDemo ? "dashboard" : "landing";
    dashboard.hidden = !isDemo;
    loginButton.textContent = isDemo ? "Keluar Demo" : "Masuk Demo";
    loginButton.setAttribute("aria-label", isDemo ? "Keluar dari mode demo" : "Masuk ke mode demo");
    updateNavigation(isDemo);

    if (isDemo) sessionStorage.setItem(demoSessionKey, "true");
    else sessionStorage.removeItem(demoSessionKey);

    const hash = isDemo ? destination : "#home";
    if (addHistory) history.pushState({ demo: isDemo }, "", hash);
    scrollToTarget(document.querySelector(hash));
    closeMenu();
  });
}

loginButton?.addEventListener("click", () => {
  setDemoMode(main.dataset.page !== "dashboard");
});

document.querySelector("[data-stat-login]")?.addEventListener("click", () => {
  setDemoMode(true);
});

if (sessionStorage.getItem(demoSessionKey) === "true") {
  main.dataset.page = "dashboard";
  dashboard.hidden = false;
  loginButton.textContent = "Keluar Demo";
  loginButton.setAttribute("aria-label", "Keluar dari mode demo");
  updateNavigation(true);
  scrollToTarget(dashboard);
}

document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  if (link.classList.contains("brand") && main.dataset.page === "dashboard") {
    event.preventDefault();
    setDemoMode(false);
    return;
  }

  const target = document.querySelector(link.hash);
  if (!target) return;

  event.preventDefault();
  closeMenu();
  navigateTo(target, link.hash);
});

window.addEventListener("popstate", () => {
  const isDashboardHash = window.location.hash === "#dashboard" || window.location.hash === "#demo-archive";
  const isDemo = isDashboardHash
    && (sessionStorage.getItem(demoSessionKey) === "true" || history.state?.demo === true);

  if (main.dataset.page === "dashboard" && !isDemo) {
    sessionStorage.removeItem(demoSessionKey);
    main.dataset.page = "landing";
    dashboard.hidden = true;
    loginButton.textContent = "Masuk Demo";
    loginButton.setAttribute("aria-label", "Masuk ke mode demo");
    updateNavigation(false);
  } else if (main.dataset.page !== "dashboard" && isDemo) {
    sessionStorage.setItem(demoSessionKey, "true");
    main.dataset.page = "dashboard";
    dashboard.hidden = false;
    loginButton.textContent = "Keluar Demo";
    loginButton.setAttribute("aria-label", "Keluar dari mode demo");
    updateNavigation(true);
  }

  const target = document.querySelector(window.location.hash || "#home");
  if (target) scrollToTarget(target);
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
sectionObserver.observe(document.querySelector("#demo-archive"));

const demoSearch = document.querySelector("#demo-search");
const demoYear = document.querySelector("#demo-year");
const demoScheme = document.querySelector("#demo-scheme");
const demoStatus = document.querySelector("#demo-status");
const clearFilters = document.querySelector("#clear-demo-filters");

function addOptions(select, values) {
  values.forEach((value) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    select.append(option);
  });
}

function createProjectCard(project) {
  const card = document.createElement("article");
  card.className = "project-card";

  const top = document.createElement("div");
  top.className = "project-card-top";

  const dummyLabel = document.createElement("span");
  dummyLabel.className = "dummy-tag";
  dummyLabel.textContent = "DUMMY";

  const year = document.createElement("span");
  year.className = "project-year";
  year.textContent = String(project.year);
  top.append(dummyLabel, year);

  const title = document.createElement("h3");
  title.textContent = project.title;

  const status = document.createElement("p");
  status.className = "project-status";
  status.textContent = project.status;

  const scheme = document.createElement("p");
  scheme.className = "project-scheme";
  scheme.textContent = `Skema: ${project.scheme}`;

  const details = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = "Tentang contoh data";
  const description = document.createElement("p");
  description.textContent = project.description;
  details.append(summary, description);
  card.append(top, title, status, scheme, details);
  return card;
}

function renderDemoProjects() {
  const query = demoSearch.value.trim().toLocaleLowerCase("id");
  const selectedYear = demoYear.value;
  const selectedScheme = demoScheme.value;
  const selectedStatus = demoStatus.value;
  const filteredProjects = demoProjects.filter((project) => {
    const matchesText = `${project.title} ${project.description}`.toLocaleLowerCase("id").includes(query);
    return matchesText
      && (!selectedYear || String(project.year) === selectedYear)
      && (!selectedScheme || project.scheme === selectedScheme)
      && (!selectedStatus || project.status === selectedStatus);
  });

  projectList.replaceChildren(...filteredProjects.map(createProjectCard));
  emptyResults.hidden = filteredProjects.length > 0;
  resultCount.textContent = `${filteredProjects.length} dari ${demoProjects.length} data dummy ditampilkan`;
}

addOptions(demoYear, [...new Set(demoProjects.map((project) => project.year))].sort((a, b) => b - a).map(String));
addOptions(demoScheme, [...new Set(demoProjects.map((project) => project.scheme))].sort());
addOptions(demoStatus, [...new Set(demoProjects.map((project) => project.status))].sort());
document.querySelector("#demo-total").textContent = String(demoProjects.length);
document.querySelector("#demo-year-range").textContent = `${Math.min(...demoProjects.map((project) => project.year))}–${Math.max(...demoProjects.map((project) => project.year))}`;
document.querySelector("#demo-scheme-count").textContent = String(new Set(demoProjects.map((project) => project.scheme)).size);
renderDemoProjects();

[demoSearch, demoYear, demoScheme, demoStatus].forEach((control) => {
  control.addEventListener(control === demoSearch ? "input" : "change", renderDemoProjects);
});

clearFilters.addEventListener("click", () => {
  demoSearch.value = "";
  demoYear.value = "";
  demoScheme.value = "";
  demoStatus.value = "";
  renderDemoProjects();
});

document.querySelector("#public-search-button").addEventListener("click", () => {
  demoSearch.value = document.querySelector("#public-search").value.trim();
  renderDemoProjects();
  setDemoMode(true, true, "#demo-archive");
});

document.querySelector("#public-search").addEventListener("keydown", (event) => {
  if (event.key === "Enter") document.querySelector("#public-search-button").click();
});

const timeline = document.querySelector(".timeline-years");
const timelineStatus = document.querySelector(".timeline-status");
const timelineResults = document.createElement("div");
timelineResults.className = "timeline-results";
timelineResults.id = "timeline-results";
timelineResults.setAttribute("aria-live", "polite");
timeline?.after(timelineResults);
const timelineLocked = document.createElement("div");
timelineLocked.className = "timeline-locked";
timelineLocked.innerHTML = '<div class="timeline-locked-preview" aria-hidden="true"><span></span><span></span><span></span></div><div class="timeline-locked-copy"><strong>Masih ada judul dan identitas lain di arsip</strong><span>Masuk demo untuk membuka daftar contoh selengkapnya.</span></div><button class="timeline-login" type="button" data-timeline-login>Masuk untuk melihat <span aria-hidden="true">→</span></button>';
timelineResults.after(timelineLocked);
if (timelineStatus) timelineStatus.textContent = "Cuplikan berisi data dummy untuk demo, bukan rekam historis resmi PKM IPB.";

function renderTimelineYear(selectedYear) {
  if (!timelineResults) return;
  const entries = demoProjects
    .filter((project) => String(project.year) === selectedYear)
    .sort((a, b) => b.year - a.year || a.title.localeCompare(b.title))
    .slice(0, 3);
  timelineResults.replaceChildren();
  if (!entries.length) {
    const empty = document.createElement("p");
    empty.className = "timeline-empty";
    empty.textContent = `Belum ada cuplikan data dummy untuk tahun ${selectedYear}.`;
    timelineResults.append(empty);
    return;
  }

  entries.forEach((project) => {
    const card = document.createElement("article");
    card.className = "timeline-project-card";
    const meta = document.createElement("div");
    meta.className = "timeline-project-meta";
    [String(project.year), project.scheme, project.status].forEach((value) => {
      const badge = document.createElement("span");
      badge.textContent = value;
      meta.append(badge);
    });
    const title = document.createElement("h3");
    title.textContent = project.title;
    const note = document.createElement("p");
    note.textContent = "Contoh judul proposal · Data dummy";
    card.append(meta, title, note);
    timelineResults.append(card);
  });
}

const firstTimelineYear = String(Math.max(...demoProjects.map((project) => project.year)));
const initialTimelineButton = [...(timeline?.querySelectorAll("button") ?? [])]
  .find((button) => button.textContent.trim() === firstTimelineYear);
if (initialTimelineButton) {
  timeline?.querySelectorAll("button").forEach((button) => {
    const selected = button === initialTimelineButton;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
}
renderTimelineYear(firstTimelineYear);

document.querySelector("[data-timeline-login]")?.addEventListener("click", () => {
  setDemoMode(true, true, "#demo-archive");
});

timeline?.addEventListener("click", (event) => {
  if (!(event.target instanceof HTMLButtonElement)) return;

  const selectedYear = event.target.textContent.trim();
  timeline.querySelectorAll("button").forEach((button) => {
    const isSelected = button === event.target;
    button.classList.toggle("active", isSelected);
    button.setAttribute("aria-pressed", String(isSelected));
  });

  const year = document.createElement("strong");
  year.textContent = selectedYear;
  const count = demoProjects.filter((project) => String(project.year) === selectedYear).length;
  timelineStatus?.replaceChildren("Tahun ", year, ` dipilih · ${count} contoh dummy; bukan data historis resmi PKM IPB.`);
  renderTimelineYear(selectedYear);
});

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

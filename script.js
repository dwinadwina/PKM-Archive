const menuToggle = document.querySelector(".menu-toggle");
const navLinks = document.querySelector(".nav-links");
const main = document.querySelector("main");
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");

document.documentElement.classList.add("has-motion");

menuToggle?.addEventListener("click", () => {
  const isOpen = navLinks.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(isOpen));
});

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

function navigateTo(target, hash, addHistory = true) {
  const updateLocation = () => {
    if (addHistory && hash) history.pushState(null, "", hash);
    scrollToTarget(target);
  };

  if (motionPreference.matches) {
    updateLocation();
    return;
  }

  if (document.startViewTransition) {
    document.startViewTransition(updateLocation);
    return;
  }

  main?.classList.add("is-changing");
  window.setTimeout(() => {
    updateLocation();
    requestAnimationFrame(() => main?.classList.remove("is-changing"));
  }, 180);
}

document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  const target = document.querySelector(link.hash);
  if (!target) return;

  event.preventDefault();
  closeMenu();
  navigateTo(target, link.hash);
});

window.addEventListener("popstate", () => {
  const target = document.querySelector(window.location.hash || "#home");
  if (target) navigateTo(target, null, false);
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

const timeline = document.querySelector(".timeline-years");
const timelineStatus = document.querySelector(".timeline-status");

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
  timelineStatus?.replaceChildren("Tahun ", year, " dipilih · Data arsip akan ditampilkan setelah tersedia.");
});

const heroVisual = document.querySelector(".hero-visual");
heroVisual?.addEventListener("pointermove", (event) => {
  const bounds = heroVisual.getBoundingClientRect();
  const x = ((event.clientX - bounds.left) / bounds.width) * 100;
  const y = ((event.clientY - bounds.top) / bounds.height) * 100;
  heroVisual.style.setProperty("--glow-x", `${x}%`);
  heroVisual.style.setProperty("--glow-y", `${y}%`);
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

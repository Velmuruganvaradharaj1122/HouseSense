import { hydrateIcons } from "./icons.js";

export function initFooter() {
  const footer = document.getElementById("site-footer");
  if (!footer) return;
  hydrateIcons(footer);

  const link = document.getElementById("copyright-link");
  const card = document.getElementById("profile-preview-card");
  if (!link || !card) return;

  let hideTimer = null;

  const positionCard = () => {
    const rect = link.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    const cardWidth = cardRect.width || Math.min(336, window.innerWidth - 24);
    const margin = 12;
    const footerHeight = footer.getBoundingClientRect().height || 52;
    const clampedLeft = Math.max(
      margin,
      Math.min(rect.left, window.innerWidth - cardWidth - margin)
    );
    card.style.left = `${clampedLeft}px`;
    card.style.bottom = `${footerHeight + 10}px`;
  };

  const openCard = () => {
    window.clearTimeout(hideTimer);
    positionCard();
    card.classList.add("is-open");
    card.setAttribute("aria-hidden", "false");
  };

  const scheduleClose = () => {
    window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(() => {
      card.classList.remove("is-open");
      card.setAttribute("aria-hidden", "true");
    }, 140);
  };

  const closeImmediately = () => {
    window.clearTimeout(hideTimer);
    card.classList.remove("is-open");
    card.setAttribute("aria-hidden", "true");
  };

  link.addEventListener("pointerenter", openCard);
  link.addEventListener("pointerleave", scheduleClose);
  link.addEventListener("focus", openCard);
  link.addEventListener("blur", scheduleClose);

  card.addEventListener("pointerenter", () => window.clearTimeout(hideTimer));
  card.addEventListener("pointerleave", scheduleClose);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && card.classList.contains("is-open")) {
      closeImmediately();
    }
  });

  window.addEventListener("resize", () => {
    if (card.classList.contains("is-open")) {
      positionCard();
    }
  });
}

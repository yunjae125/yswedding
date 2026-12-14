const grid = document.getElementById("photo-grid");
const modal = document.getElementById("lightbox");
const large = document.getElementById("large-photo");
// One note per scrapbook card, matching photos[0..2].
const albumNotes = [
  "빨간 의자 위 작은 미소",
  "흔들다리 위 개구쟁이",
  "초록빛으로 기억될 날",
];
let current = 0;
let opener = null;
// The lightbox shows one photo set at a time: the scrapbook or the grid.
let viewerPhotos = photos;
function photoBackground(photo, thumbnail = false) {
  return `url("photos/${photo.file}${thumbnail ? "-thumb" : ""}.webp")`;
}

function setPhoto(element, photo, thumbnail = false) {
  element.style.backgroundImage = photoBackground(photo, thumbnail);
  if (!thumbnail) element.setAttribute("aria-label", photo.alt);
}

function enhancePhoto(button, photo) {
  const surface = button.firstElementChild;
  if (surface.dataset.detailed) return;
  surface.dataset.detailed = "true";
  const thumbnail = photoBackground(photo, true);
  const full = photoBackground(photo);
  const responsive = `image-set(${thumbnail} 1x, ${full} 2x)`;
  // Keep the thumbnail underneath while the detailed photo loads.
  surface.style.backgroundImage = CSS.supports("background-image", responsive)
    ? `${responsive}, ${thumbnail}`
    : window.devicePixelRatio > 1
      ? `${full}, ${thumbnail}`
      : thumbnail;
}

function whenNearViewport(element, loadDetails) {
  if (!("IntersectionObserver" in window)) {
    loadDetails();
    return;
  }
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      loadDetails();
    },
    { rootMargin: "240px 0px" },
  );
  observer.observe(element);
}

function createPhotoButton(photo, index, className) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.setAttribute("aria-label", `${photo.alt} 크게 보기`);

  const surface = document.createElement("span");
  surface.className = "photo-surface";
  surface.setAttribute("aria-hidden", "true");
  setPhoto(surface, photo, true);
  button.append(surface);
  button.addEventListener("click", () => openViewer(photos, index, button));
  return button;
}

function openViewer(set, index, button, sampleStyle = false) {
  opener = button;
  viewerPhotos = set;
  modal.classList.toggle("sample-viewer", sampleStyle);
  show(index);
  modal.showModal();
  // Start focus on the viewer itself so the close button doesn't open with a
  // focus ring; arrow keys still work and Tab reaches the buttons.
  modal.focus({ preventScroll: true });
  document.body.classList.add("modal-open");
}

albumNotes.forEach((caption, index) => {
  const card = createPhotoButton(photos[index], index, "photo-card");
  const note = document.createElement("span");
  note.className = "photo-note";
  note.setAttribute("aria-hidden", "true");
  note.textContent = caption;
  card.append(note);
  grid.append(card);
});

whenNearViewport(grid, () => {
  Array.from(grid.children).forEach((card, index) =>
    enhancePhoto(card, photos[index]),
  );
});

// Square thumbnail grid; thumbnails load only when the grid nears the screen.
const photoGalleryGrid = document.getElementById("photo-gallery-grid");
const gridSurfaces = galleryPhotos.map((photo, index) => {
  const item = document.createElement("div");
  item.setAttribute("role", "listitem");
  const button = document.createElement("button");
  button.type = "button";
  button.className = "grid-photo";
  button.setAttribute("aria-label", `${photo.alt} 크게 보기`);
  const surface = document.createElement("span");
  surface.className = "photo-surface";
  surface.setAttribute("aria-hidden", "true");
  button.append(surface);
  button.addEventListener("click", () =>
    openViewer(galleryPhotos, index, button, true),
  );
  item.append(button);
  photoGalleryGrid.append(item);
  return surface;
});
whenNearViewport(photoGalleryGrid, () => {
  gridSurfaces.forEach((surface, index) =>
    setPhoto(surface, galleryPhotos[index], true),
  );
});

const swipeSurface = large.parentElement;
let slideVersion = 0,
  slideAnimations = [],
  swipeStart = null,
  sidePhotos = [];
function clearSlide() {
  slideVersion++;
  slideAnimations.forEach((animation) => animation.cancel());
  slideAnimations = [];
  sidePhotos.forEach((element) => element.remove());
  sidePhotos = [];
  swipeStart = null;
  large.style.transform = "";
}
function updateCounter() {
  const total = viewerPhotos.length;
  document.getElementById("counter").textContent = `${current + 1} / ${total}`;
  document.getElementById("viewer-count").textContent =
    `${current + 1}/${total}`;
}
function prepareSlides() {
  clearSlide();
  const width = swipeSurface.clientWidth;
  const rect = large.getBoundingClientRect(),
    parent = swipeSurface.getBoundingClientRect();
  for (const direction of [-1, 1]) {
    const layer = large.cloneNode(false);
    layer.removeAttribute("id");
    layer.setAttribute("aria-hidden", "true");
    setPhoto(
      layer,
      viewerPhotos[
        (current + direction + viewerPhotos.length) % viewerPhotos.length
      ],
    );
    Object.assign(layer.style, {
      position: "absolute",
      left: `${rect.left - parent.left}px`,
      top: `${rect.top - parent.top}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
      transform: `translateX(${direction * width}px)`,
      pointerEvents: "none",
    });
    swipeSurface.append(layer);
    sidePhotos.push(layer);
  }
  return width;
}
function positionSlides(dx, width) {
  large.style.transform = `translateX(${dx}px)`;
  sidePhotos.forEach(
    (element, i) =>
      (element.style.transform = `translateX(${dx + (i === 0 ? -width : width)}px)`),
  );
}
function settleSlides(dx, width, direction) {
  swipeStart = null;
  const version = slideVersion;
  const destination = -direction * width;
  const elements = [sidePhotos[0], large, sidePhotos[1]];
  const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? 0
    : 360;
  slideAnimations = elements.map((element, i) =>
    element.animate(
      [
        { transform: `translateX(${dx + (i - 1) * width}px)` },
        { transform: `translateX(${destination + (i - 1) * width}px)` },
      ],
      {
        duration,
        easing: "cubic-bezier(0.22, 0.61, 0.36, 1)",
        fill: "forwards",
      },
    ),
  );
  Promise.all(slideAnimations.map((animation) => animation.finished))
    .then(() => {
      if (version !== slideVersion) return;
      current =
        (current + direction + viewerPhotos.length) % viewerPhotos.length;
      setPhoto(large, viewerPhotos[current]);
      updateCounter();
      clearSlide();
    })
    .catch(() => {});
}
function show(i) {
  const target = (i + viewerPhotos.length) % viewerPhotos.length;
  if (modal.open && target !== current) {
    const width = prepareSlides();
    settleSlides(0, width, i < current ? -1 : 1);
  } else {
    clearSlide();
    current = target;
    setPhoto(large, viewerPhotos[current]);
    updateCounter();
  }
}

document.getElementById("close").onclick = () => modal.close();
document.getElementById("viewer-done").onclick = () => modal.close();
// The grid viewer is inset like a card: a tap on the dimmed edge closes it.
modal.addEventListener("click", (event) => {
  if (event.target !== modal || !modal.classList.contains("sample-viewer"))
    return;
  const box = modal.getBoundingClientRect();
  if (
    event.clientX < box.left ||
    event.clientX > box.right ||
    event.clientY < box.top ||
    event.clientY > box.bottom
  )
    modal.close();
});
document.getElementById("prev").onclick = () => show(current - 1);
document.getElementById("next").onclick = () => show(current + 1);
modal.addEventListener("close", () => {
  slideVersion++;
  clearSlide();
  document.body.classList.remove("modal-open");
  opener?.focus();
});
// The photo surface captures taps and swipes; close using the explicit close button.
modal.addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight") {
    e.preventDefault();
    show(current + 1);
  }
  if (e.key === "ArrowLeft") {
    e.preventDefault();
    show(current - 1);
  }
});
swipeSurface.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || (event.pointerType === "mouse" && event.button !== 0))
    return;
  const width = prepareSlides();
  swipeStart = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    width,
    dx: 0,
    axis: null,
  };
  swipeSurface.setPointerCapture(event.pointerId);
});
swipeSurface.addEventListener("pointermove", (event) => {
  const drag = swipeStart;
  if (!drag || drag.id !== event.pointerId) return;
  const dx = event.clientX - drag.x,
    dy = event.clientY - drag.y;
  if (!drag.axis && Math.max(Math.abs(dx), Math.abs(dy)) > 6)
    drag.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
  if (drag.axis !== "x") return;
  drag.dx = Math.max(-drag.width, Math.min(drag.width, dx));
  positionSlides(drag.dx, drag.width);
});
function finishDrag(event, cancelled = false) {
  const drag = swipeStart;
  if (!drag || drag.id !== event.pointerId) return;
  const direction =
    !cancelled && drag.axis === "x" && Math.abs(drag.dx) >= drag.width / 2
      ? drag.dx < 0
        ? 1
        : -1
      : 0;
  settleSlides(drag.dx, drag.width, direction);
}
swipeSurface.addEventListener("pointerup", (event) => finishDrag(event));
swipeSurface.addEventListener("pointercancel", (event) =>
  finishDrag(event, true),
);
swipeSurface.addEventListener("lostpointercapture", (event) =>
  finishDrag(event, true),
);
window.addEventListener("resize", () => {
  if (modal.open) clearSlide();
});

// Progressive enhancement: content remains visible when motion is unsupported.
(() => {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (
    motion.matches ||
    !("IntersectionObserver" in window) ||
    !Element.prototype.animate
  )
    return;
  const pending = new Map();
  // Each block rises in once and then stays put; scrolling back never replays it.
  const settle = (element) => {
    pending.delete(element);
    observer.unobserve(element);
  };
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach(({ target, isIntersecting }) => {
        const animation = pending.get(target);
        if (!animation || !isIntersecting) return;
        animation.play();
        settle(target);
      });
      // Blocks already above the screen (a fast flick or a jump to a link)
      // simply appear, so nothing rises in while scrolling back up.
      pending.forEach((animation, element) => {
        if (element.getBoundingClientRect().bottom <= 0) {
          animation.cancel();
          settle(element);
        }
      });
    },
    { threshold: 0, rootMargin: "0px 0px -100px 0px" },
  );
  const selector =
    ".invitation > *, .photo-card, .photo-note, .photo-gallery > *, .details > .eyebrow, .details > h2, .details-grid > div, .calendar-block, .location-block > *, .guestbook > h2, .share-section > *";
  document.querySelectorAll(selector).forEach((element) => {
    const frames = element.matches(".photo-gallery-grid")
      ? [{ opacity: 0 }, { opacity: 1 }]
      : [
          { opacity: 0, transform: "translateY(30px)" },
          { opacity: 1, transform: "translateY(0)" },
        ];
    const animation = element.animate(frames, {
      duration: 1450,
      delay: element.classList.contains("photo-note") ? 250 : 80,
      easing: "cubic-bezier(0.45, 0, 0.35, 1)",
      fill: "both",
    });
    animation.pause();
    // Once finished, drop the effect; the block already sits at its final place.
    animation.addEventListener("finish", () => animation.cancel(), { once: true });
    pending.set(element, animation);
    observer.observe(element);
  });
  // Keyboard users should never focus an invisible control.
  document.addEventListener("focusin", (event) => {
    pending.forEach((animation, element) => {
      if (element.contains(event.target)) {
        animation.cancel();
        pending.delete(element);
        observer.unobserve(element);
      }
    });
  });
  const revealAll = () => {
    observer.disconnect();
    pending.forEach((animation) => animation.cancel());
    pending.clear();
  };
  motion.addEventListener("change", (event) => {
    if (event.matches) revealAll();
  });
  window.addEventListener("beforeprint", revealAll);
})();

// Background surfaces keep the native image menu from receiving gallery gestures.
const photoSelector =
  ".hero-photo, .photo-card, .grid-photo, .viewer-image";
for (const eventName of ["contextmenu", "dragstart"]) {
  document.addEventListener(eventName, (event) => {
    if (event.target instanceof Element && event.target.closest(photoSelector))
      event.preventDefault();
  });
}

const themes = [
  "Points", "Lines", "Polygons", "Clusters", "Senses: Sight", "Vintage",
  "10 minute map", "Utopia", "Urban-rural", "Prompting only", "Senses: Sound",
  "Power", "Interactions", "Borgesian map", "Inside out", "Collaborative map",
  "Light & dark", "NULL", "Senses: Smell", "Hexagons", "OpenStreetMap",
  "Projections", "Senses: Taste", "Network", "Is this a map?", "Water",
  "New tool", "Senses: Feeling", "Raster", "Pen & paper"
];

const calendar = document.querySelector("#calendar");
const heading = document.querySelector("#entry-title");
const dateLabel = document.querySelector("#entry-date");
const content = document.querySelector("#entry-content");
const previous = document.querySelector("#previous-day");
const next = document.querySelector("#next-day");
const viewer = document.querySelector("#viewer");
const viewerImage = document.querySelector("#viewer-image");
const panArea = document.querySelector("#pan-area");
const dayLinks = [];
const dayHash = day => "#day-" + String(day).padStart(2, "0");
const hasMap = entry => Boolean(entry?.embed || entry?.images?.length);
const defaultDay = themes.findIndex((_, index) => hasMap(entries[index + 1])) + 1 || 1;
let visibleDay;
let zoom = 1;
let drag;
let expandedMap;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined && text !== "") node.textContent = text;
  if (className) node.className = className;
  return node;
}

themes.forEach((theme, index) => {
  const day = index + 1;
  const ready = hasMap(entries[day]);
  const item = element("li");
  const link = element("a", day, ready ? "has-map" : "");
  link.href = dayHash(day);
  link.title = `Day ${day} · ${theme}${ready ? "" : " · Coming soon"}`;
  link.setAttribute("aria-label", `Day ${day}, ${theme}, ${ready ? "map ready" : "coming soon"}`);
  item.append(link);
  calendar.append(item);
  dayLinks.push(link);
});

function addImage(mapImage) {
  const figure = element("figure");
  const button = element("button", "", "map-image");
  button.type = "button";
  const alt = mapImage.alt || heading.textContent;
  button.setAttribute("aria-label", `Open zoomable image: ${alt}`);
  const image = element("img");
  image.alt = alt;
  image.addEventListener("error", () => {
    button.replaceWith(element("p", "This map image could not be loaded.", "media-error"));
    caption.hidden = true;
  }, { once: true });
  image.src = mapImage.src;
  button.append(image);
  button.addEventListener("click", () => {
    zoom = 1;
    viewerImage.style.removeProperty("width");
    viewerImage.alt = alt;
    viewerImage.src = mapImage.src;
    viewer.showModal();
    document.body.classList.add("image-expanded");
    requestAnimationFrame(() => resizeImage(1));
  });
  const caption = element("figcaption", mapImage.caption || "Select the map to zoom in or out.");
  figure.append(button, caption);
  content.append(figure);
}

function closeExpandedMap() {
  if (!expandedMap) return;
  expandedMap.classList.remove("is-fullscreen");
  expandedMap.querySelector("button").textContent = "Fullscreen";
  expandedMap = undefined;
  document.body.classList.remove("map-expanded");
}

async function toggleMapFullscreen(wrapper, button) {
  if (document.fullscreenElement === wrapper) {
    await document.exitFullscreen();
    return;
  }
  if (expandedMap === wrapper) {
    closeExpandedMap();
    button.focus();
    return;
  }
  // Keep the same iframe, so expanding the map preserves its position and zoom.
  if (wrapper.requestFullscreen) {
    try {
      await wrapper.requestFullscreen();
      return;
    } catch { /* Use an in-page fullscreen view when the browser disallows it. */ }
  }
  closeExpandedMap();
  expandedMap = wrapper;
  wrapper.classList.add("is-fullscreen");
  document.body.classList.add("map-expanded");
  button.textContent = "Exit fullscreen";
}

function addEmbed(source, title) {
  let url;
  try { url = new URL(source, location.href); } catch { return; }
  if (!["https:", "http:", "file:"].includes(url.protocol)) return;
  const figure = element("figure");
  const wrapper = element("div", "", "webmap");
  const toolbar = element("div", "", "webmap-toolbar");
  const button = element("button", "Fullscreen", "fullscreen-button");
  button.type = "button";
  button.setAttribute("aria-label", `Toggle fullscreen: ${title}`);
  button.addEventListener("click", () => toggleMapFullscreen(wrapper, button));
  toolbar.append(element("span", "Interactive map"), button);
  const frame = element("iframe");
  frame.title = title;
  frame.src = url.href;
  frame.allow = "fullscreen";
  frame.allowFullscreen = true;
  wrapper.append(toolbar, frame);
  figure.append(wrapper);
  content.append(figure);
}

function renderDay() {
  const match = location.hash.match(/^#day-(\d{1,2})$/);
  const requested = Number(match?.[1]);
  const day = requested >= 1 && requested <= themes.length ? requested : defaultDay;
  if (day === visibleDay) return;
  dayLinks[visibleDay - 1]?.removeAttribute("aria-current");
  visibleDay = day;
  dayLinks[day - 1].setAttribute("aria-current", "date");
  closeExpandedMap();
  const theme = themes[day - 1];
  const entry = entries[day];
  dateLabel.textContent = `Day ${day} · ${day} November${entry?.title ? " · " + theme : ""}`;
  heading.textContent = entry?.title || theme;
  content.replaceChildren();
  // Show the map immediately below the title, followed by optional notes.
  for (const image of entry?.images || []) addImage(image);
  if (entry?.embed) addEmbed(entry.embed, entry.title || theme);
  if (!hasMap(entry)) content.append(element("p", "Map coming soon.", "empty"));
  if (entry?.description) content.append(element("p", entry.description));
  if (entry?.credits) content.append(element("p", entry.credits, "credits"));
  previous.hidden = day === 1;
  previous.href = dayHash(day - 1);
  next.hidden = day === themes.length;
  next.href = dayHash(day + 1);
}

function resizeImage(newZoom) {
  const oldZoom = zoom;
  zoom = Math.min(8, Math.max(1, newZoom));
  document.querySelector("#zoom-level").textContent = `${Math.round(zoom * 100)}%`;
  document.querySelector("#zoom-out").disabled = zoom === 1;
  document.querySelector("#zoom-in").disabled = zoom === 8;
  if (!viewerImage.naturalWidth || !viewer.open) return;
  const { clientWidth, clientHeight } = panArea;
  const centerX = (panArea.scrollLeft + clientWidth / 2) / (viewerImage.clientWidth || 1);
  const centerY = (panArea.scrollTop + clientHeight / 2) / (viewerImage.clientHeight || 1);
  const fit = Math.min(clientWidth / viewerImage.naturalWidth, clientHeight / viewerImage.naturalHeight, 1);
  viewerImage.style.width = `${viewerImage.naturalWidth * fit * zoom}px`;
  const centered = zoom === 1 || oldZoom === 1;
  panArea.scrollLeft = zoom === 1 ? 0 : (centered ? viewerImage.clientWidth / 2 : centerX * viewerImage.clientWidth) - clientWidth / 2;
  panArea.scrollTop = zoom === 1 ? 0 : (centered ? viewerImage.clientHeight / 2 : centerY * viewerImage.clientHeight) - clientHeight / 2;
}

viewerImage.addEventListener("load", () => resizeImage(zoom));
viewer.addEventListener("close", () => {
  document.body.classList.remove("image-expanded");
  drag = undefined;
  panArea.classList.remove("is-dragging");
});
window.addEventListener("resize", () => { if (viewer.open) resizeImage(zoom); });
document.querySelector("#zoom-out").addEventListener("click", () => resizeImage(zoom / 1.5));
document.querySelector("#zoom-reset").addEventListener("click", () => resizeImage(1));
document.querySelector("#zoom-in").addEventListener("click", () => resizeImage(zoom * 1.5));
panArea.addEventListener("pointerdown", event => {
  if (event.pointerType !== "mouse" || event.button !== 0 || event.target !== viewerImage) return;
  event.preventDefault();
  drag = { x: event.clientX, y: event.clientY, left: panArea.scrollLeft, top: panArea.scrollTop };
  panArea.classList.add("is-dragging");
  panArea.setPointerCapture(event.pointerId);
});
panArea.addEventListener("pointermove", event => {
  if (!drag) return;
  panArea.scrollLeft = drag.left + drag.x - event.clientX;
  panArea.scrollTop = drag.top + drag.y - event.clientY;
});
panArea.addEventListener("pointerup", event => {
  if (panArea.hasPointerCapture(event.pointerId)) panArea.releasePointerCapture(event.pointerId);
});
panArea.addEventListener("lostpointercapture", () => {
  drag = undefined;
  panArea.classList.remove("is-dragging");
});
document.addEventListener("fullscreenchange", () => {
  document.querySelectorAll(".webmap").forEach(wrapper => {
    wrapper.querySelector("button").textContent = document.fullscreenElement === wrapper ? "Exit fullscreen" : "Fullscreen";
  });
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && expandedMap) closeExpandedMap();
});

function followDay(event) {
  if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const hash = event.currentTarget.hash;
  if (location.hash !== hash) history.pushState(null, "", hash);
  renderDay();
  heading.focus({ preventScroll: true });
}
for (const link of [...dayLinks, previous, next]) link.addEventListener("click", followDay);
window.addEventListener("hashchange", renderDay);
window.addEventListener("popstate", renderDay);
renderDay();

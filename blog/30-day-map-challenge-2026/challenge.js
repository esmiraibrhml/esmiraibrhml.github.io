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
const defaultDay = themes.findIndex((_, index) => entries[index + 1]) + 1 || 1;
let visibleDay;
let zoom = 1;
let drag;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

themes.forEach((theme, index) => {
  const day = index + 1;
  const entry = entries[day];
  const item = element("li");
  const link = element("a", "", entry ? "has-map" : "");
  link.href = dayHash(day);
  link.title = theme;
  link.setAttribute("aria-label", `Day ${day}, ${theme}${entry ? "" : ", map pending"}`);
  const thumbnail = entry?.thumbnail || entry?.images?.[0]?.src;
  if (thumbnail) {
    const image = element("img");
    image.alt = "";
    image.loading = "lazy";
    image.addEventListener("error", () => image.remove(), { once: true });
    image.src = thumbnail;
    link.append(image);
  }
  link.append(element("span", day, "day-number"));
  item.append(link);
  calendar.append(item);
  dayLinks.push(link);
});

function addImage(mapImage) {
  const figure = element("figure");
  const button = element("button", "", "map-image");
  button.type = "button";
  button.setAttribute("aria-label", `Zoom image: ${mapImage.alt}`);
  const image = element("img");
  image.alt = mapImage.alt;
  image.src = mapImage.src;
  image.loading = "lazy";
  button.append(image);
  button.addEventListener("click", () => {
    viewerImage.style.removeProperty("width");
    viewerImage.alt = mapImage.alt;
    viewerImage.src = mapImage.src;
    viewer.showModal();
    resizeImage(1);
  });
  figure.append(button, element("figcaption", mapImage.caption || "Select the image to zoom in."));
  content.append(figure);
}

function addEmbed(source, title) {
  const url = new URL(source, location.href);
  if (!["https:", "http:", "file:"].includes(url.protocol)) return;
  const figure = element("figure");
  const frame = element("iframe");
  frame.title = title;
  frame.src = url.href;
  frame.loading = "lazy";
  frame.allowFullscreen = true;
  figure.append(frame);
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

  const theme = themes[day - 1];
  const entry = entries[day];
  dateLabel.textContent = `Day ${day} · ${day} November${entry?.title ? " · " + theme : ""}`;
  heading.textContent = entry?.title || theme;
  content.replaceChildren();
  if (entry?.description) content.append(element("p", entry.description));
  if (entry?.credits) content.append(element("p", entry.credits, "credits"));
  if (!entry) content.append(element("p", "No map published for this day yet.", "empty"));
  for (const image of entry?.images || []) addImage(image);
  if (entry?.embed) addEmbed(entry.embed, entry.title || theme);

  previous.hidden = day === 1;
  previous.href = dayHash(day - 1);
  next.hidden = day === themes.length;
  next.href = dayHash(day + 1);
}

function resizeImage(newZoom) {
  zoom = Math.min(8, Math.max(1, newZoom));
  if (!viewerImage.naturalWidth || !viewer.open) return;
  const { clientWidth, clientHeight } = panArea;
  const previousWidth = viewerImage.clientWidth;
  const previousHeight = viewerImage.clientHeight;
  const centerX = (panArea.scrollLeft + clientWidth / 2) / previousWidth;
  const centerY = (panArea.scrollTop + clientHeight / 2) / previousHeight;
  const fit = Math.min(
    clientWidth / viewerImage.naturalWidth,
    clientHeight / viewerImage.naturalHeight,
    1
  );
  viewerImage.style.width = `${viewerImage.naturalWidth * fit * zoom}px`;
  panArea.scrollLeft = zoom === 1 ? 0 : centerX * viewerImage.clientWidth - clientWidth / 2;
  panArea.scrollTop = zoom === 1 ? 0 : centerY * viewerImage.clientHeight - clientHeight / 2;
}

viewerImage.addEventListener("load", () => resizeImage(zoom));
window.addEventListener("resize", () => { if (viewer.open) resizeImage(zoom); });
document.querySelector("#zoom-out").addEventListener("click", () => resizeImage(zoom / 1.5));
document.querySelector("#zoom-reset").addEventListener("click", () => resizeImage(1));
document.querySelector("#zoom-in").addEventListener("click", () => resizeImage(zoom * 1.5));

panArea.addEventListener("pointerdown", event => {
  if (event.pointerType !== "mouse" || event.button !== 0 || event.target !== viewerImage) return;
  drag = { x: event.clientX, y: event.clientY, left: panArea.scrollLeft, top: panArea.scrollTop };
  panArea.setPointerCapture(event.pointerId);
});
panArea.addEventListener("pointermove", event => {
  if (!drag) return;
  panArea.scrollLeft = drag.left + drag.x - event.clientX;
  panArea.scrollTop = drag.top + drag.y - event.clientY;
});
panArea.addEventListener("lostpointercapture", () => { drag = null; });

function followDay(event) {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const hash = event.currentTarget.hash;
  if (location.hash !== hash) history.pushState(null, "", hash);
  renderDay();
  heading.focus();
}

for (const link of [...dayLinks, previous, next]) link.addEventListener("click", followDay);
window.addEventListener("hashchange", renderDay);
renderDay();

const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector("#site-nav");

function closeMenu() {
  menuButton.setAttribute("aria-expanded", "false");
  navigation.classList.remove("is-open");
}

document.documentElement.classList.add("has-js");
menuButton.addEventListener("click", () => {
  const open = menuButton.getAttribute("aria-expanded") !== "true";
  menuButton.setAttribute("aria-expanded", String(open));
  navigation.classList.toggle("is-open", open);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") {
    closeMenu();
    menuButton.focus();
  }
});
document.addEventListener("click", (event) => {
  if (!event.target.closest(".nav-row")) closeMenu();
});
window.matchMedia("(min-width: 761px)").addEventListener("change", closeMenu);

// Old links to the hoodie investigation pointed to a section of the quick guide.
const hoodieCase = document.getElementById("hoodie-case");
if (hoodieCase) {
  function openMovedCase() {
    if (location.hash === "#hoodie-case") location.replace(hoodieCase.href);
  }
  openMovedCase();
  window.addEventListener("hashchange", openMovedCase);
}

const chart = document.querySelector(".activity-chart");
if (chart) {
  const periodSelector = chart.querySelector("#chart-period");
  const choices = Array.from(chart.querySelectorAll("[name=activity-series]"));
  const views = Array.from(chart.querySelectorAll(".chart-view"));
  const rotation = chart.querySelector(".rotation");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const number = new Intl.NumberFormat("en-US");
  let choice, view, bars, slider, reading, count, activeBar;
  let visible = false;
  let inspecting = false;
  let playing = !reducedMotion.matches;
  let timer;

  function setTimer() {
    window.clearTimeout(timer);
    if (playing && visible && !document.hidden && !inspecting) {
      timer = window.setTimeout(() => {
        choices.find(option => option !== choice).checked = true;
        showSelection();
      }, 10000);
    }
  }

  function setPlaying(enabled) {
    playing = enabled;
    rotation.dataset.playing = String(playing);
    const action = playing ? "Pause automatic switching" : "Play automatic switching";
    rotation.setAttribute("aria-label", action);
    rotation.title = action;
    setTimer();
  }

  function weekDescription(bar) {
    return bar.dataset.label + ", " + choice.labels[0].textContent.trim() + " " + bar.dataset[choice.value];
  }

  function overview() {
    activeBar?.classList.remove("is-selected");
    activeBar = null;
    inspecting = false;
    reading.textContent = reading.dataset.overview;
    count.textContent = number.format(view.dataset[choice.value]);
    setTimer();
  }

  function showSelection() {
    choice = choices.find(option => option.checked);
    chart.dataset.series = choice.value;
    activeBar?.classList.remove("is-selected");
    view = views.find(panel => panel.dataset.period === periodSelector.value);
    for (const panel of views) panel.hidden = panel !== view;
    bars = view.querySelectorAll(".bar");
    slider = view.querySelector(".week-cursor");
    reading = view.querySelector(".period-reading");
    count = view.querySelector(".legend b");
    const label = choice.labels[0].textContent.trim();
    view.querySelector(".legend span").textContent = label;
    view.querySelector(".bars").setAttribute("aria-label",
      "Weekly " + label.toLowerCase() + ", " + view.dataset.range + ". Total " +
      number.format(view.dataset[choice.value]) + ". Use the week slider to inspect a count.");
    slider.setAttribute("aria-valuetext", weekDescription(bars[slider.valueAsNumber]));
    overview();
  }

  function inspect() {
    inspecting = true;
    window.clearTimeout(timer);
    activeBar?.classList.remove("is-selected");
    activeBar = bars[slider.valueAsNumber];
    activeBar.classList.add("is-selected");
    reading.textContent = activeBar.dataset.label;
    count.textContent = number.format(activeBar.dataset[choice.value]);
    slider.setAttribute("aria-valuetext", weekDescription(activeBar));
  }

  for (const cursor of chart.querySelectorAll(".week-cursor")) {
    cursor.addEventListener("focus", inspect);
    cursor.addEventListener("input", inspect);
    cursor.addEventListener("blur", overview);
    cursor.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse" || event.buttons) return;
      const rect = cursor.getBoundingClientRect();
      const index = Math.floor((event.clientX - rect.left) / rect.width * bars.length);
      cursor.value = Math.max(0, Math.min(bars.length - 1, index));
      inspect();
    });
    cursor.addEventListener("pointerleave", (event) => {
      if (event.pointerType === "mouse" && !cursor.matches(":focus-visible")) overview();
    });
  }

  for (const option of choices) {
    // Clicking the already selected series also holds it in place.
    option.addEventListener("click", () => setPlaying(false));
    option.addEventListener("change", () => {
      setPlaying(false);
      showSelection();
    });
  }
  chart.addEventListener("focusin", (event) => {
    if (event.target !== rotation && event.target.matches(":focus-visible")) setPlaying(false);
  });
  periodSelector.addEventListener("change", showSelection);
  rotation.addEventListener("click", () => setPlaying(!playing));
  reducedMotion.addEventListener("change", () => { if (reducedMotion.matches) setPlaying(false); });
  document.addEventListener("visibilitychange", setTimer);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    setTimer();
  }).observe(chart);
  choices.find(option => option.defaultChecked).checked = true;
  showSelection();
  setPlaying(playing);
}


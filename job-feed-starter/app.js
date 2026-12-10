const CITY_ALIASES = {
  bangalore: "Bengaluru",
  gurgaon: "Gurugram",
  delhi: "New Delhi",
  "navi mumbai": "Mumbai",
};

const state = {
  allJobs: [],
  cities: [],
  selectedCity: "",
  selectedExp: "",
  sortOrder: "newest",
  query: "",
};

const els = {
  searchInput: document.getElementById("search-input"),
  clearSearch: document.getElementById("clear-search"),
  cityFilter: document.getElementById("city-filter"),
  expFilter: document.getElementById("exp-filter"),
  sortOrder: document.getElementById("sort-order"),
  cityChips: document.getElementById("city-chips"),
  resultsCount: document.getElementById("results-count"),
  resetFilters: document.getElementById("reset-filters"),
  totalBadge: document.getElementById("total-badge"),
  statusBox: document.getElementById("status-box"),
  jobList: document.getElementById("job-list"),
  jobModal: document.getElementById("job-modal"),
  modalCompany: document.getElementById("modal-company"),
  modalTitle: document.getElementById("modal-title"),
  modalTags: document.getElementById("modal-tags"),
  modalId: document.getElementById("modal-id"),
  modalCity: document.getElementById("modal-city"),
  modalExp: document.getElementById("modal-exp"),
  modalDate: document.getElementById("modal-date"),
  modalUrl: document.getElementById("modal-url"),
  modalNote: document.getElementById("modal-note"),
  modalCopy: document.getElementById("modal-copy"),
  modalExternal: document.getElementById("modal-external"),
  modalClose: document.getElementById("modal-close"),
  modalDone: document.getElementById("modal-done"),
};

let lastFocusedTrigger = null;
let activeJob = null;

function normalizeCity(city) {
  const cleaned = String(city || "").trim();
  const alias = CITY_ALIASES[cleaned.toLowerCase()];
  if (alias) return alias;
  return cleaned.replace(/\S+/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
}

function minYears(experience) {
  const text = String(experience || "").toLowerCase();
  if (text.includes("fresher") || text.includes("intern")) {
    return 0;
  }
  const match = text.match(/\d+/);
  return match ? parseInt(match[0], 10) : null;
}

function isFresher(job) {
  const years = minYears(job.experience);
  return years !== null && years <= 1;
}

function stripTrackingParams(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    for (const key of [...parsed.searchParams.keys()]) {
      if (key.toLowerCase().startsWith("utm_")) {
        parsed.searchParams.delete(key);
      }
    }
    return parsed.toString();
  } catch {
    return String(rawUrl || "#");
  }
}

function buildFresherFeed(rawJobs) {
  const fresherOnly = rawJobs
    .filter(isFresher)
    .map((job) => ({
      ...job,
      city: normalizeCity(job.city),
      url: stripTrackingParams(job.url),
    }))
    .sort((a, b) => {
      const dateDiff = String(b.posted_on).localeCompare(String(a.posted_on));
      if (dateDiff !== 0) return dateDiff;
      return String(a.id).localeCompare(String(b.id));
    });

  const seen = new Set();
  const deduped = [];
  for (const job of fresherOnly) {
    const key = [
      String(job.company).trim().toLowerCase(),
      String(job.title).trim().toLowerCase(),
      String(job.city).trim().toLowerCase(),
    ].join("::");
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(job);
    }
  }
  return deduped;
}

function formatPostedDate(isoDate) {
  const date = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function getCityCounts(jobs) {
  const counts = new Map();
  for (const job of jobs) {
    counts.set(job.city, (counts.get(job.city) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}

function renderCityControls() {
  const cityEntries = getCityCounts(state.allJobs);
  state.cities = cityEntries.map(([city]) => city);

  // Populate <select>
  els.cityFilter.replaceChildren();
  const allOption = document.createElement("option");
  allOption.value = "";
  allOption.textContent = `All cities (${state.allJobs.length})`;
  els.cityFilter.appendChild(allOption);

  for (const [city, count] of cityEntries) {
    const option = document.createElement("option");
    option.value = city;
    option.textContent = `${city} (${count})`;
    els.cityFilter.appendChild(option);
  }
  els.cityFilter.value = state.selectedCity;

  // Populate mobile quick-filter chips
  els.cityChips.replaceChildren();
  els.cityChips.appendChild(makeCityChip("", `All (${state.allJobs.length})`));
  for (const [city, count] of cityEntries) {
    els.cityChips.appendChild(makeCityChip(city, `${city} (${count})`));
  }
}

function makeCityChip(cityValue, label) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `chip${state.selectedCity === cityValue ? " active" : ""}`;
  btn.dataset.city = cityValue;
  btn.textContent = label;
  btn.setAttribute("aria-pressed", String(state.selectedCity === cityValue));
  btn.addEventListener("click", () => setCityFilter(cityValue));
  return btn;
}

function syncCityChipStates() {
  for (const chip of els.cityChips.querySelectorAll(".chip")) {
    const isActive = chip.dataset.city === state.selectedCity;
    chip.classList.toggle("active", isActive);
    chip.setAttribute("aria-pressed", String(isActive));
  }
}

function setCityFilter(city) {
  state.selectedCity = city;
  els.cityFilter.value = city;
  syncCityChipStates();
  syncUrlParams();
  renderJobs();
}

function resetAllFilters() {
  state.selectedCity = "";
  state.selectedExp = "";
  state.sortOrder = "newest";
  state.query = "";
  els.searchInput.value = "";
  els.cityFilter.value = "";
  els.expFilter.value = "";
  els.sortOrder.value = "newest";
  els.clearSearch.hidden = true;
  syncCityChipStates();
  syncUrlParams();
  renderJobs();
}

function syncUrlParams() {
  try {
    const url = new URL(window.location.href);
    if (state.selectedCity) url.searchParams.set("city", state.selectedCity);
    else url.searchParams.delete("city");

    if (state.selectedExp) url.searchParams.set("exp", state.selectedExp);
    else url.searchParams.delete("exp");

    if (state.sortOrder !== "newest") url.searchParams.set("sort", state.sortOrder);
    else url.searchParams.delete("sort");

    if (state.query.trim()) url.searchParams.set("q", state.query.trim());
    else url.searchParams.delete("q");

    window.history.replaceState(null, "", url);
  } catch {
    // Ignore history errors in restricted contexts.
  }
}

function restoreUrlParams() {
  try {
    const params = new URLSearchParams(window.location.search);
    const cityParam = params.get("city");
    const expParam = params.get("exp");
    const sortParam = params.get("sort");
    const queryParam = params.get("q");
    if (cityParam) {
      const normalized = normalizeCity(cityParam);
      if (state.cities.includes(normalized)) {
        state.selectedCity = normalized;
      }
    }
    if (expParam === "0" || expParam === "1") {
      state.selectedExp = expParam;
      els.expFilter.value = expParam;
    }
    if (sortParam === "oldest" || sortParam === "newest") {
      state.sortOrder = sortParam;
      els.sortOrder.value = sortParam;
    }
    if (queryParam) {
      state.query = queryParam;
      els.searchInput.value = queryParam;
      els.clearSearch.hidden = false;
    }
  } catch {
    // Ignore URL parse errors.
  }
}

function createJobCard(job) {
  const li = document.createElement("li");
  li.className = "job-card";

  const top = document.createElement("div");
  top.className = "job-top";

  const headingWrap = document.createElement("div");
  const company = document.createElement("p");
  company.className = "job-company";
  company.textContent = job.company;

  const title = document.createElement("h2");
  title.className = "job-title";
  title.textContent = job.title;

  headingWrap.append(company, title);

  const date = document.createElement("time");
  date.className = "job-date";
  date.dateTime = job.posted_on;
  date.textContent = formatPostedDate(job.posted_on);

  top.append(headingWrap, date);

  const tags = document.createElement("div");
  tags.className = "job-tags";

  const cityTag = document.createElement("span");
  cityTag.className = "tag tag-city";
  cityTag.textContent = job.city;

  const expTag = document.createElement("span");
  expTag.className = "tag tag-exp";
  expTag.textContent = job.experience;

  const minYr = minYears(job.experience);
  const levelTag = document.createElement("span");
  levelTag.className = "tag tag-level";
  levelTag.textContent = minYr === 0 ? "0 yr min" : "1 yr min";

  tags.append(cityTag, expTag, levelTag);

  const actions = document.createElement("div");
  actions.className = "job-actions";

  const jobId = document.createElement("span");
  jobId.className = "job-id";
  jobId.textContent = job.id;

  const viewBtn = document.createElement("button");
  viewBtn.type = "button";
  viewBtn.className = "apply-btn";
  viewBtn.textContent = "View role";
  viewBtn.addEventListener("click", (event) => openJobModal(job, event.currentTarget));

  actions.append(jobId, viewBtn);

  li.append(top, tags, actions);
  return li;
}

function openJobModal(job, triggerEl = null) {
  activeJob = job;
  lastFocusedTrigger = triggerEl;

  const cleanUrl = stripTrackingParams(job.url);
  const years = minYears(job.experience);
  const eligibilityText =
    years === 0
      ? "Fresher-friendly: accepts freshers / interns (0 years minimum)."
      : "Fresher-eligible: minimum experience requirement is 1 year or less.";

  els.modalCompany.textContent = job.company;
  els.modalTitle.textContent = job.title;
  els.modalId.textContent = job.id;
  els.modalCity.textContent = job.city;
  els.modalExp.textContent = job.experience;
  els.modalDate.textContent = formatPostedDate(job.posted_on);
  els.modalUrl.textContent = cleanUrl;
  els.modalNote.textContent = eligibilityText;
  els.modalExternal.href = cleanUrl;
  els.modalCopy.textContent = "Copy details";

  els.modalTags.replaceChildren();
  const cityTag = document.createElement("span");
  cityTag.className = "tag tag-city";
  cityTag.textContent = job.city;
  const expTag = document.createElement("span");
  expTag.className = "tag tag-exp";
  expTag.textContent = job.experience;
  els.modalTags.append(cityTag, expTag);

  els.jobModal.hidden = false;
  document.body.classList.add("modal-open");
  els.modalClose.focus();
}

function closeJobModal() {
  if (els.jobModal.hidden) return;
  els.jobModal.hidden = true;
  document.body.classList.remove("modal-open");
  activeJob = null;
  if (lastFocusedTrigger && typeof lastFocusedTrigger.focus === "function") {
    lastFocusedTrigger.focus();
  }
  lastFocusedTrigger = null;
}

function showStatus(titleText, bodyText, showReset = false) {
  els.statusBox.replaceChildren();
  const title = document.createElement("strong");
  title.textContent = titleText;
  const body = document.createElement("p");
  body.textContent = bodyText;
  els.statusBox.append(title, body);

  if (showReset) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "status-action";
    btn.textContent = "Clear filters";
    btn.addEventListener("click", resetAllFilters);
    els.statusBox.appendChild(btn);
  }
  els.statusBox.hidden = false;
}

function renderJobs() {
  const q = state.query.trim().toLowerCase();
  const filtered = state.allJobs
    .filter((job) => {
      if (state.selectedCity && job.city !== state.selectedCity) {
        return false;
      }
      if (state.selectedExp) {
        const y = minYears(job.experience);
        if (String(y) !== state.selectedExp) {
          return false;
        }
      }
      if (!q) return true;
      return (
        job.title.toLowerCase().includes(q) ||
        job.company.toLowerCase().includes(q) ||
        job.city.toLowerCase().includes(q) ||
        job.experience.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const dateCmp = String(a.posted_on).localeCompare(String(b.posted_on));
      if (dateCmp !== 0) {
        return state.sortOrder === "oldest" ? dateCmp : -dateCmp;
      }
      return String(a.id).localeCompare(String(b.id));
    });

  const hasFilters = Boolean(state.selectedCity || state.selectedExp || state.sortOrder !== "newest" || q);
  els.resetFilters.hidden = !hasFilters;
  els.resultsCount.textContent =
    filtered.length === state.allJobs.length
      ? `Showing all ${filtered.length} fresher roles`
      : `Showing ${filtered.length} of ${state.allJobs.length} fresher roles`;

  els.jobList.replaceChildren();

  if (filtered.length === 0) {
    showStatus(
      "No matching fresher jobs",
      "Try a different role keyword or switch back to all cities.",
      true
    );
    return;
  }

  els.statusBox.hidden = true;
  const fragment = document.createDocumentFragment();
  for (const job of filtered) {
    fragment.appendChild(createJobCard(job));
  }
  els.jobList.appendChild(fragment);
}

async function init() {
  showStatus("Loading fresher feed…", "Fetching roles from data/jobs.json.");

  try {
    let jobs;
    try {
      const apiResponse = await fetch("/api/jobs");
      if (!apiResponse.ok) {
        throw new Error(`HTTP ${apiResponse.status}`);
      }
      jobs = await apiResponse.json();
    } catch {
      const fileResponse = await fetch("./data/jobs.json");
      if (!fileResponse.ok) {
        throw new Error(`HTTP ${fileResponse.status}`);
      }
      jobs = buildFresherFeed(await fileResponse.json());
    }
    state.allJobs = jobs;

    els.totalBadge.textContent = `${state.allJobs.length} fresher jobs`;
    renderCityControls();
    restoreUrlParams();
    els.cityFilter.value = state.selectedCity;
    syncCityChipStates();
    renderJobs();
  } catch (err) {
    els.totalBadge.textContent = "Error";
    els.resultsCount.textContent = "";
    showStatus(
      "Could not load jobs",
      `Serve this folder over HTTP or ensure /api/jobs is available. (${err.message})`
    );
  }
}

els.modalClose.addEventListener("click", closeJobModal);
els.modalDone.addEventListener("click", closeJobModal);
els.jobModal.addEventListener("click", (event) => {
  if (event.target === els.jobModal) {
    closeJobModal();
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !els.jobModal.hidden) {
    closeJobModal();
  }
});
els.modalCopy.addEventListener("click", async () => {
  if (!activeJob) return;
  const summary = `${activeJob.title} at ${activeJob.company} (${activeJob.city}, ${activeJob.experience}) - Posted ${activeJob.posted_on} [${activeJob.id}]`;
  try {
    await navigator.clipboard.writeText(summary);
    els.modalCopy.textContent = "Copied!";
  } catch {
    els.modalCopy.textContent = "Copy unavailable";
  }
});

els.searchInput.addEventListener("input", (event) => {
  state.query = event.target.value;
  els.clearSearch.hidden = state.query.length === 0;
  syncUrlParams();
  renderJobs();
});

els.clearSearch.addEventListener("click", () => {
  state.query = "";
  els.searchInput.value = "";
  els.clearSearch.hidden = true;
  syncUrlParams();
  renderJobs();
  els.searchInput.focus();
});

els.cityFilter.addEventListener("change", (event) => {
  setCityFilter(event.target.value);
});

els.expFilter.addEventListener("change", (event) => {
  state.selectedExp = event.target.value;
  syncUrlParams();
  renderJobs();
});

els.sortOrder.addEventListener("change", (event) => {
  state.sortOrder = event.target.value;
  syncUrlParams();
  renderJobs();
});

els.resetFilters.addEventListener("click", resetAllFilters);

init();

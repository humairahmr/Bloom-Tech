const destinations = {
  supermarket: { entrance: "South", elevator: "E2", section: "B", label: "Supermarket" },
  pharmacy: { entrance: "North", elevator: "E1", section: "A", label: "Watsons / Pharmacy" },
  cinema: { entrance: "West", elevator: "E3", section: "B", label: "Cinema" },
  foodcourt: { entrance: "East", elevator: "E2", section: "A", label: "Food court" },
  department: { entrance: "North", elevator: "E1", section: "A", label: "Department store" },
  evhub: { entrance: "West", elevator: "E3", section: "B", label: "EV charging hub" },
};

const tripProfiles = {
  elderly: { walk: 0.32, entrance: 0.18, elevator: 0.2, access: 0.2, ev: 0.02, covered: 0.06, crowd: 0.02 },
  wheelchair: { walk: 0.24, entrance: 0.13, elevator: 0.2, access: 0.32, ev: 0.01, covered: 0.06, crowd: 0.04 },
  family: { walk: 0.22, entrance: 0.18, elevator: 0.14, access: 0.12, ev: 0.02, covered: 0.14, crowd: 0.18 },
  bulky: { walk: 0.24, entrance: 0.2, elevator: 0.18, access: 0.16, ev: 0.02, covered: 0.12, crowd: 0.08 },
  quick: { walk: 0.34, entrance: 0.3, elevator: 0.06, access: 0.04, ev: 0.01, covered: 0.05, crowd: 0.2 },
  ev: { walk: 0.12, entrance: 0.12, elevator: 0.08, access: 0.06, ev: 0.46, covered: 0.08, crowd: 0.08 },
  general: { walk: 0.25, entrance: 0.2, elevator: 0.12, access: 0.1, ev: 0.04, covered: 0.12, crowd: 0.17 },
};

const sectionHistory = {
  A: { averageVisit: 76, currentAverage: 69, turnover: 8, peakLoad: 0.72 },
  B: { averageVisit: 92, currentAverage: 81, turnover: 6, peakLoad: 0.8 },
};

const nearbyMalls = [
  { name: "Bloom Mall", travel: 0, occupancy: 0.68, lat: 1.5531, lng: 110.3592, stores: ["Watsons", "Jaya Grocer", "Guardian", "Uniqlo", "TGV Cinema"] },
  { name: "Metro Square", travel: 7, occupancy: 0.51, lat: 1.5492, lng: 110.3568, stores: ["Watsons", "Guardian", "TGV Cinema"] },
  { name: "Riverside Galleria", travel: 9, occupancy: 0.43, lat: 1.5462, lng: 110.3548, stores: ["Jaya Grocer", "Watsons", "Uniqlo"] },
  { name: "CityPoint", travel: 12, occupancy: 0.36, lat: 1.5426, lng: 110.3529, stores: ["Guardian", "Uniqlo"] },
];

const bayMeta = [
  ["A-01", "North", "E1", 42, true, false, true, false],
  ["A-02", "North", "E1", 48, true, false, true, false],
  ["A-03", "North", "E1", 60, false, false, true, false],
  ["A-04", "East", "E2", 52, false, false, true, false],
  ["A-05", "East", "E2", 65, true, false, true, false],
  ["A-06", "East", "E2", 70, false, false, false, true],
  ["A-07", "North", "E1", 82, false, false, true, false],
  ["A-08", "North", "E1", 88, false, false, true, false],
  ["A-09", "East", "E2", 75, true, false, true, false],
  ["A-10", "East", "E2", 96, false, false, true, false],
  ["A-11", "North", "E1", 104, false, false, true, false],
  ["A-12", "North", "E1", 112, false, false, false, true],
  ["B-01", "South", "E2", 38, true, false, true, false],
  ["B-02", "South", "E2", 44, true, false, true, false],
  ["B-03", "South", "E2", 58, false, false, true, false],
  ["B-04", "West", "E3", 50, false, true, true, false],
  ["B-05", "West", "E3", 62, false, true, true, false],
  ["B-06", "West", "E3", 74, false, true, false, false],
  ["B-07", "South", "E2", 84, true, false, true, false],
  ["B-08", "South", "E2", 92, false, false, true, false],
  ["B-09", "West", "E3", 78, false, true, true, false],
  ["B-10", "West", "E3", 98, false, false, true, false],
  ["B-11", "South", "E2", 106, false, false, true, false],
  ["B-12", "West", "E3", 118, false, false, false, true],
];

const bays = bayMeta.map(([id, entrance, elevator, walkMeters, accessible, evCharger, covered, restricted], index) => {
  const seededStates = ["free", "occupied", "free", "reserved", "free", "occupied"];
  const section = id.slice(0, 1);

  return {
    id,
    section,
    sensorId: `S-${id.replace("-", "")}`,
    entrance,
    elevator,
    walkMeters,
    accessible,
    evCharger,
    covered,
    restricted,
    state: restricted ? "restricted" : seededStates[index % seededStates.length],
    battery: 82 + (index % 8) * 2,
    signal: 72 + (index % 6) * 4,
    duration: 18 + (index % 9) * 11,
    updatedAt: new Date(),
  };
});

const feed = [];
const alerts = [
  {
    title: "AI layer connected to existing parking APIs",
    detail: "Using mocked ANPR, PGS, occupancy, store directory, and payment data.",
    level: "info",
    time: new Date(),
  },
];

let streamActive = true;
let gatewayMode = "simulator";
let selectedBayId = null;
let latestRecommendations = [];

const garageMap = document.querySelector("#garageMap");
const bayTemplate = document.querySelector("#bayTemplate");
const sensorFeed = document.querySelector("#sensorFeed");
const alertsList = document.querySelector("#alertsList");
const toggleStream = document.querySelector("#toggleStream");
const randomize = document.querySelector("#randomize");
const runAdvisor = document.querySelector("#runAdvisor");
const sosButton = document.querySelector("#sosButton");
const installApp = document.querySelector("#installApp");
const chatForm = document.querySelector("#chatForm");
const chatInput = document.querySelector("#chatInput");
const chatMessages = document.querySelector("#chatMessages");
const speakToggle = document.querySelector("#speakToggle");
const listenButton = document.querySelector("#listenButton");
const stopSpeech = document.querySelector("#stopSpeech");
const menuButton = document.querySelector("#menuButton");
const navDrawer = document.querySelector("#navDrawer");
const mallAvailabilityList = document.querySelector("#mallAvailabilityList");
const googleMapView = document.querySelector("#googleMapView");
const mockMapView = document.querySelector("#mockMapView");
const mapStatus = document.querySelector("#mapStatus");
const mapToggleButtons = document.querySelectorAll(".map-toggle-button");
const navigationPanel = document.querySelector("#navigationPanel");
const navDestination = document.querySelector("#navDestination");
const navSummary = document.querySelector("#navSummary");
const openMapsButton = document.querySelector("#openMapsButton");
const clearNavigationButton = document.querySelector("#clearNavigationButton");
const sensorUrl = new URLSearchParams(window.location.search).get("sensorUrl");
const appConfig = window.BLOOMPARK_CONFIG || {};
let deferredInstallPrompt = null;
let voiceRepliesEnabled = true;
let recognition = null;
let navigationTarget = null;
let mapMode = appConfig.GOOGLE_MAPS_API_KEY ? "google" : "mock";
let googleMap = null;
let googleMapMarkers = [];
let googleMapsLoadPromise = null;

function formatTime(date) {
  return new Intl.DateTimeFormat("en-MY", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

function readableState(state) {
  const labels = {
    free: "Free",
    occupied: "Occupied",
    reserved: "Reserved",
    fault: "Sensor fault",
    restricted: "Restricted lane",
  };

  return labels[state];
}

function getInputs() {
  return {
    tripType: document.querySelector("#tripType").value,
    destination: document.querySelector("#destination").value,
    waitTolerance: Number(document.querySelector("#waitTolerance").value),
    storeNeed: document.querySelector("#storeNeed").value,
  };
}

function sectionOccupancy(section) {
  const sectionBays = bays.filter((bay) => bay.section === section && !bay.restricted);
  const unavailable = sectionBays.filter((bay) => ["occupied", "reserved", "fault"].includes(bay.state)).length;
  return unavailable / sectionBays.length;
}

function scoreBay(bay, inputs) {
  const destination = destinations[inputs.destination];
  const weights = tripProfiles[inputs.tripType];
  const distanceScore = Math.max(0, 1 - bay.walkMeters / 130);
  const entranceScore = bay.entrance === destination.entrance ? 1 : 0.45;
  const elevatorScore = bay.elevator === destination.elevator ? 1 : 0.5;
  const accessScore = bay.accessible ? 1 : inputs.tripType === "wheelchair" ? 0 : 0.45;
  const evScore = bay.evCharger ? 1 : inputs.tripType === "ev" ? 0 : 0.4;
  const coveredScore = bay.covered ? 1 : 0.35;
  const crowdScore = 1 - sectionOccupancy(bay.section);
  const rawScore =
    distanceScore * weights.walk +
    entranceScore * weights.entrance +
    elevatorScore * weights.elevator +
    accessScore * weights.access +
    evScore * weights.ev +
    coveredScore * weights.covered +
    crowdScore * weights.crowd;

  return Math.round(rawScore * 100);
}

function explainBay(bay, inputs) {
  const destination = destinations[inputs.destination];
  const reasons = [];

  if (bay.accessible) reasons.push("accessible");
  if (bay.evCharger) reasons.push("EV charger");
  if (bay.covered) reasons.push("covered");
  if (bay.entrance === destination.entrance) reasons.push(`near ${destination.entrance} entrance`);
  if (bay.elevator === destination.elevator) reasons.push(`near ${destination.elevator}`);

  return reasons.slice(0, 3).join(", ") || "balanced distance, coverage, and crowding";
}

function recommendBays() {
  const inputs = getInputs();
  latestRecommendations = bays
    .filter((bay) => bay.state === "free")
    .map((bay) => ({
      ...bay,
      score: scoreBay(bay, inputs),
      reason: explainBay(bay, inputs),
    }))
    .sort((a, b) => b.score - a.score || a.walkMeters - b.walkMeters)
    .slice(0, 5);

  selectedBayId = latestRecommendations[0]?.id ?? selectedBayId;
  return latestRecommendations;
}

function predictWait() {
  const inputs = getInputs();
  const destination = destinations[inputs.destination];
  const section = destination.section;
  const history = sectionHistory[section];
  const occupancy = sectionOccupancy(section);
  const occupiedDurations = bays
    .filter((bay) => bay.section === section && bay.state === "occupied")
    .map((bay) => bay.duration);
  const maturity = occupiedDurations.length
    ? occupiedDurations.reduce((sum, duration) => sum + duration, 0) / occupiedDurations.length
    : history.currentAverage;
  const minutes = Math.max(2, Math.round((history.averageVisit - maturity) / history.turnover + occupancy * 11 + history.peakLoad * 4));
  const shouldWait = minutes <= inputs.waitTolerance;

  return {
    section,
    minutes,
    shouldWait,
    message: shouldWait
      ? `Estimated space available in approximately ${minutes} minutes. Waiting is reasonable for Section ${section}.`
      : `Estimated wait is ${minutes} minutes. Recommend checking another mall or a lower-occupancy section.`,
  };
}

function rankMalls() {
  const inputs = getInputs();

  return nearbyMalls
    .map((mall) => {
      const hasStore = mall.stores.includes(inputs.storeNeed);
      const score = Math.round((hasStore ? 45 : 0) + (1 - mall.occupancy) * 35 + Math.max(0, 20 - mall.travel) * 1);
      return { ...mall, hasStore, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);
}

function getTripLabel(value) {
  return document.querySelector(`#tripType option[value="${value}"]`)?.textContent ?? value;
}

function getDestinationLabel(value) {
  return destinations[value]?.label ?? value;
}

function getGoogleMapsUrl(targetName) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(targetName)}`;
}

function getActiveMapMall() {
  if (navigationTarget?.name) {
    const selected = nearbyMalls.find((mall) => mall.name === navigationTarget.name);
    if (selected) return selected;
  }

  return rankMalls()[0] || nearbyMalls[0] || null;
}

function setMapMode(nextMode) {
  mapMode = nextMode === "google" ? "google" : "mock";

  mapToggleButtons.forEach((button) => {
    const active = button.dataset.mapMode === mapMode;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });

  renderMapView();
}

function loadGoogleMapsApi() {
  if (window.google?.maps) {
    return Promise.resolve(window.google.maps);
  }

  if (googleMapsLoadPromise) {
    return googleMapsLoadPromise;
  }

  const apiKey = appConfig.GOOGLE_MAPS_API_KEY || "";

  if (!apiKey) {
    return Promise.reject(new Error("Google Maps API key is missing."));
  }

  googleMapsLoadPromise = new Promise((resolve, reject) => {
    const callbackName = "__bloomParkGoogleMapsReady";

    window[callbackName] = () => {
      delete window[callbackName];
      resolve(window.google.maps);
    };

    const script = document.createElement("script");
    script.id = "googleMapsScript";
    script.async = true;
    script.defer = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&loading=async&v=weekly&callback=${callbackName}`;
    script.onerror = () => {
      delete window[callbackName];
      googleMapsLoadPromise = null;
      reject(new Error("Google Maps failed to load."));
    };
    document.head.append(script);
  });

  return googleMapsLoadPromise;
}

function buildMockMapSummary(mall) {
  const availability = getMallAvailability(mall);
  return [
    { label: "Free bays", value: availability.free, tone: "free" },
    { label: "Occupied", value: Math.max(0, availability.total - availability.free), tone: "occupied" },
    { label: "Occupancy", value: `${availability.occupancy}%`, tone: "reserved" },
    { label: "Travel", value: `${mall.travel} min`, tone: "fault" },
  ];
}

function renderMockMap(mall) {
  const activeMall = mall || getActiveMapMall();
  if (!mockMapView) return;

  if (!activeMall) {
    mockMapView.replaceChildren();
    return;
  }

  const availability = getMallAvailability(activeMall);
  const summary = buildMockMapSummary(activeMall);
  const deck = document.createElement("div");
  deck.className = "mock-map";

  const chips = document.createElement("div");
  chips.className = "mall-chip-row";
  nearbyMalls.forEach((mallItem) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = `mall-chip${mallItem.name === activeMall.name ? " active" : ""}`;
    chip.textContent = mallItem.name;
    chip.addEventListener("click", () => {
      startNavigation(mallItem, "Selected from mock map", true);
      setMapMode("mock");
    });
    chips.append(chip);
  });

  const header = document.createElement("div");
  header.className = "mock-map-header";
  header.innerHTML = `
    <div>
      <strong>${activeMall.name}</strong>
      <span>${availability.free} of ${availability.total} bays free | ${availability.occupancy}% occupied</span>
    </div>
    <span class="mall-chip ${availability.status}">${availability.status === "open" ? "Open" : availability.status === "limited" ? "Limited" : "Full"}</span>
  `;

  const layout = document.createElement("div");
  layout.className = "parking-layout";

  const grid = document.createElement("div");
  grid.className = "parking-grid";

  const zones = [
    { id: "North wing", state: availability.free > 30 ? "free" : "occupied" },
    { id: "South wing", state: availability.free > 20 ? "free" : "occupied" },
    { id: "Accessible", state: availability.free > 10 ? "free" : "reserved" },
    { id: "EV row", state: activeMall.name === "Bloom Mall" ? "free" : "reserved" },
    { id: "Covered", state: availability.status === "open" ? "free" : "occupied" },
    { id: "Exit lane", state: "restricted" },
  ];

  zones.forEach((zone) => {
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = `parking-bay ${zone.state}`;
    tile.innerHTML = `
      <strong>${zone.id}</strong>
      <span>${zone.state === "free" ? "Available" : zone.state === "occupied" ? "Busy" : zone.state === "restricted" ? "Restricted" : "Reserved"}</span>
    `;
    tile.addEventListener("click", () => {
      startNavigation(activeMall, `Selected parking zone ${zone.id}`, true);
    });
    grid.append(tile);
  });

  const legend = document.createElement("div");
  legend.className = "parking-legend-card";
  legend.innerHTML = `
    <strong>Parking snapshot</strong>
    <span>Mock layout for quick scanning before you navigate.</span>
  `;

  const legendList = document.createElement("div");
  legendList.className = "parking-legend-list";
  summary.forEach((item) => {
    const row = document.createElement("div");
    row.className = "parking-legend-item";
    row.innerHTML = `
      <span class="parking-swatch ${item.tone}"></span>
      <strong>${item.value}</strong>
      <span>${item.label}</span>
    `;
    legendList.append(row);
  });

  legend.append(legendList);
  layout.append(grid, legend);
  deck.append(header, chips, layout);
  mockMapView.replaceChildren(deck);
}

async function renderGoogleMap(mall) {
  const activeMall = mall || getActiveMapMall();
  if (!googleMapView) return;

  if (!activeMall) {
    googleMapView.replaceChildren();
    return;
  }

  googleMapView.hidden = false;

  if (!appConfig.GOOGLE_MAPS_API_KEY) {
    googleMapView.innerHTML = `
      <div class="map-placeholder">
        <strong>Google Maps is ready to connect.</strong>
        <span>Add <code>GOOGLE_MAPS_API_KEY</code> to <code>config.js</code> to show the live map. The mock map is available right away.</span>
      </div>
    `;
    return;
  }

  const maps = await loadGoogleMapsApi();
  const center = { lat: activeMall.lat, lng: activeMall.lng };

  if (!googleMap) {
    googleMap = new maps.Map(googleMapView, {
      center,
      zoom: 15,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
      clickableIcons: false,
      zoomControl: true,
    });
  } else {
    googleMap.setCenter(center);
  }

  googleMapMarkers.forEach((marker) => marker.setMap(null));
  googleMapMarkers = nearbyMalls.map((mallItem) => {
    const marker = new maps.Marker({
      map: googleMap,
      position: { lat: mallItem.lat, lng: mallItem.lng },
      title: mallItem.name,
    });

    marker.addListener("click", () => {
      startNavigation(mallItem, "Selected from Google Maps", true);
      setMapMode("google");
    });

    return marker;
  });
}

function renderMapView() {
  if (!mapStatus || !googleMapView || !mockMapView) return;

  const activeMall = getActiveMapMall();
  const modeLabel = mapMode === "google" ? "Google Maps" : "mock map";

  if (!activeMall) {
    mapStatus.textContent = "Choose a mall to center the map.";
    return;
  }

  if (navigationTarget?.name === activeMall.name) {
    mapStatus.textContent = `Navigation is locked to ${activeMall.name}. ${modeLabel === "Google Maps" ? "Live map directions are available." : "The mock layout mirrors the selected destination."}`;
  } else {
    mapStatus.textContent = `Showing ${activeMall.name} in ${modeLabel}. Tap a mall card or map marker to navigate.`;
  }

  if (mapMode === "google") {
    mockMapView.hidden = true;
    googleMapView.hidden = false;
    renderGoogleMap(activeMall).catch((error) => {
      googleMapView.innerHTML = `
        <div class="map-placeholder">
          <strong>Google Maps could not load.</strong>
          <span>${error.message}. Switch to the mock map or add a valid key.</span>
        </div>
      `;
    });
    return;
  }

  googleMapView.hidden = true;
  mockMapView.hidden = false;
  renderMockMap(activeMall);
}

function setActivePage(pageId) {
  document.querySelectorAll(".page").forEach((page) => {
    page.classList.toggle("active", page.id === pageId);
  });
  document.querySelectorAll(".nav-link").forEach((link) => {
    link.classList.toggle("active", link.dataset.page === pageId);
  });
}

function findMallByName(message) {
  const text = message.toLowerCase();
  return nearbyMalls.find((mall) => text.includes(mall.name.toLowerCase()));
}

function resolveNavigationTarget(message) {
  const text = message.toLowerCase();
  const directMall = findMallByName(message);
  const wantsNavigation = /(go to|navigate to|take me to|head to|route me to|bring me to|which mall|best mall|mall with|another mall|alternative mall)/.test(text);

  if (directMall) {
    return directMall;
  }

  if (wantsNavigation) {
    return rankMalls()[0] || nearbyMalls[0] || null;
  }

  return null;
}

function setNavigationTarget(mall, reason = "Selected destination") {
  if (!mall) {
    navigationTarget = null;
    renderNavigationPanel();
    renderMapView();
    return;
  }

  const availability = getMallAvailability(mall);
  navigationTarget = {
    name: mall.name,
    reason,
    travelMinutes: mall.travel,
    freeBays: availability.free,
    totalBays: availability.total,
    occupancy: availability.occupancy,
    status: availability.status,
    googleMapsUrl: getGoogleMapsUrl(mall.name),
  };

  renderNavigationPanel();
  renderMapView();
}

function startNavigation(mall, reason, openMapsNow = false) {
  setNavigationTarget(mall, reason);
  if (!mall) return;

  setActivePage("assistantPage");
  navDrawer.classList.remove("open");
  menuButton.setAttribute("aria-expanded", "false");

  if (openMapsNow) {
    window.open(navigationTarget.googleMapsUrl, "_blank", "noopener");
  }
}

function renderGarage() {
  garageMap.replaceChildren();

  bays.forEach((bay) => {
    const node = bayTemplate.content.firstElementChild.cloneNode(true);
    node.classList.add(bay.state);
    if (bay.id === selectedBayId) node.classList.add("recommended");
    node.querySelector(".bay-id").textContent = bay.id;
    node.querySelector(".bay-state").textContent = bay.id === selectedBayId ? "AI pick" : readableState(bay.state);
    node.querySelector(".bay-sensor").textContent = `${bay.sensorId} | ${bay.walkMeters}m`;
    node.setAttribute("aria-label", `${bay.id}, ${readableState(bay.state)}, sensor ${bay.sensorId}`);
    node.addEventListener("click", () => cycleBayState(bay.id));
    garageMap.append(node);
  });
}

function renderStats() {
  const activeBays = bays.filter((bay) => !bay.restricted);
  const occupied = activeBays.filter((bay) => bay.state === "occupied").length;
  const reserved = activeBays.filter((bay) => bay.state === "reserved").length;
  const faults = activeBays.filter((bay) => bay.state === "fault").length;
  const available = activeBays.length - occupied - reserved - faults;
  const occupancyRate = Math.round(((occupied + reserved) / activeBays.length) * 100);
  const best = latestRecommendations[0];
  const prediction = predictWait();

  document.querySelector("#occupancyRate").textContent = `${occupancyRate}%`;
  document.querySelector("#occupiedCount").textContent = `${occupied + reserved} of ${activeBays.length} active bays occupied or reserved`;
  document.querySelector("#availableCount").textContent = available;
  document.querySelector("#availableTrend").textContent = available < 5 ? "Capacity is tight" : "PGS feed active";
  document.querySelector("#bestScore").textContent = best ? best.score : 0;
  document.querySelector("#bestBayLabel").textContent = best ? `${best.id} | ${best.reason}` : "Run the advisor";
  document.querySelector("#waitDecision").textContent = prediction.shouldWait ? "Wait" : "Leave";
  document.querySelector("#waitSummary").textContent = `Section ${prediction.section}: ${prediction.minutes} min`;
  document.querySelector("#lastSync").textContent = `${gatewayMode} | ${formatTime(new Date())}`;
}

function renderRecommendations() {
  const list = latestRecommendations.length ? latestRecommendations : recommendBays();
  document.querySelector("#recommendationList").replaceChildren(
    ...list.map((bay, index) => {
      const node = document.createElement("button");
      node.className = "recommendation-item";
      node.type = "button";
      node.innerHTML = `
        <strong>#${index + 1} ${bay.id} <span>${bay.score}</span></strong>
        <small>${bay.reason}</small>
        <small>${bay.walkMeters}m walk | ${bay.entrance} entrance | ${bay.elevator}</small>
      `;
      node.addEventListener("click", () => {
        selectedBayId = bay.id;
        renderAll();
      });
      return node;
    }),
  );
}

function renderPrediction() {
  const prediction = predictWait();
  const card = document.querySelector("#predictionCard");
  card.className = `prediction-card ${prediction.shouldWait ? "good" : "warning"}`;
  card.innerHTML = `
    <strong>${prediction.shouldWait ? "Wait is worthwhile" : "Better option likely"}</strong>
    <span>${prediction.message}</span>
    <small>Heuristic uses current duration, historical visit duration, time load, and live occupancy.</small>
  `;
}

function renderMalls() {
  document.querySelector("#mallList").replaceChildren(
    ...rankMalls().map((mall, index) => {
      const node = document.createElement("div");
      node.className = "mall-item";
      node.innerHTML = `
        <strong>#${index + 1} ${mall.name} <span>${mall.score}</span></strong>
        <small>${mall.hasStore ? "Has requested store" : "Store not available"} | ${Math.round(mall.occupancy * 100)}% occupied | ${mall.travel} min away</small>
      `;
      return node;
    }),
  );
}

function getMallAvailability(mall) {
  if (mall.name === "Bloom Mall") {
    const activeBays = bays.filter((bay) => !bay.restricted);
    const free = activeBays.filter((bay) => bay.state === "free").length;
    const total = activeBays.length;
    const occupancy = Math.round(((total - free) / total) * 100);
    return {
      free,
      total,
      occupancy,
      status: free > 8 ? "open" : free > 3 ? "limited" : "full",
    };
  }

  const total = 120;
  const free = Math.max(0, Math.round(total * (1 - mall.occupancy)));
  return {
    free,
    total,
    occupancy: Math.round(mall.occupancy * 100),
    status: free > 35 ? "open" : free > 12 ? "limited" : "full",
  };
}

function renderMallAvailability() {
  if (!mallAvailabilityList) return;

  mallAvailabilityList.replaceChildren(
    ...nearbyMalls.map((mall) => {
      const availability = getMallAvailability(mall);
      const node = document.createElement("button");
      node.type = "button";
      node.className = `mall-card ${availability.status}${navigationTarget?.name === mall.name ? " active" : ""}`;
      node.innerHTML = `
        <strong>${mall.name}<span>${availability.free}</span></strong>
        <span>${availability.free} of ${availability.total} parking bays available</span>
        <span>${availability.occupancy}% occupied | ${mall.travel} min away</span>
        <span>Tap to navigate</span>
      `;
      node.addEventListener("click", () => {
        startNavigation(mall, "Selected from mall availability", true);
        const reply = `${mall.name} is set as your destination. Parking is ${availability.occupancy}% occupied with ${availability.free} bays available.`;
        addChatMessage("bot", reply);
      });
      return node;
    }),
  );
}

function renderNavigationPanel() {
  if (!navigationPanel) return;

  if (!navigationTarget) {
    navigationPanel.hidden = true;
    return;
  }

  navigationPanel.hidden = false;
  navDestination.textContent = navigationTarget.name;
  navSummary.textContent = `${navigationTarget.freeBays} of ${navigationTarget.totalBays} bays free, ${navigationTarget.occupancy}% occupied, about ${navigationTarget.travelMinutes} min away.`;
  openMapsButton.disabled = false;
}

function renderSafety() {
  const selected = bays.find((bay) => bay.id === selectedBayId) || latestRecommendations[0];
  const card = document.querySelector("#safetyCard");

  if (!selected) {
    card.innerHTML = "<strong>No bay selected</strong><span>Run the AI advisor to check lane safety and SOS location.</span>";
    return;
  }

  const restrictedNearby = selected.restricted || bays.some((bay) => bay.section === selected.section && bay.restricted && Math.abs(Number(bay.id.slice(2)) - Number(selected.id.slice(2))) <= 1);
  card.className = `safety-card ${restrictedNearby ? "unsafe" : "safe"}`;
  card.innerHTML = `
    <strong>${restrictedNearby ? "Emergency lane warning" : "Safe to navigate"}</strong>
    <span>${restrictedNearby ? `${selected.id} is close to a fire lane or restricted zone. Choose another bay.` : `${selected.id} is clear of mocked emergency and restricted zones.`}</span>
    <small>Location for SOS: Bloom Mall, Section ${selected.section}, Bay ${selected.id}</small>
  `;
}

function renderFeed() {
  sensorFeed.replaceChildren(
    ...feed.slice(0, 8).map((item) => {
      const node = document.createElement("div");
      node.className = "feed-item";
      node.innerHTML = `
        <strong>${item.sensorId} reported ${readableState(item.state).toLowerCase()}</strong>
        <span>${item.bayId} | Battery ${item.battery}% | ${formatTime(item.time)}</span>
      `;
      return node;
    }),
  );
}

function renderAlerts() {
  alertsList.replaceChildren(
    ...alerts.slice(0, 7).map((alert) => {
      const node = document.createElement("div");
      node.className = `alert-item ${alert.level}`;
      node.innerHTML = `
        <strong>${alert.title}</strong>
        <span>${alert.detail} | ${formatTime(alert.time)}</span>
      `;
      return node;
    }),
  );
}

function addChatMessage(sender, text) {
  const node = document.createElement("div");
  node.className = `chat-message ${sender}`;

  const label = document.createElement("strong");
  label.textContent = sender === "bot" ? "ParkBot" : "You";

  const body = document.createElement("span");
  body.textContent = text;

  node.append(label, body);
  chatMessages.append(node);
  chatMessages.scrollTop = chatMessages.scrollHeight;

  if (sender === "bot") {
    speakText(text);
  }
}

function speakText(text) {
  if (!voiceRepliesEnabled || !("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-MY";
  utterance.rate = 0.95;
  utterance.pitch = 1;
  window.speechSynthesis.speak(utterance);
}

function setupSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    listenButton.disabled = true;
    listenButton.textContent = "Microphone unavailable";
    return;
  }

  recognition = new SpeechRecognition();
  recognition.lang = "en-MY";
  recognition.interimResults = false;
  recognition.continuous = false;

  recognition.addEventListener("start", () => {
    listenButton.textContent = "Listening...";
    listenButton.classList.add("active");
  });

  recognition.addEventListener("end", () => {
    listenButton.textContent = "Use microphone";
    listenButton.classList.remove("active");
  });

  recognition.addEventListener("result", (event) => {
    const transcript = event.results[0][0].transcript;
    chatInput.value = transcript;
    handleChatSubmit(transcript);
    chatInput.value = "";
  });

  recognition.addEventListener("error", () => {
    addChatMessage("bot", "I could not hear clearly. Please try the microphone again or type your message.");
  });
}

function applyChatPreferences(message) {
  const text = message.toLowerCase();
  const tripMatch = [
    ["wheelchair", "wheelchair"],
    ["pwd", "wheelchair"],
    ["elderly", "elderly"],
    ["family", "family"],
    ["children", "family"],
    ["bulky", "bulky"],
    ["groceries", "bulky"],
    ["quick", "quick"],
    ["errand", "quick"],
    ["ev", "ev"],
    ["charger", "ev"],
  ].find(([keyword]) => text.includes(keyword));
  const destinationMatch = [
    ["watsons", "pharmacy"],
    ["pharmacy", "pharmacy"],
    ["supermarket", "supermarket"],
    ["grocery", "supermarket"],
    ["cinema", "cinema"],
    ["movie", "cinema"],
    ["food", "foodcourt"],
    ["restaurant", "foodcourt"],
    ["department", "department"],
    ["ev", "evhub"],
  ].find(([keyword]) => text.includes(keyword));
  const storeMatch = ["Watsons", "Jaya Grocer", "Guardian", "Uniqlo", "TGV Cinema"].find((store) =>
    text.includes(store.toLowerCase()),
  );

  if (tripMatch) document.querySelector("#tripType").value = tripMatch[1];
  if (destinationMatch) document.querySelector("#destination").value = destinationMatch[1];
  if (storeMatch) document.querySelector("#storeNeed").value = storeMatch;
}

function parseBayId(message) {
  const match = message.toUpperCase().match(/\b[AB]-?\d{1,2}\b/);
  if (!match) return null;

  const raw = match[0].replace("-", "");
  return `${raw[0]}-${raw.slice(1).padStart(2, "0")}`;
}

function describeBay(bay) {
  return `${bay.id}: ${readableState(bay.state)}, ${bay.walkMeters}m walk, ${bay.entrance} entrance, ${bay.elevator}, ${bay.accessible ? "accessible" : "standard"}, ${bay.evCharger ? "EV charger" : "no EV charger"}, ${bay.covered ? "covered" : "uncovered"}, sensor ${bay.signal}% signal and ${bay.battery}% battery`;
}

function findBaysFromQuery(message) {
  const text = message.toLowerCase();
  let matches = bays.filter((bay) => !bay.restricted);
  const requestedSection = text.match(/\bsection\s*([ab])\b/)?.[1]?.toUpperCase();

  if (requestedSection) matches = matches.filter((bay) => bay.section === requestedSection);
  if (text.includes("free") || text.includes("available") || text.includes("empty")) matches = matches.filter((bay) => bay.state === "free");
  if (text.includes("occupied") || text.includes("taken")) matches = matches.filter((bay) => bay.state === "occupied");
  if (text.includes("reserved")) matches = matches.filter((bay) => bay.state === "reserved");
  if (text.includes("fault") || text.includes("offline")) matches = matches.filter((bay) => bay.state === "fault");
  if (text.includes("covered")) matches = matches.filter((bay) => bay.covered);
  if (text.includes("uncovered")) matches = matches.filter((bay) => !bay.covered);
  if (text.includes("accessible") || text.includes("wheelchair") || text.includes("pwd")) matches = matches.filter((bay) => bay.accessible);
  if (text.includes("ev") || text.includes("charger") || text.includes("charging")) matches = matches.filter((bay) => bay.evCharger);
  if (text.includes("north")) matches = matches.filter((bay) => bay.entrance === "North");
  if (text.includes("south")) matches = matches.filter((bay) => bay.entrance === "South");
  if (text.includes("east")) matches = matches.filter((bay) => bay.entrance === "East");
  if (text.includes("west")) matches = matches.filter((bay) => bay.entrance === "West");

  return matches.sort((a, b) => a.walkMeters - b.walkMeters);
}

function summarizeBays(matches, emptyText = "I could not find matching bays in the mock data.") {
  if (!matches.length) return emptyText;

  const visible = matches.slice(0, 6).map(describeBay).join(" | ");
  const suffix = matches.length > 6 ? ` I found ${matches.length} total, showing the nearest 6.` : "";
  return `${visible}.${suffix}`;
}

function getSectionSummary(section) {
  const sectionBays = bays.filter((bay) => bay.section === section && !bay.restricted);
  const free = sectionBays.filter((bay) => bay.state === "free").length;
  const occupied = sectionBays.filter((bay) => bay.state === "occupied").length;
  const reserved = sectionBays.filter((bay) => bay.state === "reserved").length;
  const faults = sectionBays.filter((bay) => bay.state === "fault").length;
  const occupancy = Math.round(sectionOccupancy(section) * 100);

  return `Section ${section}: ${free} free, ${occupied} occupied, ${reserved} reserved, ${faults} sensor fault, ${occupancy}% occupancy.`;
}

function browseMockData(message) {
  const text = message.toLowerCase();
  const bayId = parseBayId(message);

  if (bayId) {
    const bay = bays.find((item) => item.id === bayId);
    if (!bay) return `I searched the mock bay list, but ${bayId} does not exist.`;

    selectedBayId = bay.id;
    const nearbyRestricted = bay.restricted || bays.some((item) => item.section === bay.section && item.restricted && Math.abs(Number(item.id.slice(2)) - Number(bay.id.slice(2))) <= 1);
    return `${describeBay(bay)}. Safety check: ${nearbyRestricted ? "near a restricted or emergency lane, so choose another bay." : "clear of mocked restricted lanes."}`;
  }

  if (text.includes("sensor") || text.includes("signal") || text.includes("battery") || text.includes("fault") || text.includes("offline")) {
    const weakSensors = bays
      .filter((bay) => bay.state === "fault" || bay.signal < 35 || bay.battery < 20)
      .sort((a, b) => a.signal - b.signal || a.battery - b.battery);
    return weakSensors.length
      ? `I found ${weakSensors.length} sensor issue(s): ${weakSensors.map((bay) => `${bay.sensorId} at ${bay.id} (${readableState(bay.state)}, ${bay.signal}% signal, ${bay.battery}% battery)`).join("; ")}.`
      : "I searched the sensor mock data. No bay sensors are currently below the signal or battery threshold.";
  }

  if (text.includes("section a") || text.includes("section b")) {
    const section = text.includes("section a") ? "A" : "B";
    return `${getSectionSummary(section)} ${summarizeBays(findBaysFromQuery(message), "No bays matched your section filters.")}`;
  }

  if (text.includes("how many") || text.includes("count") || text.includes("occupancy")) {
    const activeBays = bays.filter((bay) => !bay.restricted);
    const free = activeBays.filter((bay) => bay.state === "free").length;
    const occupied = activeBays.filter((bay) => bay.state === "occupied").length;
    const reserved = activeBays.filter((bay) => bay.state === "reserved").length;
    const faults = activeBays.filter((bay) => bay.state === "fault").length;
    return `I counted the live mock bays: ${free} free, ${occupied} occupied, ${reserved} reserved, ${faults} with sensor faults. ${getSectionSummary("A")} ${getSectionSummary("B")}`;
  }

  if (text.includes("store") || text.includes("watsons") || text.includes("guardian") || text.includes("uniqlo") || text.includes("jaya") || text.includes("tgv")) {
    const mallLines = rankMalls().map((mall) => `${mall.name}: ${mall.hasStore ? `has ${getInputs().storeNeed}` : `does not list ${getInputs().storeNeed}`}, ${Math.round(mall.occupancy * 100)}% occupied, ${mall.travel} min away, score ${mall.score}`);
    return `I searched the mock mall directory and parking data. ${mallLines.join(" | ")}.`;
  }

  if (text.includes("show") || text.includes("list") || text.includes("which") || text.includes("find") || text.includes("where")) {
    const matches = findBaysFromQuery(message);
    if (matches.length) {
      selectedBayId = matches[0].id;
    }
    return summarizeBays(matches);
  }

  return null;
}

function buildChatResponse(message) {
  applyChatPreferences(message);
  recommendBays();
  const text = message.toLowerCase();
  const inputs = getInputs();
  const best = latestRecommendations[0];
  const prediction = predictWait();
  const malls = rankMalls();

  if (text.includes("api key") || text.includes("api")) {
    return "The API key now belongs in the backend .env file as OPENAI_API_KEY. The browser only calls /api/chat, so users cannot inspect the real key in frontend JavaScript.";
  }

  const navigationMall = resolveNavigationTarget(message);
  if (navigationMall) {
    startNavigation(navigationMall, "Chosen from chat", true);
    const availability = getMallAvailability(navigationMall);
    return `Go to ${navigationMall.name}. It is ${availability.occupancy}% occupied with ${availability.free} bays available, about ${navigationMall.travel} minutes away. I have put you on navigation.`;
  }

  const browsedAnswer = browseMockData(message);
  if (browsedAnswer) {
    return browsedAnswer;
  }

  if (text.includes("sos") || text.includes("emergency") || text.includes("security")) {
    const selected = bays.find((bay) => bay.id === selectedBayId) || best;
    alerts.unshift({
      title: "SOS prepared from chatbot",
      detail: `Ready to share Bloom Mall, Section ${selected?.section ?? "unknown"}, Bay ${selected?.id ?? "not selected"} with mall security.`,
      level: "critical",
      time: new Date(),
    });
    renderAlerts();
    return `I can share your location with mall security: Bloom Mall, Section ${selected?.section ?? "unknown"}, Bay ${selected?.id ?? "not selected"}. Use the SOS button to confirm.`;
  }

  if (text.includes("wait") || text.includes("leave") || text.includes("full")) {
    return `${prediction.message} Your max wait is ${inputs.waitTolerance} minutes, so my current decision is: ${prediction.shouldWait ? "wait" : "choose another option"}.`;
  }

  if (text.includes("mall") || text.includes("another") || text.includes("alternative")) {
    const mall = malls[0];
    startNavigation(mall, "Best nearby mall from chat", false);
    return `Best mall option: ${mall.name}. Score ${mall.score}/100, ${Math.round(mall.occupancy * 100)}% occupied, ${mall.travel} minutes away, and ${mall.hasStore ? `it has ${inputs.storeNeed}` : `it may not have ${inputs.storeNeed}`}.`;
  }

  if (text.includes("safe") || text.includes("lane") || text.includes("fire") || text.includes("restricted")) {
    const selected = bays.find((bay) => bay.id === selectedBayId) || best;
    const restrictedNearby = selected
      ? selected.restricted || bays.some((bay) => bay.section === selected.section && bay.restricted && Math.abs(Number(bay.id.slice(2)) - Number(selected.id.slice(2))) <= 1)
      : false;
    return selected
      ? `${selected.id} is ${restrictedNearby ? "close to a restricted emergency lane, so I recommend picking another bay." : "clear of the mocked emergency and restricted zones."}`
      : "Run a recommendation first, then I can check the selected bay for emergency lane risk.";
  }

  if (!best) {
    return "I cannot find a free bay in the current sensor snapshot. I recommend checking nearby mall alternatives or increasing your wait tolerance.";
  }

  return `For ${getTripLabel(inputs.tripType)} going to ${getDestinationLabel(inputs.destination)}, I recommend ${best.id}. Score ${best.score}/100 because it is ${best.reason}. The walk is about ${best.walkMeters}m via the ${best.entrance} entrance.`;
}

function getChatContext() {
  const inputs = getInputs();
  const best = latestRecommendations[0] || null;
  const prediction = predictWait();
  const selected = bays.find((bay) => bay.id === selectedBayId) || best;

  return {
    userPreferences: {
      tripType: getTripLabel(inputs.tripType),
      destination: getDestinationLabel(inputs.destination),
      waitToleranceMinutes: inputs.waitTolerance,
      requestedStore: inputs.storeNeed,
    },
    recommendation: best
      ? {
          bayId: best.id,
          score: best.score,
          reason: best.reason,
          walkMeters: best.walkMeters,
          entrance: best.entrance,
          elevator: best.elevator,
          accessible: best.accessible,
          evCharger: best.evCharger,
          covered: best.covered,
        }
      : null,
    waitPrediction: prediction,
    selectedLocation: selected
      ? {
          mall: "Bloom Mall",
          section: selected.section,
          bayId: selected.id,
          restricted: selected.restricted,
        }
      : null,
    mallAlternatives: rankMalls().map((mall) => ({
      name: mall.name,
      score: mall.score,
      travelMinutes: mall.travel,
      occupancyPercent: Math.round(mall.occupancy * 100),
      hasRequestedStore: mall.hasStore,
    })),
    liveAvailability: {
      availableBays: bays.filter((bay) => bay.state === "free").length,
      occupiedBays: bays.filter((bay) => bay.state === "occupied").length,
      sensorFaults: bays.filter((bay) => bay.state === "fault").length,
    },
    currentNavigation: navigationTarget,
    mockData: {
      sections: ["A", "B"].map((section) => ({
        section,
        summary: getSectionSummary(section),
        occupancyPercent: Math.round(sectionOccupancy(section) * 100),
      })),
      bays: bays.map((bay) => ({
        id: bay.id,
        section: bay.section,
        state: bay.state,
        entrance: bay.entrance,
        elevator: bay.elevator,
        walkMeters: bay.walkMeters,
        accessible: bay.accessible,
        evCharger: bay.evCharger,
        covered: bay.covered,
        restricted: bay.restricted,
        sensorId: bay.sensorId,
        battery: bay.battery,
        signal: bay.signal,
        currentDurationMinutes: bay.duration,
      })),
      malls: nearbyMalls,
      destinations,
      sectionHistory,
    },
  };
}

async function requestBackendChat(message) {
  const endpoint = appConfig.AI_API_ENDPOINT || "/api/chat";
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message,
      context: getChatContext(),
    }),
  });

  if (!response.ok) {
    throw new Error(`Backend chat unavailable: ${response.status}`);
  }

  const data = await response.json();

  if (!data.reply) {
    throw new Error("Backend chat response was empty");
  }

  return data.reply;
}

async function handleChatSubmit(message) {
  const trimmed = message.trim();
  if (!trimmed) return;

  addChatMessage("user", trimmed);
  applyChatPreferences(trimmed);
  recommendBays();
  const immediateNavigation = resolveNavigationTarget(trimmed);
  if (immediateNavigation) {
    startNavigation(immediateNavigation, "Chosen from chat", true);
  }
  let response;

  try {
    response = await requestBackendChat(trimmed);
  } catch {
    response = buildChatResponse(trimmed);
  }

  renderAll();
  addChatMessage("bot", response);
}

function renderAll() {
  renderGarage();
  renderStats();
  renderRecommendations();
  renderPrediction();
  renderMalls();
  renderMallAvailability();
  renderMapView();
  renderNavigationPanel();
  renderSafety();
  renderFeed();
  renderAlerts();
}

function recordSensorEvent(bay, nextState) {
  const previous = bay.state;
  bay.state = nextState;
  bay.updatedAt = new Date();
  bay.signal = Math.max(18, Math.min(99, bay.signal + Math.round(Math.random() * 12 - 6)));
  bay.battery = Math.max(5, bay.battery - (Math.random() > 0.75 ? 1 : 0));
  bay.duration = nextState === "occupied" && previous !== "occupied" ? 0 : bay.duration + 3;

  feed.unshift({
    bayId: bay.id,
    sensorId: bay.sensorId,
    state: bay.state,
    battery: bay.battery,
    time: bay.updatedAt,
  });

  if (bay.signal < 30 || bay.battery < 18 || nextState === "fault") {
    alerts.unshift({
      title: `${bay.sensorId} needs inspection`,
      detail: `${bay.id} reports ${bay.signal}% signal and ${bay.battery}% battery.`,
      level: nextState === "fault" ? "critical" : "warning",
      time: new Date(),
    });
  }
}

function cycleBayState(bayId) {
  const order = ["free", "occupied", "reserved", "fault"];
  const bay = bays.find((item) => item.id === bayId);
  if (!bay || bay.restricted) return;
  const nextState = order[(order.indexOf(bay.state) + 1) % order.length];
  recordSensorEvent(bay, nextState);
  recommendBays();
  renderAll();
}

function simulateSensorEvent() {
  const liveBays = bays.filter((bay) => !bay.restricted);
  const bay = liveBays[Math.floor(Math.random() * liveBays.length)];
  const weightedStates = ["free", "free", "occupied", "occupied", "reserved", "fault"];
  const nextState = weightedStates[Math.floor(Math.random() * weightedStates.length)];
  recordSensorEvent(bay, nextState);
  recommendBays();
  renderAll();
}

function applySensorPayload(payload) {
  const bay = bays.find((item) => item.id === payload.bayId || item.sensorId === payload.sensorId);

  if (!bay || bay.restricted || !["free", "occupied", "reserved", "fault"].includes(payload.state)) {
    return;
  }

  if (typeof payload.battery === "number") {
    bay.battery = Math.max(0, Math.min(100, Math.round(payload.battery)));
  }

  if (typeof payload.signal === "number") {
    bay.signal = Math.max(0, Math.min(100, Math.round(payload.signal)));
  }

  recordSensorEvent(bay, payload.state);
  gatewayMode = "sensor gateway";
  recommendBays();
  renderAll();
}

function connectSensorGateway() {
  if (!sensorUrl) return;

  const socket = new WebSocket(sensorUrl);
  gatewayMode = "connecting";
  renderStats();

  socket.addEventListener("open", () => {
    gatewayMode = "sensor gateway";
    streamActive = false;
    toggleStream.querySelector("span").textContent = ">";
    renderStats();
  });

  socket.addEventListener("message", (event) => {
    try {
      applySensorPayload(JSON.parse(event.data));
    } catch {
      alerts.unshift({
        title: "Gateway message ignored",
        detail: "Incoming sensor payload was not valid JSON.",
        level: "warning",
        time: new Date(),
      });
      renderAlerts();
    }
  });

  socket.addEventListener("close", () => {
    gatewayMode = "simulator";
    streamActive = true;
    toggleStream.querySelector("span").textContent = "||";
    alerts.unshift({
      title: "Sensor gateway disconnected",
      detail: "Dashboard returned to simulated sensor events.",
      level: "warning",
      time: new Date(),
    });
    renderAll();
  });
}

function runRecommendationFlow() {
  recommendBays();
  const best = latestRecommendations[0];
  if (best) {
    alerts.unshift({
      title: `AI recommends ${best.id}`,
      detail: `${best.reason}. Score ${best.score}/100 for the selected trip.`,
      level: "info",
      time: new Date(),
    });
  }
  renderAll();
}

toggleStream.addEventListener("click", () => {
  streamActive = !streamActive;
  toggleStream.querySelector("span").textContent = streamActive ? "||" : ">";
  toggleStream.setAttribute("aria-label", streamActive ? "Pause live sensor stream" : "Resume live sensor stream");
  toggleStream.setAttribute("title", streamActive ? "Pause live sensor stream" : "Resume live sensor stream");
});

randomize.addEventListener("click", simulateSensorEvent);
runAdvisor.addEventListener("click", runRecommendationFlow);
document.querySelector("#tripType").addEventListener("change", runRecommendationFlow);
document.querySelector("#destination").addEventListener("change", runRecommendationFlow);
document.querySelector("#waitTolerance").addEventListener("change", runRecommendationFlow);
document.querySelector("#storeNeed").addEventListener("change", runRecommendationFlow);
sosButton.addEventListener("click", () => {
  const selected = bays.find((bay) => bay.id === selectedBayId) || latestRecommendations[0];
  alerts.unshift({
    title: "SOS location shared",
    detail: `Mall security notified: Bloom Mall, Section ${selected?.section ?? "unknown"}, Bay ${selected?.id ?? "not selected"}.`,
    level: "critical",
    time: new Date(),
  });
  renderAlerts();
});
chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  handleChatSubmit(chatInput.value);
  chatInput.value = "";
});
document.querySelectorAll(".chat-suggestions button").forEach((button) => {
  button.addEventListener("click", () => handleChatSubmit(button.dataset.prompt));
});
menuButton.addEventListener("click", () => {
  const isOpen = navDrawer.classList.toggle("open");
  menuButton.setAttribute("aria-expanded", String(isOpen));
});
document.querySelectorAll(".nav-link").forEach((button) => {
  button.addEventListener("click", () => {
    setActivePage(button.dataset.page);
    navDrawer.classList.remove("open");
    menuButton.setAttribute("aria-expanded", "false");
  });
});
mapToggleButtons.forEach((button) => {
  button.addEventListener("click", () => {
    setMapMode(button.dataset.mapMode);
  });
});
speakToggle.disabled = false;
openMapsButton.addEventListener("click", () => {
  if (navigationTarget?.googleMapsUrl) {
    window.open(navigationTarget.googleMapsUrl, "_blank", "noopener");
  }
});
clearNavigationButton.addEventListener("click", () => {
  setNavigationTarget(null);
});
speakToggle.addEventListener("click", () => {
  voiceRepliesEnabled = !voiceRepliesEnabled;
  speakToggle.textContent = voiceRepliesEnabled ? "Voice replies on" : "Voice replies off";
  speakToggle.classList.toggle("active", voiceRepliesEnabled);
  if (!voiceRepliesEnabled && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
});
listenButton.addEventListener("click", () => {
  if (recognition) {
    recognition.start();
  }
});
stopSpeech.addEventListener("click", () => {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  installApp.disabled = false;
});

installApp.addEventListener("click", async () => {
  if (!deferredInstallPrompt) {
    addChatMessage("bot", "This app is ready as a PWA. If your browser supports install, use the browser install option from the address bar or menu.");
    return;
  }

  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {
      console.warn("Offline app caching is unavailable in this browser context.");
    });
  });
}

setInterval(() => {
  if (streamActive) {
    simulateSensorEvent();
  }
}, 4200);

recommendBays();
setMapMode(mapMode);
renderAll();
setupSpeechRecognition();
connectSensorGateway();

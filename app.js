const bays = Array.from({ length: 24 }, (_, index) => {
  const zone = index < 12 ? "A" : "B";
  const number = String((index % 12) + 1).padStart(2, "0");
  const seededStates = ["free", "occupied", "free", "reserved", "free", "occupied"];

  return {
    id: `${zone}-${number}`,
    sensorId: `S-${zone}${number}`,
    state: seededStates[index % seededStates.length],
    battery: 82 + (index % 8) * 2,
    signal: 72 + (index % 6) * 4,
    updatedAt: new Date(),
  };
});

const feed = [];
const alerts = [
  {
    title: "North entrance counter calibrated",
    detail: "Loop detector and camera count are aligned.",
    level: "info",
    time: new Date(),
  },
];

let streamActive = true;
let revenue = 1240;
let gatewayMode = "simulator";

const garageMap = document.querySelector("#garageMap");
const bayTemplate = document.querySelector("#bayTemplate");
const sensorFeed = document.querySelector("#sensorFeed");
const alertsList = document.querySelector("#alertsList");
const toggleStream = document.querySelector("#toggleStream");
const randomize = document.querySelector("#randomize");
const sensorUrl = new URLSearchParams(window.location.search).get("sensorUrl");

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
  };

  return labels[state];
}

function renderGarage() {
  garageMap.replaceChildren();

  bays.forEach((bay) => {
    const node = bayTemplate.content.firstElementChild.cloneNode(true);
    node.classList.add(bay.state);
    node.querySelector(".bay-id").textContent = bay.id;
    node.querySelector(".bay-state").textContent = readableState(bay.state);
    node.querySelector(".bay-sensor").textContent = `${bay.sensorId} | ${bay.signal}% signal`;
    node.setAttribute("aria-label", `${bay.id}, ${readableState(bay.state)}, sensor ${bay.sensorId}`);
    node.addEventListener("click", () => cycleBayState(bay.id));
    garageMap.append(node);
  });
}

function renderStats() {
  const occupied = bays.filter((bay) => bay.state === "occupied").length;
  const reserved = bays.filter((bay) => bay.state === "reserved").length;
  const faults = bays.filter((bay) => bay.state === "fault").length;
  const available = bays.length - occupied - reserved - faults;
  const occupancyRate = Math.round(((occupied + reserved) / bays.length) * 100);
  const healthyRate = Math.round(((bays.length - faults) / bays.length) * 100);

  document.querySelector("#occupancyRate").textContent = `${occupancyRate}%`;
  document.querySelector("#occupiedCount").textContent = `${occupied + reserved} of ${bays.length} bays occupied or reserved`;
  document.querySelector("#availableCount").textContent = available;
  document.querySelector("#availableTrend").textContent = available < 5 ? "Capacity is tight" : "Live feed active";
  document.querySelector("#sensorHealth").textContent = `${healthyRate}%`;
  document.querySelector("#offlineCount").textContent = faults ? `${faults} sensor${faults === 1 ? "" : "s"} need attention` : "No offline sensors";
  document.querySelector("#revenue").textContent = `RM ${revenue.toLocaleString("en-MY")}`;
  document.querySelector("#lastSync").textContent = `${gatewayMode} | ${formatTime(new Date())}`;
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

function render() {
  renderGarage();
  renderStats();
  renderFeed();
  renderAlerts();
}

function recordSensorEvent(bay, nextState) {
  const previous = bay.state;
  bay.state = nextState;
  bay.updatedAt = new Date();
  bay.signal = Math.max(18, Math.min(99, bay.signal + Math.round(Math.random() * 12 - 6)));
  bay.battery = Math.max(5, bay.battery - (Math.random() > 0.75 ? 1 : 0));

  feed.unshift({
    bayId: bay.id,
    sensorId: bay.sensorId,
    state: bay.state,
    battery: bay.battery,
    time: bay.updatedAt,
  });

  if (nextState === "occupied" && previous !== "occupied") {
    revenue += 4;
  }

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
  const nextState = order[(order.indexOf(bay.state) + 1) % order.length];
  recordSensorEvent(bay, nextState);
  render();
}

function simulateSensorEvent() {
  const bay = bays[Math.floor(Math.random() * bays.length)];
  const weightedStates = ["free", "free", "occupied", "occupied", "reserved", "fault"];
  const nextState = weightedStates[Math.floor(Math.random() * weightedStates.length)];
  recordSensorEvent(bay, nextState);
  render();
}

function applySensorPayload(payload) {
  const bay = bays.find((item) => item.id === payload.bayId || item.sensorId === payload.sensorId);

  if (!bay || !["free", "occupied", "reserved", "fault"].includes(payload.state)) {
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
  render();
}

function connectSensorGateway() {
  if (!sensorUrl) {
    return;
  }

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
    render();
  });
}

toggleStream.addEventListener("click", () => {
  streamActive = !streamActive;
  toggleStream.querySelector("span").textContent = streamActive ? "||" : ">";
  toggleStream.setAttribute("aria-label", streamActive ? "Pause live sensor stream" : "Resume live sensor stream");
  toggleStream.setAttribute("title", streamActive ? "Pause live sensor stream" : "Resume live sensor stream");
});

randomize.addEventListener("click", simulateSensorEvent);

setInterval(() => {
  if (streamActive) {
    simulateSensorEvent();
  }
}, 3200);

render();
connectSensorGateway();

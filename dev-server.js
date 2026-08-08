const http = require("http");
const fs = require("fs");
const path = require("path");

loadDotEnv(path.join(__dirname, ".env"));

const PORT = Number(process.env.PORT) || 5173;
const ROOT = __dirname;

const OPENAI_API_KEY = process.env.OPENAI_API_KEY || "";
const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";
const OPENAI_API_URL =
  process.env.OPENAI_API_URL || "https://api.openai.com/v1/chat/completions";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
};

const server = http.createServer(async (request, response) => {
  const requestUrl = new URL(
    request.url,
    `http://${request.headers.host || `localhost:${PORT}`}`
  );

  try {
    if (requestUrl.pathname === "/api/health") {
      return handleHealth(response);
    }

    if (requestUrl.pathname === "/api/chat") {
      return await handleChat(request, response);
    }

    if (requestUrl.pathname === "/api/decision") {
      return await handleDecision(request, response);
    }

    serveStatic(requestUrl, response);
  } catch (error) {
    console.error("Server error:", error);

    sendJson(response, 500, {
      ok: false,
      error: "Server error",
      detail:
        process.env.NODE_ENV === "development"
          ? error.message
          : "Unexpected server error.",
    });
  }
});

/* =========================================================
   HEALTH
========================================================= */

function handleHealth(response) {
  sendJson(response, 200, {
    ok: true,
    service: "BloomPark AI",
    aiConfigured: Boolean(OPENAI_API_KEY),
    model: OPENAI_MODEL,
    timestamp: new Date().toISOString(),
  });
}

/* =========================================================
   CHAT ENDPOINT
========================================================= */

async function handleChat(request, response) {
  if (request.method !== "POST") {
    return sendJson(response, 405, {
      ok: false,
      error: "Method not allowed",
    });
  }

  const body = await readJsonBody(request);

  const message = sanitizeString(body.message, 1200);

  if (!message) {
    return sendJson(response, 400, {
      ok: false,
      error: "Message is required",
    });
  }

  const context = sanitizeParkingContext(body.context);
  const decision = buildParkingDecision(context);

  /*
    Important:
    We generate a useful reply even without OpenAI.

    This means your hackathon demo does not completely break if:
    - API quota runs out
    - Wi-Fi dies
    - OpenAI request fails
    - .env is missing
  */
  const fallbackReply = buildFallbackReply(message, context, decision);

  if (!OPENAI_API_KEY) {
    return sendJson(response, 200, {
      ok: true,
      reply: fallbackReply,
      source: "decision-engine",
      aiUsed: false,
      decision,
    });
  }

  try {
    const reply = await callAiProvider({
      message,
      context,
      decision,
    });

    return sendJson(response, 200, {
      ok: true,
      reply,
      source: "parkbot-ai",
      aiUsed: true,
      decision,
    });
  } catch (error) {
    console.error("OpenAI request failed:", error.message);

    return sendJson(response, 200, {
      ok: true,
      reply: fallbackReply,
      source: "decision-engine-fallback",
      aiUsed: false,
      decision,
    });
  }
}

/* =========================================================
   DECISION ENDPOINT

   Useful for debugging and demonstrating to judges that
   BloomPark has an actual decision engine independent from
   the language model.

   POST:
   {
     "context": { ... }
   }
========================================================= */

async function handleDecision(request, response) {
  if (request.method !== "POST") {
    return sendJson(response, 405, {
      ok: false,
      error: "Method not allowed",
    });
  }

  const body = await readJsonBody(request);
  const context = sanitizeParkingContext(body.context);
  const decision = buildParkingDecision(context);

  sendJson(response, 200, {
    ok: true,
    decision,
  });
}

/* =========================================================
   PARKING DECISION ENGINE

   This is the important architectural layer.

   The language model does NOT decide whether a bay is
   occupied or magically predict fake sensor information.

   It receives the decision calculated here and explains it.
========================================================= */

function buildParkingDecision(context) {
  const recommendation = normalizeRecommendation(context.recommendation);
  const waitPrediction = normalizeWaitPrediction(context.waitPrediction);
  const selectedLocation = normalizeSelectedLocation(context.selectedLocation);

  const availability = context.liveAvailability || {};
  const alternatives = Array.isArray(context.mallAlternatives)
    ? context.mallAlternatives
    : [];

  const bays =
    context.mockData && Array.isArray(context.mockData.bays)
      ? context.mockData.bays
      : [];

  const selectedBay = selectedLocation?.bayId
    ? bays.find((bay) => bay.id === selectedLocation.bayId)
    : null;

  const bestAlternative = findBestMallAlternative(alternatives);

  const safety = evaluateSafety({
    selectedLocation,
    selectedBay,
  });

  const availabilityStatus = evaluateAvailability(availability);

  const action = determineMainAction({
    recommendation,
    waitPrediction,
    bestAlternative,
    availabilityStatus,
    safety,
  });

  return {
    generatedAt: new Date().toISOString(),

    recommendation,

    wait: waitPrediction,

    availability: {
      availableBays: safeNumber(availability.availableBays),
      occupiedBays: safeNumber(availability.occupiedBays),
      sensorFaults: safeNumber(availability.sensorFaults),
      status: availabilityStatus,
    },

    safety,

    alternativeMall: bestAlternative,

    action,

    confidence: calculateDecisionConfidence({
      recommendation,
      availability,
      safety,
    }),
  };
}

/* =========================================================
   AVAILABILITY
========================================================= */

function evaluateAvailability(availability) {
  const free = safeNumber(availability.availableBays);
  const occupied = safeNumber(availability.occupiedBays);

  const known = free + occupied;

  if (known <= 0) {
    return "unknown";
  }

  const freeRatio = free / known;

  if (free === 0) {
    return "full";
  }

  if (freeRatio <= 0.15) {
    return "very-limited";
  }

  if (freeRatio <= 0.35) {
    return "limited";
  }

  return "available";
}

/* =========================================================
   SAFETY
========================================================= */

function evaluateSafety({ selectedLocation, selectedBay }) {
  if (!selectedLocation && !selectedBay) {
    return {
      status: "unknown",
      message: "No parking bay is currently selected.",
    };
  }

  const restricted =
    Boolean(selectedLocation?.restricted) ||
    Boolean(selectedBay?.restricted) ||
    selectedBay?.state === "restricted";

  if (restricted) {
    return {
      status: "unsafe",
      reason: "restricted-or-emergency-lane",
      message:
        "The selected location is marked as restricted. Do not park here.",
    };
  }

  if (selectedBay?.state === "fault") {
    return {
      status: "warning",
      reason: "sensor-fault",
      message:
        "The selected bay has a sensor fault, so its live availability cannot be fully trusted.",
    };
  }

  if (selectedBay) {
    return {
      status: "safe",
      message: `${selectedBay.id} is not marked as a restricted or emergency lane.`,
    };
  }

  return {
    status: "safe",
    message: "The selected location is not marked as restricted.",
  };
}

/* =========================================================
   CROSS-MALL REDIRECTION
========================================================= */

function findBestMallAlternative(alternatives) {
  if (!Array.isArray(alternatives) || alternatives.length === 0) {
    return null;
  }

  const valid = alternatives
    .map((mall) => ({
      name: sanitizeString(mall.name, 100),
      score: safeNumber(mall.score),
      travelMinutes: safeNumber(mall.travelMinutes),
      occupancyPercent: clamp(
        safeNumber(mall.occupancyPercent),
        0,
        100
      ),
      hasRequestedStore: Boolean(mall.hasRequestedStore),
    }))
    .filter((mall) => mall.name);

  if (!valid.length) {
    return null;
  }

  /*
    Prefer a mall that:
    1. Has the store the user needs
    2. Has lower occupancy
    3. Already received a strong frontend ranking
    4. Is reasonably close
  */
  valid.sort((a, b) => {
    if (a.hasRequestedStore !== b.hasRequestedStore) {
      return Number(b.hasRequestedStore) - Number(a.hasRequestedStore);
    }

    if (a.occupancyPercent !== b.occupancyPercent) {
      return a.occupancyPercent - b.occupancyPercent;
    }

    if (a.score !== b.score) {
      return b.score - a.score;
    }

    return a.travelMinutes - b.travelMinutes;
  });

  return valid[0];
}

/* =========================================================
   PRIMARY ACTION
========================================================= */

function determineMainAction({
  recommendation,
  waitPrediction,
  bestAlternative,
  availabilityStatus,
  safety,
}) {
  if (safety.status === "unsafe") {
    return {
      type: "move-immediately",
      priority: "critical",
      message:
        "Move away from the restricted or emergency lane before continuing the parking search.",
    };
  }

  if (
    availabilityStatus === "available" ||
    availabilityStatus === "limited"
  ) {
    if (recommendation) {
      return {
        type: "park",
        priority: "normal",
        bayId: recommendation.bayId,
        message: `Proceed to ${recommendation.bayId}.`,
      };
    }

    return {
      type: "search-current-mall",
      priority: "normal",
      message: "Parking is still available in the current mall.",
    };
  }

  if (waitPrediction?.shouldWait === true) {
    return {
      type: "wait",
      priority: "normal",
      minutes: waitPrediction.minutes,
      message: `Waiting is reasonable. Estimated wait is about ${waitPrediction.minutes} minutes.`,
    };
  }

  if (bestAlternative?.hasRequestedStore) {
    return {
      type: "redirect",
      priority: "normal",
      mall: bestAlternative.name,
      travelMinutes: bestAlternative.travelMinutes,
      message: `Consider ${bestAlternative.name}, which has the requested store and better parking availability.`,
    };
  }

  if (availabilityStatus === "full") {
    return {
      type: "leave",
      priority: "normal",
      message:
        "The current parking area is full and waiting is not currently recommended.",
    };
  }

  return {
    type: "review",
    priority: "normal",
    message:
      "Review the current parking availability before making a decision.",
  };
}

/* =========================================================
   CONFIDENCE

   Not ML confidence.

   This represents how complete/reliable the input data is.
========================================================= */

function calculateDecisionConfidence({
  recommendation,
  availability,
  safety,
}) {
  let score = 40;

  if (recommendation?.bayId) {
    score += 20;
  }

  if (
    Number.isFinite(Number(availability.availableBays)) &&
    Number.isFinite(Number(availability.occupiedBays))
  ) {
    score += 20;
  }

  if (safeNumber(availability.sensorFaults) === 0) {
    score += 10;
  }

  if (safety.status !== "unknown") {
    score += 10;
  }

  return clamp(score, 0, 100);
}

/* =========================================================
   AI PROVIDER
========================================================= */

async function callAiProvider({
  message,
  context,
  decision,
}) {
  const systemPrompt = `
You are ParkBot, the conversational AI layer for BloomPark AI.

BloomPark sits ON TOP OF existing mall parking infrastructure such as:
- ANPR or ticketless parking systems
- Parking Guidance Systems
- parking bay sensors
- mall store directories
- historical parking-duration data

BloomPark does not replace those systems.

Your job is to help drivers make decisions from the structured parking data supplied by the application.

CORE PRODUCT PURPOSES:

1. PERSONALIZED PARKING
Recommend the right parking bay for the user's trip instead of simply choosing the nearest bay.

Relevant factors may include:
- walking distance
- preferred entrance
- elevator proximity
- wheelchair/PWD accessibility
- elderly passengers
- family needs
- bulky shopping
- EV charging
- covered parking
- nearby congestion

2. WAIT PREDICTION
Help the driver decide whether waiting for a parking space is worthwhile.

3. CROSS-MALL REDIRECTION
If the current mall is too full, suggest another mall when it:
- has the requested store
- has better parking availability
- has a reasonable travel time

4. SAFETY
Warn users about:
- restricted bays
- emergency lanes
- sensor faults

For emergencies, tell the user to use BloomPark's SOS feature and contact mall security or emergency services when necessary.

STRICT DATA RULES:

- Treat the supplied application data as the source of truth.
- Never invent a parking bay.
- Never invent a mall.
- Never invent a sensor reading.
- Never claim that mock/demo information is real-world live data.
- If information is unavailable, say that it is unavailable.
- Do not override the deterministic BloomPark decision object unless you clearly explain why.
- Do not claim the recommendation score is an ML probability.
- Do not claim the wait estimate is guaranteed.
- The current prototype uses simulated/mock parking data.
- If parkingContext.currentNavigation exists, keep the reply anchored to that chosen destination and tell the user to go there.
- When a destination is already selected, mention that Google Maps directions are available in the app if relevant.

RESPONSE STYLE:

- Be concise.
- Be conversational.
- Give the recommended action first.
- Mention specific bay IDs when available.
- Mention walking distance when useful.
- Mention accessibility/entrance/elevator benefits when relevant.
- When recommending another mall, explain why.
- Avoid technical jargon unless the user asks.
- Usually answer in 2-5 short sentences.
  `.trim();

  const payload = {
    model: OPENAI_MODEL,

    messages: [
      {
        role: "system",
        content: systemPrompt,
      },
      {
        role: "user",
        content: JSON.stringify({
          userMessage: message,

          /*
            Give the AI the already-calculated conclusion first.
          */
          bloomParkDecision: decision,

          /*
            Supporting context lets it answer follow-up questions
            such as "why that bay?" or "which sensor is faulty?"
          */
          parkingContext: context,
        }),
      },
    ],

    temperature: 0.2,
  };

  const providerResponse = await fetch(OPENAI_API_URL, {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_API_KEY}`,
    },

    body: JSON.stringify(payload),
  });

  if (!providerResponse.ok) {
    const errorText = await providerResponse.text();

    throw new Error(
      `OpenAI API ${providerResponse.status}: ${errorText.slice(0, 400)}`
    );
  }

  const data = await providerResponse.json();

  const reply =
    data.choices?.[0]?.message?.content?.trim();

  if (!reply) {
    throw new Error("OpenAI returned an empty response.");
  }

  return reply;
}

/* =========================================================
   OFFLINE / API FAILURE PARKBOT

   This keeps your demo alive without AI connectivity.
========================================================= */

function buildFallbackReply(message, context, decision) {
  const lower = message.toLowerCase();
  const navigation = normalizeNavigationTarget(context.currentNavigation);

  if (
    lower.includes("sos") ||
    lower.includes("emergency") ||
    lower.includes("help")
  ) {
    const location = context.selectedLocation;

    if (location?.bayId) {
      return `SOS location: ${location.mall || "Bloom Mall"}, Section ${
        location.section || "unknown"
      }, Bay ${location.bayId}. Use the SOS button to share this location and contact mall security or emergency services if needed.`;
    }

    return "Use the SOS button to contact mall security or emergency services. Select your parking bay first if possible so BloomPark can include your location.";
  }

  if (
    lower.includes("safe") ||
    lower.includes("restricted") ||
    lower.includes("fire lane") ||
    lower.includes("emergency lane")
  ) {
    return decision.safety.message;
  }

  if (
    lower.includes("wait") ||
    lower.includes("full") ||
    lower.includes("leave")
  ) {
    if (decision.action.type === "wait") {
      return `Waiting looks reasonable. BloomPark estimates about ${decision.action.minutes} minutes before availability improves. This is a heuristic estimate based on the current parking data, not a guarantee.`;
    }

    if (decision.action.type === "redirect") {
      return `I would go to ${decision.action.mall} instead. It has the requested store and currently looks like the better parking option, about ${decision.action.travelMinutes} minutes away in the demo data.`;
    }

    return decision.action.message;
  }

  if (navigation) {
    const mapsNote = navigation.googleMapsUrl
      ? "Google Maps directions are ready in the app."
      : "Directions are ready in the app.";

    return `Go to ${navigation.name}. It is ${navigation.freeBays} of ${navigation.totalBays} bays free, ${navigation.occupancy}% occupied, and about ${navigation.travelMinutes} minutes away. ${mapsNote}`;
  }

  if (
    lower.includes("mall") ||
    lower.includes("another") ||
    lower.includes("watsons") ||
    lower.includes("guardian") ||
    lower.includes("uniqlo")
  ) {
    const mall = decision.alternativeMall;

    if (mall) {
      return `${mall.name} is currently the strongest alternative. ${
        mall.hasRequestedStore
          ? "It has the requested store"
          : "The requested store is not listed there"
      }, parking is ${mall.occupancyPercent}% occupied, and the estimated drive is ${mall.travelMinutes} minutes in the demo data.`;
    }
  }

  if (decision.recommendation) {
    const recommendation = decision.recommendation;

    let reply = `I recommend ${recommendation.bayId}`;

    if (recommendation.walkMeters) {
      reply += `, about ${recommendation.walkMeters}m from the destination`;
    }

    if (recommendation.reason) {
      reply += `. It ranks well because it is ${recommendation.reason}`;
    }

    reply += ".";

    return reply;
  }

  return decision.action.message;
}

/* =========================================================
   DATA SANITIZATION
========================================================= */

function sanitizeParkingContext(rawContext) {
  if (!rawContext || typeof rawContext !== "object") {
    return {};
  }

  const context = {};

  if (rawContext.preferences && typeof rawContext.preferences === "object") {
    context.preferences = {
      tripType: sanitizeString(rawContext.preferences.tripType, 60),
      destination: sanitizeString(rawContext.preferences.destination, 100),
      waitTolerance: clamp(
        safeNumber(rawContext.preferences.waitTolerance),
        0,
        120
      ),
      storeNeed: sanitizeString(rawContext.preferences.storeNeed, 100),
    };
  }

  context.recommendation = normalizeRecommendation(
    rawContext.recommendation
  );

  context.waitPrediction = normalizeWaitPrediction(
    rawContext.waitPrediction
  );

  context.selectedLocation = normalizeSelectedLocation(
    rawContext.selectedLocation
  );

  context.currentNavigation = normalizeNavigationTarget(
    rawContext.currentNavigation
  );

  if (
    rawContext.liveAvailability &&
    typeof rawContext.liveAvailability === "object"
  ) {
    context.liveAvailability = {
      availableBays: clamp(
        safeNumber(rawContext.liveAvailability.availableBays),
        0,
        100000
      ),
      occupiedBays: clamp(
        safeNumber(rawContext.liveAvailability.occupiedBays),
        0,
        100000
      ),
      sensorFaults: clamp(
        safeNumber(rawContext.liveAvailability.sensorFaults),
        0,
        100000
      ),
    };
  } else {
    context.liveAvailability = {
      availableBays: 0,
      occupiedBays: 0,
      sensorFaults: 0,
    };
  }

  context.mallAlternatives = Array.isArray(rawContext.mallAlternatives)
    ? rawContext.mallAlternatives.slice(0, 20).map((mall) => ({
        name: sanitizeString(mall?.name, 100),
        score: clamp(safeNumber(mall?.score), 0, 100),
        travelMinutes: clamp(
          safeNumber(mall?.travelMinutes),
          0,
          600
        ),
        occupancyPercent: clamp(
          safeNumber(mall?.occupancyPercent),
          0,
          100
        ),
        hasRequestedStore: Boolean(mall?.hasRequestedStore),
      }))
    : [];

  context.mockData = sanitizeMockData(rawContext.mockData);

  return context;
}

function sanitizeMockData(mockData) {
  if (!mockData || typeof mockData !== "object") {
    return {
      sections: [],
      bays: [],
      malls: [],
      destinations: {},
      sectionHistory: {},
    };
  }

  return {
    sections: Array.isArray(mockData.sections)
      ? mockData.sections.slice(0, 50)
      : [],

    bays: Array.isArray(mockData.bays)
      ? mockData.bays.slice(0, 500).map(sanitizeBay)
      : [],

    malls: Array.isArray(mockData.malls)
      ? mockData.malls.slice(0, 50)
      : [],

    destinations:
      mockData.destinations &&
      typeof mockData.destinations === "object"
        ? mockData.destinations
        : {},

    sectionHistory:
      mockData.sectionHistory &&
      typeof mockData.sectionHistory === "object"
        ? mockData.sectionHistory
        : {},
  };
}

function sanitizeBay(bay) {
  if (!bay || typeof bay !== "object") {
    return {};
  }

  const allowedStates = new Set([
    "free",
    "occupied",
    "reserved",
    "fault",
    "restricted",
  ]);

  return {
    id: sanitizeString(bay.id, 40),

    section: sanitizeString(bay.section, 20),

    state: allowedStates.has(bay.state)
      ? bay.state
      : "unknown",

    entrance: sanitizeString(bay.entrance, 60),

    elevator: sanitizeString(bay.elevator, 60),

    walkMeters: clamp(
      safeNumber(bay.walkMeters),
      0,
      10000
    ),

    accessible: Boolean(bay.accessible),

    evCharger: Boolean(bay.evCharger),

    covered: Boolean(bay.covered),

    restricted: Boolean(bay.restricted),

    sensorId: sanitizeString(bay.sensorId, 100),

    battery: clamp(
      safeNumber(bay.battery),
      0,
      100
    ),

    signal: clamp(
      safeNumber(bay.signal),
      0,
      100
    ),

    currentDurationMinutes: clamp(
      safeNumber(bay.currentDurationMinutes),
      0,
      100000
    ),
  };
}

function normalizeRecommendation(recommendation) {
  if (!recommendation || typeof recommendation !== "object") {
    return null;
  }

  const bayId = sanitizeString(recommendation.bayId, 40);

  if (!bayId) {
    return null;
  }

  return {
    bayId,

    score: clamp(
      safeNumber(recommendation.score),
      0,
      100
    ),

    reason: sanitizeString(
      recommendation.reason,
      300
    ),

    walkMeters: clamp(
      safeNumber(recommendation.walkMeters),
      0,
      10000
    ),

    entrance: sanitizeString(
      recommendation.entrance,
      60
    ),

    elevator: sanitizeString(
      recommendation.elevator,
      60
    ),

    accessible: Boolean(
      recommendation.accessible
    ),

    evCharger: Boolean(
      recommendation.evCharger
    ),

    covered: Boolean(
      recommendation.covered
    ),
  };
}

function normalizeWaitPrediction(wait) {
  if (!wait || typeof wait !== "object") {
    return null;
  }

  return {
    section: sanitizeString(wait.section, 20),

    minutes: clamp(
      safeNumber(wait.minutes),
      0,
      300
    ),

    shouldWait: Boolean(wait.shouldWait),

    message: sanitizeString(wait.message, 500),
  };
}

function normalizeSelectedLocation(location) {
  if (!location || typeof location !== "object") {
    return null;
  }

  return {
    mall: sanitizeString(location.mall, 100),

    section: sanitizeString(location.section, 20),

    bayId: sanitizeString(location.bayId, 40),

    restricted: Boolean(location.restricted),
  };
}

function normalizeNavigationTarget(target) {
  if (!target || typeof target !== "object") {
    return null;
  }

  const googleMapsUrl = sanitizeString(target.googleMapsUrl, 500);

  return {
    name: sanitizeString(target.name, 100),
    reason: sanitizeString(target.reason, 160),
    travelMinutes: clamp(
      safeNumber(target.travelMinutes),
      0,
      600
    ),
    freeBays: clamp(
      safeNumber(target.freeBays),
      0,
      100000
    ),
    totalBays: clamp(
      safeNumber(target.totalBays),
      0,
      100000
    ),
    occupancy: clamp(
      safeNumber(target.occupancy),
      0,
      100
    ),
    status: sanitizeString(target.status, 30),
    googleMapsUrl: googleMapsUrl.startsWith("http")
      ? googleMapsUrl
      : "",
  };
}

/* =========================================================
   HTTP HELPERS
========================================================= */

function serveStatic(requestUrl, response) {
  const requestedPath =
    requestUrl.pathname === "/"
      ? "/index.html"
      : requestUrl.pathname;

  let decodedPath;

  try {
    decodedPath = decodeURIComponent(requestedPath);
  } catch {
    response.writeHead(400);
    response.end("Bad request");
    return;
  }

  const relativePath = decodedPath.replace(/^\/+/, "");
  const filePath = path.resolve(ROOT, relativePath);

  /*
    Prevent:
    /../../something
  */
  if (
    filePath !== ROOT &&
    !filePath.startsWith(`${ROOT}${path.sep}`)
  ) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  fs.stat(filePath, (statError, stats) => {
    if (statError || !stats.isFile()) {
      response.writeHead(404, {
        "Content-Type": "text/plain; charset=utf-8",
      });

      response.end("Not found");
      return;
    }

    fs.readFile(filePath, (readError, data) => {
      if (readError) {
        response.writeHead(500);
        response.end("Could not read file");
        return;
      }

      const extension =
        path.extname(filePath).toLowerCase();

      response.writeHead(200, {
        "Content-Type":
          MIME_TYPES[extension] ||
          "application/octet-stream",

        "Cache-Control": "no-store",
      });

      response.end(data);
    });
  });
}

function readJsonBody(request) {
  return new Promise((resolve, reject) => {
    let raw = "";

    request.setEncoding("utf8");

    request.on("data", (chunk) => {
      raw += chunk;

      if (raw.length > 250_000) {
        reject(
          new Error("Request body too large")
        );

        request.destroy();
      }
    });

    request.on("end", () => {
      if (!raw) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(
          new Error("Invalid JSON body")
        );
      }
    });

    request.on("error", reject);
  });
}

function sendJson(response, status, payload) {
  if (response.headersSent) {
    return;
  }

  response.writeHead(status, {
    "Content-Type":
      "application/json; charset=utf-8",

    "Cache-Control": "no-store",

    "Access-Control-Allow-Origin": "*",
  });

  response.end(JSON.stringify(payload));
}

/* =========================================================
   GENERAL HELPERS
========================================================= */

function sanitizeString(value, maxLength = 500) {
  if (value === null || value === undefined) {
    return "";
  }

  return String(value)
    .replace(/\0/g, "")
    .trim()
    .slice(0, maxLength);
}

function safeNumber(value) {
  const number = Number(value);

  return Number.isFinite(number)
    ? number
    : 0;
}

function clamp(value, minimum, maximum) {
  return Math.min(
    maximum,
    Math.max(minimum, value)
  );
}

/* =========================================================
   ENV LOADER
========================================================= */

function loadDotEnv(filePath) {
  if (!fs.existsSync(filePath)) {
    return;
  }

  const lines = fs
    .readFileSync(filePath, "utf8")
    .split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();

    if (
      !trimmed ||
      trimmed.startsWith("#")
    ) {
      continue;
    }

    const separator =
      trimmed.indexOf("=");

    if (separator === -1) {
      continue;
    }

    const key = trimmed
      .slice(0, separator)
      .trim();

    let value = trimmed
      .slice(separator + 1)
      .trim();

    if (
      (value.startsWith('"') &&
        value.endsWith('"')) ||
      (value.startsWith("'") &&
        value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (
      key &&
      process.env[key] === undefined
    ) {
      process.env[key] = value;
    }
  }
}

/* =========================================================
   START SERVER
========================================================= */

server.listen(PORT, () => {
  console.log("");
  console.log("🌸 BloomPark AI");
  console.log(
    `   App: http://localhost:${PORT}`
  );

  console.log(
    `   AI: ${
      OPENAI_API_KEY
        ? `configured (${OPENAI_MODEL})`
        : "not configured — deterministic fallback enabled"
    }`
  );

  console.log(
    "   Decision engine: enabled"
  );

  console.log("");
});

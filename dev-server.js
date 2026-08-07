const http = require("http");
const fs = require("fs");
const path = require("path");

loadDotEnv(path.join(__dirname, ".env"));

const port = Number(process.env.PORT) || 5173;
const root = __dirname;
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
};

const server = http.createServer(async (request, response) => {
  const requestUrl = new URL(request.url, `http://localhost:${port}`);

  try {
    if (requestUrl.pathname === "/api/health") {
      sendJson(response, 200, {
        ok: true,
        aiConfigured: Boolean(process.env.OPENAI_API_KEY),
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      });
      return;
    }

    if (requestUrl.pathname === "/api/chat") {
      await handleChat(request, response);
      return;
    }

    serveStatic(requestUrl, response);
  } catch (error) {
    sendJson(response, 500, {
      error: "Server error",
      detail: error.message,
    });
  }
});

async function handleChat(request, response) {
  if (request.method !== "POST") {
    sendJson(response, 405, { error: "Method not allowed" });
    return;
  }

  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    sendJson(response, 503, {
      error: "AI backend is not configured",
      fallback: true,
    });
    return;
  }

  const body = await readJsonBody(request);
  const message = String(body.message || "").trim();

  if (!message) {
    sendJson(response, 400, { error: "Message is required" });
    return;
  }

  const reply = await callAiProvider({
    apiKey,
    message,
    context: body.context || {},
  });

  sendJson(response, 200, { reply });
}

async function callAiProvider({ apiKey, message, context }) {
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const endpoint = process.env.OPENAI_API_URL || "https://api.openai.com/v1/chat/completions";
  const systemPrompt = [
    "You are ParkBot, the assistant for BloomPark AI smart parking.",
    "You are the main attraction of the app, so answer like an interactive parking concierge.",
    "Browse and reason over the provided mockData, bay list, mall list, section summaries, sensors, and recommendations.",
    "Give concise, practical parking guidance with specific bay IDs, section names, walking distance, sensor status, and mall names when relevant.",
    "Use the provided app context as the source of truth and say when data is only mocked.",
    "If asked for emergencies, tell the user to use the SOS button and include the selected parking location.",
    "Do not invent real mall data beyond the provided context.",
  ].join(" ");

  const providerResponse = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: JSON.stringify({
            userMessage: message,
            appContext: context,
          }),
        },
      ],
      temperature: 0.3,
    }),
  });

  if (!providerResponse.ok) {
    const errorText = await providerResponse.text();
    throw new Error(`AI provider failed: ${providerResponse.status} ${errorText.slice(0, 200)}`);
  }

  const data = await providerResponse.json();
  return data.choices?.[0]?.message?.content?.trim() || "I could not generate a response right now.";
}

function serveStatic(requestUrl, response) {
  const cleanPath = requestUrl.pathname === "/" ? "/index.html" : requestUrl.pathname;
  const filePath = path.normalize(path.join(root, decodeURIComponent(cleanPath)));

  if (!filePath.startsWith(root)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      response.writeHead(404);
      response.end("Not found");
      return;
    }

    response.writeHead(200, {
      "Content-Type": types[path.extname(filePath)] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    response.end(data);
  });
}

function readJsonBody(request) {
  return new Promise((resolve, reject) => {
    let raw = "";

    request.on("data", (chunk) => {
      raw += chunk;

      if (raw.length > 100_000) {
        request.destroy();
        reject(new Error("Request body too large"));
      }
    });

    request.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
  });
}

function sendJson(response, status, payload) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(JSON.stringify(payload));
}

function loadDotEnv(filePath) {
  if (!fs.existsSync(filePath)) return;

  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);

  lines.forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;

    const separator = trimmed.indexOf("=");
    if (separator === -1) return;

    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim().replace(/^["']|["']$/g, "");
    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  });
}

server.listen(port, () => {
  console.log(`BloomPark AI running at http://localhost:${port}`);
  console.log(`AI backend: ${process.env.OPENAI_API_KEY ? "configured" : "not configured, using browser fallback"}`);
});

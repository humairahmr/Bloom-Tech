# BloomPark AI

AI-powered smart parking prototype that integrates with existing mall parking
systems instead of replacing them.

The current app is minimalist and chatbot-first: ParkBot is the main interaction
surface. Users ask questions naturally, and ParkBot searches the mock parking,
sensor, store, safety, and mall data before updating the app.

Existing systems answer "Where can I park?" BloomPark AI answers:

- Which parking bay is best for this user?
- Is waiting worthwhile?
- Is another nearby mall a better option?
- Is the selected bay safe, or near an emergency lane?

Open `index.html` in a browser for a quick preview. For the installable app
version, serve the folder locally and open the localhost URL:

```text
node dev-server.js
```

Then visit:

```text
http://localhost:5173
```

The prototype uses mocked APIs for ANPR, ticketless entry, Parking Guidance
System occupancy, mall directories, historical parking duration, and live
parking sensors.

## Backend Setup

The app now includes a small Node backend in `dev-server.js`. It serves the app
and exposes:

- `GET /api/health`
- `POST /api/chat`

Create a `.env` file from `.env.example`:

```text
PORT=5173
OPENAI_API_KEY=your-api-key-here
OPENAI_MODEL=gpt-4o-mini
```

Then start the backend:

```text
npm start
```

You can also run `node dev-server.js` directly.

The browser app calls `/api/chat`. The API key stays on the backend and is not
sent to the browser.

## Prototype Features

- Ranked AI parking bay recommendations for elderly passengers, wheelchair/PWD
  users, families, bulky shopping, quick errands, EV charging, and general
  shopping.
- Weighted scoring based on walking distance, preferred entrance, elevator
  proximity, accessibility, EV charging, covered parking, and crowding nearby.
- Predictive wait decision that estimates when a full section may free up.
- Multi-mall recommendation using store availability, parking occupancy, and
  travel time.
- Safety layer with emergency lane warnings and one-tap SOS location sharing.
- Live sensor stream simulation with optional WebSocket gateway integration.
- PWA app metadata, offline cache, and install prompt support.
- ParkBot chatbot for user interaction with the recommendation engine.
- ParkBot voice replies and browser microphone input when supported.
- Harmonious Sarawak-inspired warm gold, charcoal, and muted red visual theme.
- Hamburger menu with a separate mall availability page.

## ParkBot Examples

Try asking:

- `Find accessible parking near Watsons`
- `Show free covered bays in Section B`
- `Which sensors have low signal or faults?`
- `Which mall has Watsons and the easiest parking?`
- `Is bay B-11 safe?`
- `I need EV charging`
- `Should I wait or go to another mall?`
- `Is my parking bay safe?`
- `Send SOS with my parking location`

## Voice Chat

ParkBot can speak its replies using the browser's built-in speech synthesis.
Use these buttons in the chatbot panel:

- `Voice replies on/off` controls spoken responses.
- `Use microphone` lets you speak your question if your browser supports speech
  recognition.
- `Stop voice` stops the current spoken response.

Chrome and Edge usually support these browser voice APIs best.

## API Key

Put your API key in a backend `.env` file:

```text
OPENAI_API_KEY=your-api-key-here
```

Do not put real API keys in `config.js`, `app.js`, or any frontend file. The
frontend only needs this browser-safe setting:

```js
window.BLOOMPARK_CONFIG = {
  AI_API_ENDPOINT: "/api/chat"
};
```

## Sensor Gateway

To connect a real sensor gateway, open the page with a WebSocket URL:

```text
index.html?sensorUrl=ws://localhost:8080/sensors
```

Expected sensor payload:

```json
{
  "bayId": "A-01",
  "sensorId": "S-A01",
  "state": "occupied",
  "battery": 92,
  "signal": 88
}
```

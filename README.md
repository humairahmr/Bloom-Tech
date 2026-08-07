# BloomPark AI

AI-powered smart parking prototype that integrates with existing mall parking
systems instead of replacing them.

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

## ParkBot Examples

Try asking:

- `Find accessible parking near Watsons`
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

For local demos only, put a temporary API key in `config.js`:

```js
window.BLOOMPARK_CONFIG = {
  AI_API_KEY: "paste-demo-key-here",
  AI_API_ENDPOINT: ""
};
```

Important: any key inside `config.js` is visible to users because this is a
frontend app. For a real deployment, keep the API key on a backend server and
let the browser call your backend instead.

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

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

## ParkBot Examples

Try asking:

- `Find accessible parking near Watsons`
- `I need EV charging`
- `Should I wait or go to another mall?`
- `Is my parking bay safe?`
- `Send SOS with my parking location`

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

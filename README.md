# Bloom Tech

Smart parking management system prototype for connected parking bay sensors.

Open `index.html` in a browser to run the dashboard. It includes a simulated
sensor stream, live occupancy map, sensor health metrics, revenue estimate, and
operations alerts. Click any bay to manually cycle its sensor state.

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

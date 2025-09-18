// ebike-multi-simulator.js
require("dotenv").config();
const mqtt = require("mqtt");

// MQTT broker (replace with your broker address)
const brokerUrl = process.env.LOCAL_BROKER_URL || "mqtt://localhost:1883";

// Bike states container
let bikes = {};

// Helper: random GPS movement
function randomMove(bike) {
  bike.lat += (Math.random() - 0.5) * 0.0002;
  bike.long += (Math.random() - 0.5) * 0.0002;
}

// Simulate a single bike
function simulateEbike(id) {
  const telemetryTopic = `ebike/${id}/telemetry`;
  const commandTopic = `ebike/${id}/command`;

  let bike = {
    id,
    status: "lock",
    battery: 100,
    voltage: 48.0,
    lat: 6.9271 + id * 0.001,
    long: 79.8612 + id * 0.001,
  };
  bikes[id] = bike;

  // Connect to MQTT broker
  const MQTT_URL = process.env.MQTT_URL;
  const MQTT_USER = process.env.MQTT_USER;
  const MQTT_PASS = process.env.MQTT_PASS;
  const client = mqtt.connect(MQTT_URL, {
    username: MQTT_USER,
    password: MQTT_PASS,
    keepalive: parseInt(process.env.MQTT_KEEPALIVE) || 30,
    reconnectPeriod: parseInt(process.env.MQTT_RECONNECT_PERIOD) || 2000,
  });

  client.on("connect", () => {
    console.log(`✅ Bike ${id} connected to MQTT broker`);

    // Subscribe to its own command topic
    client.subscribe(commandTopic, (err) => {
      if (err)
        console.error(`❌ Bike ${id} failed to subscribe to ${commandTopic}`);
      else console.log(`📩 Bike ${id} subscribed to ${commandTopic}`);
    });

    // Publish telemetry every 5s
    setInterval(() => {
      if (bike.status === "ride") {
        randomMove(bike);
        bike.battery = Math.max(0, bike.battery - 0.02);
        bike.voltage = 48 * (bike.battery / 100);
      }

      const payload = {
        id: bike.id,
        status: bike.status,
        battery: bike.battery.toFixed(2),
        voltage: bike.voltage.toFixed(2),
        timestamp: new Date().toISOString(),
        lat: bike.lat.toFixed(6),
        long: bike.long.toFixed(6),
      };

      client.publish(telemetryTopic, JSON.stringify(payload));
      console.log(`📡 Bike ${id} sent:`, payload);
    }, 10000);
  });

  // Handle incoming commands
  client.on("message", (topic, message) => {
    if (topic === commandTopic) {
      try {
        const cmd = JSON.parse(message.toString());
        if (cmd.command) {
          bike.status = cmd.command;
          console.log(`⚡ Bike ${bike.id} set status to: ${bike.status}`);
        }
      } catch (e) {
        console.error("❌ Invalid command message:", message.toString());
      }
    }
  });
}

// Start simulation for 5 bikes
for (let i = 1; i <= 1; i++) {
  simulateEbike(i);
}

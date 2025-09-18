require("dotenv").config();
const mqtt = require("mqtt");
const fs = require("fs");
const path = require("path");

// ===== AWS IoT Config =====
// Get these values from your AWS IoT Console
const ENDPOINT = process.env.AWS_IOT_ENDPOINT; // e.g. a3k7odshaiipe8-ats.iot.us-east-1.amazonaws.com
const CLIENT_ID_PREFIX = "BIKE00"; // Each bike will append its ID
const PORT = 8883;

// TLS certificates (downloaded from AWS IoT Core)
const KEY = fs.readFileSync(path.resolve(__dirname, "certs/private.key"));
const CERT = fs.readFileSync(path.resolve(__dirname, "certs/cert.crt"));
const CA = fs.readFileSync(path.resolve(__dirname, "certs/AmazonRootCA1.pem"));

// ===== Bike States =====
let bikes = {};

function randomMove(bike) {
  bike.lat += (Math.random() - 0.5) * 0.0002;
  bike.long += (Math.random() - 0.5) * 0.0002;
}

function simulateEbike(id) {
  const telemetryTopic = `ebike/${id}/telemetry`;
  const commandTopic = `ebike/${id}/command`;

  let bike = {
    id,
    status: "locked",
    battery: 100,
    voltage: 48.0,
    lat: 6.9271 + id * 0.001,
    long: 79.8612 + id * 0.001
  };
  bikes[id] = bike;

  // Build connection options for this bike
  const options = {
    clientId: `${CLIENT_ID_PREFIX}${id}`,
    host: ENDPOINT,
    port: PORT,
    protocol: "mqtts",
    key: KEY,
    cert: CERT,
    ca: CA,
    rejectUnauthorized: true,
    keepalive: 30,
    reconnectPeriod: 2000
  };

  // Connect to AWS IoT
  const client = mqtt.connect(options);

  client.on("connect", () => {
    console.log(`✅ Bike ${id} connected to AWS IoT`);

    // Subscribe to command topic
    client.subscribe(commandTopic, (err) => {
      if (err) console.error(`❌ Bike ${id} failed to subscribe`);
      else console.log(`📩 Bike ${id} subscribed to ${commandTopic}`);
    });

    // Publish telemetry every 10s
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
        long: bike.long.toFixed(6)
      };

      client.publish(telemetryTopic, JSON.stringify(payload));
      console.log(`📡 Bike ${id} sent:`, payload, telemetryTopic);
    }, 10000);
  });

  client.on("message", (topic, message) => {
    console.log("asdasd", topic,message.toString());
    
    if (topic === commandTopic) {
      try {
        const cmd = JSON.parse(message.toString());
        if (cmd.status) {
          bike.status = cmd.status;
          console.log(`⚡ Bike ${bike.id} set status to: ${bike.status}`);
        }
      } catch (e) {
        console.error("❌ Invalid command:", message.toString());
      }
    }
  });

  client.on("error", (err) => {
    console.error(`❌ Bike ${id} connection error:`, err);
  });
}

// Start simulation for 5 bikes
for (let i = 1; i <= 1; i++) {
  simulateEbike(i);
}

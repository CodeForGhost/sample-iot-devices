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
    status: "UNLOCKED", // match "lock_status" in your format
    battery: 88,
    voltage: 37.35,
    lat: 7.0581373, // starting lat
    long: 79.54382035 // starting long
  };
  bikes[id] = bike;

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

  const client = mqtt.connect(options);

  client.on("connect", () => {
    console.log(`✅ Bike ${id} connected to AWS IoT`);

    client.subscribe(commandTopic, (err) => {
      if (err) console.error(`❌ Bike ${id} failed to subscribe`);
      else console.log(`📩 Bike ${id} subscribed to ${commandTopic}`);
    });

    setInterval(() => {
      if (bike.status === "UNLOCKED") {
        randomMove(bike);
        bike.battery = Math.max(0, bike.battery - 0.02);
        bike.voltage = 48 * (bike.battery / 100);
      }

      const now = new Date();
      const dateStr = now.toISOString().slice(2, 10).replace(/-/g, ""); // YYMMDD
      const timeStr = now.toISOString().slice(11, 19).replace(/:/g, "") + ".0"; // HHMMSS.0

      const payload = {
        location: {
          latitude: bike.lat.toFixed(6),
          lat_dir: bike.lat >= 0 ? "N" : "S",
          longitude: bike.long.toFixed(6),
          lon_dir: bike.long >= 0 ? "E" : "W",
          date: dateStr,
          time: timeStr,
          altitude: 39.8,
          speed: bike.status === "UNLOCKED" ? 10.0 : 0.0,
          course: 8.9
        },
        battery: {
          adc: Math.floor(bike.battery * 41), // mock adc conversion
          percentage: Math.round(bike.battery),
          voltage: parseFloat(bike.voltage.toFixed(2))
        },
        lock_status: bike.status // "UNLOCKED" or "LOCKED"
      };

      client.publish(telemetryTopic, JSON.stringify(payload));
      console.log(`📡 Bike ${id} sent:`, payload, telemetryTopic);
    }, 10000);
  });

  client.on("message", (topic, message) => {
    if (topic === commandTopic) {
      try {
        const cmd = JSON.parse(message.toString());
        console.log("🔧 Command received:", cmd.command);

        if (cmd.command) {
          bike.status = cmd.command.toUpperCase();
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

// Start simulation for 1 bike
for (let i = 1; i <= 1; i++) {
  simulateEbike(i);
}

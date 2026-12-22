#include <WiFi.h>
#include <WebServer.h>

// Your phone hotspot
const char* ssid = "ESP32-Car";
const char* password = "12345678";

WebServer server(80);

// L298N motor pins
#define IN1 26
#define IN2 27
#define IN3 32
#define IN4 33

void drive(int a, int b, int c, int d) {
  digitalWrite(IN1, a);
  digitalWrite(IN2, b);
  digitalWrite(IN3, c);
  digitalWrite(IN4, d);
  server.send(200, "text/plain", "OK");
}

const char page[] = R"rawliteral(
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>AgriBot Control</title>
  <style>
    body { text-align:center; font-family:Arial; background:#171717; color:white; user-select:none; }
    button { width:110px; height:65px; margin:8px; font-size:20px; border:none;
             border-radius:12px; background:#2196F3; color:white; touch-action:none; }
    .stop { background:#e53935; }
  </style>
</head>
<body>
  <h2>AgriBot Wi-Fi Control</h2>
  <p><button data-c="F">Forward</button></p>
  <button data-c="L">Left</button>
  <button data-c="S" class="stop">STOP</button>
  <button data-c="R">Right</button>
  <p><button data-c="B">Backward</button></p>
  <script>
    function cmd(c) { fetch('/' + c).catch(() => {}); }
    document.querySelectorAll('button').forEach(b => {
      b.onpointerdown = () => cmd(b.dataset.c);
      b.onpointerup = b.onpointercancel = () => cmd('S');
    });
  </script>
</body>
</html>
)rawliteral";

void setup() {
  Serial.begin(115200);
  delay(1000);

  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  pinMode(IN3, OUTPUT);
  pinMode(IN4, OUTPUT);

  WiFi.mode(WIFI_STA);
  WiFi.begin(ssid, password);
  Serial.print("Connecting");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println();
  Serial.print("IP Address: ");
  Serial.println(WiFi.localIP());

  server.on("/",  [] { server.send(200, "text/html", page); });
  server.on("/F", [] { drive(HIGH, LOW, HIGH, LOW); });
  server.on("/B", [] { drive(LOW, HIGH, LOW, HIGH); });
  server.on("/L", [] { drive(LOW, HIGH, HIGH, LOW); });
  server.on("/R", [] { drive(HIGH, LOW, LOW, HIGH); });
  server.on("/S", [] { drive(LOW, LOW, LOW, LOW); });
  server.begin();
}

void loop() {
  server.handleClient();
}

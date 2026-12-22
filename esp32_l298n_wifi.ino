#include <WiFi.h>
#include <WebServer.h>

const char* ssid = "ESP32-Car";
const char* password = "12345678";   // at least 8 characters

// L298N pins
const int ENA = 14, IN1 = 27, IN2 = 26;   // motor A
const int ENB = 32, IN3 = 25, IN4 = 33;   // motor B

const int SPEED = 200;                    // 0-255
const unsigned long TIMEOUT_MS = 600;     // auto-stop if signal is lost

WebServer server(80);
unsigned long lastCommand = 0;

void drive(int a, int b, int c, int d, int speed) {
  digitalWrite(IN1, a);
  digitalWrite(IN2, b);
  digitalWrite(IN3, c);
  digitalWrite(IN4, d);
  analogWrite(ENA, speed);
  analogWrite(ENB, speed);
}

void forward()  { drive(HIGH, LOW, HIGH, LOW, SPEED); }
void backward() { drive(LOW, HIGH, LOW, HIGH, SPEED); }
void stopMotors() { drive(LOW, LOW, LOW, LOW, 0); }

const char PAGE[] PROGMEM = R"rawliteral(
<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  body { font-family: sans-serif; text-align: center; }
  button { width: 80%; padding: 30px; margin: 10px; font-size: 24px;
           user-select: none; -webkit-user-select: none; touch-action: none; }
</style>
</head>
<body>
  <h2>ESP32 Motor Control</h2>
  <button id="f">FORWARD</button>
  <button id="b">BACKWARD</button>
<script>
  let timer = null;
  function stop() {
    clearInterval(timer);
    timer = null;
    fetch('/stop');
  }
  function bind(id, path) {
    const btn = document.getElementById(id);
    btn.onpointerdown = () => {
      clearInterval(timer);
      fetch(path);
      timer = setInterval(() => fetch(path), 200);
    };
    btn.onpointerup = btn.onpointercancel = btn.onpointerleave = () => {
      if (timer) stop();
    };
    btn.oncontextmenu = e => e.preventDefault();
  }
  bind('f', '/forward');
  bind('b', '/backward');
</script>
</body>
</html>
)rawliteral";

void reply() {
  lastCommand = millis();
  server.send(200, "text/plain", "OK");
}

void setup() {
  Serial.begin(115200);

  int pins[] = {ENA, IN1, IN2, ENB, IN3, IN4};
  for (int p : pins) pinMode(p, OUTPUT);
  stopMotors();

  WiFi.softAP(ssid, password);
  Serial.print("Open http://");
  Serial.println(WiFi.softAPIP());

  server.on("/", []() { server.send_P(200, "text/html", PAGE); });
  server.on("/forward",  []() { forward();    reply(); });
  server.on("/backward", []() { backward();   reply(); });
  server.on("/stop",     []() { stopMotors(); reply(); });
  server.begin();
}

void loop() {
  server.handleClient();
  if (millis() - lastCommand > TIMEOUT_MS) stopMotors();
}

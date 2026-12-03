# ORBIT AVR compiler service: arduino-cli + arduino:avr core behind a tiny HTTP API.
#   docker build -t orbit-avr-compiler compiler-service
#   docker run --rm -p 8787:8787 orbit-avr-compiler
# Then set VITE_AVR_COMPILER_URL=http://localhost:8787 in .env.local
FROM node:22-bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends curl ca-certificates \
 && rm -rf /var/lib/apt/lists/*

ENV ARDUINO_DIRECTORIES_DATA=/opt/arduino/data \
    ARDUINO_DIRECTORIES_USER=/opt/arduino/user \
    ARDUINO_DIRECTORIES_DOWNLOADS=/opt/arduino/staging

RUN curl -fsSL https://raw.githubusercontent.com/arduino/arduino-cli/master/install.sh \
      | BINDIR=/usr/local/bin sh -s 1.1.1 \
 && arduino-cli core update-index \
 && arduino-cli core install arduino:avr \
 && arduino-cli lib update-index \
 && arduino-cli lib install "TM1637" "Servo" "LiquidCrystal" "LiquidCrystal I2C" "Adafruit SSD1306" "Adafruit GFX Library" "DHT sensor library" "Keypad" "NewPing" \
 && chown -R node:node /opt/arduino

WORKDIR /app
COPY server.mjs ./
USER node
ENV PORT=8787
EXPOSE 8787
CMD ["node", "server.mjs"]

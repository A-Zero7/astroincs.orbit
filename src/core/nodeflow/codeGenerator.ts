import type { FlowNode, FlowEdge } from "../types/flow";

/**
 * Robust code generator that converts Node Flow visual graphs into compile-ready Arduino C++.
 */
export function generateCppFromNodeGraph(nodes: FlowNode[], _edges?: FlowEdge[]): string {
  if (!nodes || nodes.length === 0) {
    return `// Empty visual flow graph\nvoid setup() {\n  Serial.begin(115200);\n}\n\nvoid loop() {\n  delay(100);\n}\n`;
  }

  const includes = new Set<string>(['#include <Arduino.h>']);
  const globalDeclarations: string[] = [];
  const setupLines: string[] = ['  Serial.begin(115200);', '  Serial.println("Astronics Alpha initialized via Node Flow");'];
  const loopLines: string[] = [];

  // Track attached hardware to prevent duplicate pin attachments
  const attachedServos = new Map<string, string>(); // pin -> servoVarName
  const configuredPins = new Set<string>();

  // Process nodes
  for (const node of nodes) {
    switch (node.type) {
      case 'servo': {
        const pinStr = (node.data.pin || 'D9').replace(/^D/i, '');
        const servoVar = `servo_${node.id.replace(/[^a-zA-Z0-9]/g, '_')}`;
        includes.add('#include <Servo.h>');
        globalDeclarations.push(`Servo ${servoVar};`);
        setupLines.push(`  ${servoVar}.attach(${pinStr});`);
        attachedServos.set(node.id, servoVar);

        const angle = typeof node.data.angle === 'number' ? node.data.angle : 90;
        loopLines.push(`  ${servoVar}.write(${angle});`);
        loopLines.push(`  Serial.println("Servo ${pinStr} -> ${angle} deg");`);
        break;
      }
      case 'led': {
        const rawPin = (node.data.pin || 'D13').replace(/^D/i, '');
        if (!configuredPins.has(rawPin)) {
          setupLines.push(`  pinMode(${rawPin}, OUTPUT);`);
          configuredPins.add(rawPin);
        }
        const state = (node.data.state || 'HIGH').toUpperCase();
        loopLines.push(`  digitalWrite(${rawPin}, ${state});`);
        break;
      }
      case 'oled': {
        globalDeclarations.push(`// OLED Display Controller (${node.data.driver || 'SSD1306'})`);
        setupLines.push(`  // I2C OLED initialized on SDA:${node.data.sda || 'A4'}, SCL:${node.data.sck || 'A5'}`);
        const text = node.data.text || 'ORBIT OS';
        loopLines.push(`  // OLED Display: "${text}"`);
        break;
      }
      case 'delay': {
        const ms = typeof node.data.ms === 'number' ? node.data.ms : 500;
        loopLines.push(`  delay(${ms});`);
        break;
      }
      case 'while-loop': {
        const varName = node.data.varName || 'isRunning';
        globalDeclarations.push(`bool ${varName} = true;`);
        break;
      }
      case 'sensor': {
        const pinStr = (node.data.pin || 'A0');
        setupLines.push(`  pinMode(${pinStr}, INPUT);`);
        loopLines.push(`  int val_${node.id.replace(/[^a-zA-Z0-9]/g, '_')} = analogRead(${pinStr});`);
        break;
      }
      case 'dc-motor': {
        const rawPin = (node.data.pin || 'D3').replace(/^D/i, '');
        if (!configuredPins.has(rawPin)) {
          setupLines.push(`  pinMode(${rawPin}, OUTPUT);`);
          configuredPins.add(rawPin);
        }
        const speed = typeof node.data.speed === 'number' ? node.data.speed : 180;
        loopLines.push(`  analogWrite(${rawPin}, ${speed}); // DC Motor Speed (PWM)`);
        break;
      }
      case 'lcd': {
        globalDeclarations.push(`// LCD 16x2 Display Controller (I2C address 0x27)`);
        setupLines.push(`  // LCD 16x2 initialized on I2C bus`);
        const line1 = node.data.line1 || 'ORBIT OS';
        const line2 = node.data.line2 || 'Running...';
        loopLines.push(`  // LCD Output: [${line1}] [${line2}]`);
        break;
      }
      case 'button': {
        const rawPin = (node.data.pin || 'D2').replace(/^D/i, '');
        setupLines.push(`  pinMode(${rawPin}, INPUT_PULLUP);`);
        loopLines.push(`  int btn_${node.id.replace(/[^a-zA-Z0-9]/g, '_')} = digitalRead(${rawPin});`);
        break;
      }
      case 'ultrasonic': {
        const trig = (node.data.trigPin || 'D7').replace(/^D/i, '');
        const echo = (node.data.echoPin || 'D8').replace(/^D/i, '');
        setupLines.push(`  pinMode(${trig}, OUTPUT);`);
        setupLines.push(`  pinMode(${echo}, INPUT);`);
        loopLines.push(`  // HC-SR04 Ping (Trig:${trig}, Echo:${echo})`);
        break;
      }
    }
  }

  // If no delay exists in loop, append a safe loop delay
  if (!loopLines.some(l => l.includes('delay('))) {
    loopLines.push('  delay(100);');
  }

  const includesBlock = Array.from(includes).join('\n');
  const globalsBlock = globalDeclarations.length > 0 ? '\n' + globalDeclarations.join('\n') + '\n' : '\n';
  const setupBlock = `void setup() {\n${setupLines.join('\n')}\n}\n\n`;
  const loopBlock = `void loop() {\n${loopLines.join('\n')}\n}\n`;

  return `// =========================================================\n` +
         `// ORBIT IDE — Generated from Node Flow Studio\n` +
         `// Target: Astronics Alpha (ATmega328P @ 16MHz)\n` +
         `// =========================================================\n\n` +
         `${includesBlock}\n${globalsBlock}${setupBlock}${loopBlock}`;
}

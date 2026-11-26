import { describe, it, expect } from 'vitest';
import { compilerService } from '../core/firmware/compilerService';

describe('Adversarial Compiler Verification Suite (10-Point Audit)', () => {
  // Test 1: Semicolon Delimiters & Error Cascading (True Positive)
  it('Test 1: Semicolon Delimiters & Error Cascading (True Positive)', async () => {
    const sketch = `void setup() {
  pinMode(13, OUTPUT)
  digitalWrite(13, HIGH);
}
void loop() {}`;

    const res = await compilerService.verifyCode(sketch);
    expect(res.success).toBe(false);

    // Must flag expected ';'
    const semiDiag = res.diagnostics.find(d => /expected ';'/i.test(d.message));
    expect(semiDiag).toBeDefined();
    expect([2, 3]).toContain(semiDiag?.line);

    // Constraint: Exactly 1 error, zero cascading false secondary errors on digitalWrite
    const errorCount = res.diagnostics.filter(d => d.severity === 'error').length;
    expect(errorCount).toBe(1);
    expect(res.diagnostics.some(d => d.message.includes('digitalWrite'))).toBe(false);
  });

  // Test 2: Multi-line Statement Continuity (False-Positive Trap)
  it('Test 2: Multi-line Statement Continuity (False-Positive Trap)', async () => {
    const sketch = `void setup() {
  int calculatedValue = 10 +
                        20 +
                        30;
  pinMode(13, OUTPUT);
}
void loop() {}`;

    const res = await compilerService.verifyCode(sketch);
    expect(res.success).toBe(true);
    expect(res.diagnostics.filter(d => d.severity === 'error').length).toBe(0);
  });

  // Test 3: Multi-line Function Calls & Nested Indentation (False-Positive Trap)
  it('Test 3: Multi-line Function Calls & Nested Indentation (False-Positive Trap)', async () => {
    const sketch = `void setup() {
  Serial.begin(
    9600
  );
}
void loop() {}`;

    const res = await compilerService.verifyCode(sketch);
    expect(res.success).toBe(true);
    expect(res.diagnostics.filter(d => d.severity === 'error').length).toBe(0);
  });

  // Test 4: Variable Scope & Undeclared Identifiers (Semantic Check)
  it('Test 4: Variable Scope & Undeclared Identifiers (Semantic Check)', async () => {
    const sketch = `void setup() {
  int localSensorVal = 100;
}
void loop() {
  localSensorVal = 200;
  targetMotorSpeed = 50;
}`;

    const res = await compilerService.verifyCode(sketch);
    expect(res.success).toBe(false);

    const errors = res.diagnostics.filter(d => d.severity === 'error');
    // Expected: Exactly 2 error diagnostics
    expect(errors.length).toBe(2);

    // 1. Use of undeclared identifier 'localSensorVal' inside loop() (out-of-scope)
    expect(errors.some(e => e.message.includes('localSensorVal') && (e.message.includes('undeclared') || e.message.includes('scope')))).toBe(true);

    // 2. Use of undeclared identifier 'targetMotorSpeed'
    expect(errors.some(e => e.message.includes('targetMotorSpeed') && (e.message.includes('undeclared') || e.message.includes('scope')))).toBe(true);
  });

  // Test 5: For-Loop Multi-Semicolon Header Grammar (Grammar Validation)
  it('Test 5: For-Loop Multi-Semicolon Header Grammar (Grammar Validation)', async () => {
    const sketch = `void setup() {
  for (int i = 0; i < 10; i++) {
    digitalWrite(13, HIGH);
  }
}
void loop() {}`;

    const res = await compilerService.verifyCode(sketch);
    expect(res.success).toBe(true);
    expect(res.diagnostics.filter(d => d.severity === 'error').length).toBe(0);
  });

  // Test 6: Malformed Loop Header Punctuation (Syntax Catch)
  it('Test 6: Malformed Loop Header Punctuation (Syntax Catch)', async () => {
    const sketch = `void setup() {
  for (int i = 0 i < 10; i++) {
    int sample = i * 2;
  }
}
void loop() {}`;

    const res = await compilerService.verifyCode(sketch);
    expect(res.success).toBe(false);

    // Flags the malformed for statement header: Expected ';' in 'for' statement specifier
    const forError = res.diagnostics.find(d => /expected ';' in 'for' statement specifier/i.test(d.message));
    expect(forError).toBeDefined();
    expect(forError?.line).toBe(2);
  });

  // Test 7: Missing Mandatory Arduino Entrypoints (Structure Check)
  it('Test 7: Missing Mandatory Arduino Entrypoints (Structure Check)', async () => {
    const sketch = `int counter = 0;
void helperProcess() {
  counter++;
}`;

    const res = await compilerService.verifyCode(sketch);
    expect(res.success).toBe(false);

    // Reports missing core lifecycle functions:
    expect(res.diagnostics.some(d => d.message.includes("void setup()"))).toBe(true);
    expect(res.diagnostics.some(d => d.message.includes("void loop()"))).toBe(true);
  });

  // Test 8: Type Assignability & Incompatible Literals (Semantic Check)
  it('Test 8: Type Assignability & Incompatible Literals (Semantic Check)', async () => {
    const sketch = `void setup() {
  int pinNumber = "thirteen";
}
void loop() {}`;

    const res = await compilerService.verifyCode(sketch);
    expect(res.success).toBe(false);

    // Detects assignment mismatch: Cannot assign 'const char*' to 'int'
    const typeError = res.diagnostics.find(d => /Cannot assign 'const char\*' to 'int'/i.test(d.message));
    expect(typeError).toBeDefined();
    expect(typeError?.line).toBe(2);
  });

  // Test 9: Typo Auto-Suggestions & Fuzzy Scope Matching
  it('Test 9: Typo Auto-Suggestions & Fuzzy Scope Matching', async () => {
    const sketch = `void setup() {
  pinmode(13, OUTPUT);
  dealy(100);
}
void loop() {}`;

    const res = await compilerService.verifyCode(sketch);
    expect(res.success).toBe(false);

    expect(res.diagnostics.some(d => /'pinmode' was not declared in this scope; did you mean 'pinMode'\?/i.test(d.message))).toBe(true);
    expect(res.diagnostics.some(d => /'dealy' was not declared in this scope; did you mean 'delay'\?/i.test(d.message))).toBe(true);
  });

  // Test 10: Complete Hardware Prototyping Sketch (Zero False Positives)
  it('Test 10: Complete Hardware Prototyping Sketch (Zero False Positives)', async () => {
    const sketch = `#include <Wire.h>
#define STATUS_LED 13

int cycleCount = 0;
const float VOLTAGE_REF = 5.0;

int calculateDutyCycle(int rawAdc) {
  return map(rawAdc, 0, 1023, 0, 255);
}

void setup() {
  Serial.begin(9600);
  Wire.begin();
  pinMode(STATUS_LED, OUTPUT);
}

void loop() {
  unsigned long currentMillis = millis();
  int rawAdc = analogRead(A0);
  int mappedPwm = calculateDutyCycle(rawAdc);
  analogWrite(STATUS_LED, mappedPwm);
  delay(10);
}`;

    const res = await compilerService.verifyCode(sketch);
    expect(res.success).toBe(true);
    expect(res.diagnostics.filter(d => d.severity === 'error').length).toBe(0);
    expect(res.diagnostics.filter(d => d.severity === 'warning').length).toBe(0);
    expect(res.flashBytes).toBeGreaterThan(500);
    expect(res.sramBytes).toBeGreaterThan(0);
  });
});

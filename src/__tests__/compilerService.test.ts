import { describe, it, expect } from 'vitest';
import { compilerService } from '../core/firmware/compilerService';

describe('Compiler & Static Syntax Validator', () => {
  it('validates a correct Arduino C++ sketch and calculates memory map', async () => {
    const code = `
void setup() {
  pinMode(13, OUTPUT);
  Serial.begin(115200);
}

void loop() {
  digitalWrite(13, HIGH);
  delay(500);
  digitalWrite(13, LOW);
  delay(500);
}
`;
    const res = await compilerService.compile(code);
    expect(res.success).toBe(true);
    expect(res.diagnostics.length).toBe(0);
    expect(res.flashBytes).toBeGreaterThan(400);
    expect(res.flashBytes).toBeLessThan(32256);
    expect(res.sramBytes).toBeGreaterThan(0);
    expect(res.sramBytes).toBeLessThan(2048);
    expect(res.outputLog.some(l => l.includes('16.000 MHz'))).toBe(true);
  });

  it('fails with diagnostic when setup() is missing', async () => {
    const code = `
void loop() {
  delay(100);
}
`;
    const res = await compilerService.compile(code);
    expect(res.success).toBe(false);
    expect(res.diagnostics.some(d => d.message.includes('setup()'))).toBe(true);
  });

  it('fails with diagnostic when loop() is missing', async () => {
    const code = `
void setup() {
  pinMode(13, OUTPUT);
}
`;
    const res = await compilerService.compile(code);
    expect(res.success).toBe(false);
    expect(res.diagnostics.some(d => d.message.includes('loop()'))).toBe(true);
  });

  it('detects unclosed curly braces with exact line numbers', async () => {
    const code = `
void setup() {
  pinMode(13, OUTPUT);

void loop() {
  delay(100);
}
`;
    const res = await compilerService.compile(code);
    expect(res.success).toBe(false);
    expect(res.diagnostics.some(d => d.message.includes('Unclosed delimiter'))).toBe(true);
  });

  it('detects missing semicolon at end of statement with VS Code style formatting', async () => {
    const code = `
void setup() {
  pinMode(13, OUTPUT)
}

void loop() {
  digitalWrite(13, HIGH);
}
`;
    const res = await compilerService.compile(code);
    expect(res.success).toBe(false);
    expect(res.diagnostics.some(d => d.message.includes("expected ';'"))).toBe(true);
    const fullLog = res.outputLog.join('\n');
    expect(fullLog).toContain("expected ';'");
    expect(fullLog).toContain('^');
  });

  it('detects common Arduino C++ typo with helpful suggestion', async () => {
    const code = `
void setup() {
  pinmode(13, OUTPUT);
}

void loop() {
}
`;
    const res = await compilerService.compile(code);
    expect(res.success).toBe(false);
    expect(res.diagnostics.some(d => d.message.includes("did you mean 'pinMode'"))).toBe(true);
  });

  it('detects too few arguments to digitalWrite', async () => {
    const code = `
void setup() {
}

void loop() {
  digitalWrite(13);
}
`;
    const res = await compilerService.compile(code);
    expect(res.success).toBe(false);
    expect(res.diagnostics.some(d => d.message.includes("too few arguments to function 'void digitalWrite"))).toBe(true);
  });

  it('detects stray invalid tokens', async () => {
    const code = `
void setup() {
  @
}

void loop() {
}
`;
    const res = await compilerService.compile(code);
    expect(res.success).toBe(false);
    expect(res.diagnostics.some(d => d.message.includes("stray '@'"))).toBe(true);
  });
});

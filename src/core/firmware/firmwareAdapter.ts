import { signalBus } from '../signals/signalBus';

/**
 * Firmware Execution Adapter for Astronia IDE.
 * Simulates ATmega328P microcontroller instruction execution against virtual time.
 */

export interface FirmwareIoState {
  digitalOutputs: Record<string, boolean>;
  digitalInputs: Record<string, boolean>;
  pwmOutputs: Record<string, number>;
  analogInputs: Record<string, number>; // 0 - 1023
  lcdText: { row1: string; row2: string } | null;
}

export type SerialOutputHandler = (line: string) => void;

interface ExecutionFrame {
  type: 'digitalWrite' | 'analogWrite' | 'delay' | 'serial' | 'lcdPrint' | 'lcdClear' | 'lcdSetCursor' | 'conditionalDigitalRead';
  pin?: string;
  val?: boolean;
  numVal?: number;
  msg?: string;
  delayUs?: number;
  condPin?: string;
  condExpected?: boolean;
  ifCommands?: ExecutionFrame[];
  elseCommands?: ExecutionFrame[];
  lcdRow?: number;
}

export class FirmwareAdapter {
  private isLoaded: boolean = false;
  private isSetupDone: boolean = false;
  private currentVirtualTimeUs: number = 0;
  private delayUntilUs: number = 0;

  private setupCommands: ExecutionFrame[] = [];
  private loopCommands: ExecutionFrame[] = [];
  private loopPc: number = 0;

  private constants: Record<string, string> = {};
  private digitalOutputs: Record<string, boolean> = {};
  private pwmOutputs: Record<string, number> = {};
  private digitalInputs: Record<string, boolean> = {};
  private analogInputs: Record<string, number> = {};
  private lcdText: { row1: string; row2: string } | null = null;
  private lcdCursorRow: number = 0;

  private serialHandler?: SerialOutputHandler;

  constructor() {
    this.reset();
  }

  public setSerialHandler(handler: SerialOutputHandler): void {
    this.serialHandler = handler;
  }

  public reset(): void {
    this.isLoaded = false;
    this.isSetupDone = false;
    this.currentVirtualTimeUs = 0;
    this.delayUntilUs = 0;
    this.setupCommands = [];
    this.loopCommands = [];
    this.loopPc = 0;
    this.constants = {};
    this.digitalOutputs = {};
    this.pwmOutputs = {};
    this.digitalInputs = {};
    this.analogInputs = {};
    this.lcdText = null;
    this.lcdCursorRow = 0;
  }

  /**
   * Loads and parses C++ / Arduino sketch into executable execution frames.
   */
  public loadSketch(source: string): void {
    this.reset();
    if (!source || !source.trim()) return;

    // 1. Extract global constants (e.g. const int ledPin = 13;)
    const constRegex = /(?:const\s+)?(?:int|byte|uint8_t|long)\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*([a-zA-Z0-9_]+)\s*;/g;
    let m: RegExpExecArray | null;
    while ((m = constRegex.exec(source)) !== null) {
      if (m[1] && m[2]) {
        this.constants[m[1]] = m[2];
      }
    }

    // 2. Parse setup() body
    const setupBody = this.extractBlock(source, 'setup');
    if (setupBody) {
      this.setupCommands = this.parseBlock(setupBody);
    }

    // 3. Parse loop() body
    const loopBody = this.extractBlock(source, 'loop');
    if (loopBody) {
      this.loopCommands = this.parseBlock(loopBody);
    }

    this.isLoaded = true;
    this.isSetupDone = false;
    this.loopPc = 0;

    if (this.serialHandler) {
      this.serialHandler('[Core] Astronics Alpha ATmega328P @ 16.0MHz firmware loaded.');
    }
  }

  /**
   * Synchronizes external input state from the circuit simulation engine.
   */
  public updateInputs(digitalInputs: Record<string, boolean>, analogInputs: Record<string, number>): void {
    this.digitalInputs = { ...digitalInputs };
    this.analogInputs = { ...analogInputs };
  }

  /**
   * Advances simulation execution by dtMicroseconds virtual time.
   */
  public step(dtMicroseconds: number): FirmwareIoState {
    this.currentVirtualTimeUs += dtMicroseconds;

    if (!this.isLoaded) {
      return this.getIoState();
    }

    // Check if waiting for delay()
    if (this.currentVirtualTimeUs < this.delayUntilUs) {
      return this.getIoState();
    }

    // Run setup() once
    if (!this.isSetupDone) {
      for (const cmd of this.setupCommands) {
        this.executeFrame(cmd);
        if (this.currentVirtualTimeUs < this.delayUntilUs) {
          return this.getIoState();
        }
      }
      this.isSetupDone = true;
    }

    // Execute loop commands
    if (this.loopCommands.length > 0) {
      let maxStatementsPerStep = 25; // Safety limit per step
      while (maxStatementsPerStep > 0 && this.currentVirtualTimeUs >= this.delayUntilUs) {
        const cmd = this.loopCommands[this.loopPc % this.loopCommands.length];
        if (cmd) {
          this.executeFrame(cmd);
        }
        this.loopPc++;
        maxStatementsPerStep--;
      }
    }

    return this.getIoState();
  }

  private executeFrame(frame: ExecutionFrame): void {
    switch (frame.type) {
      case 'digitalWrite': {
        if (frame.pin !== undefined && frame.val !== undefined) {
          const pinKey = frame.pin;
          this.digitalOutputs[pinKey] = frame.val;
          const voltage = frame.val ? 5.0 : 0.0;
          signalBus.publishSample(`alpha-board-1_d${pinKey}`, {
            timestampUs: this.currentVirtualTimeUs,
            value: voltage,
            rawState: frame.val ? 'HIGH' : 'LOW',
          });
          signalBus.publishSample(`pin_D${pinKey}`, {
            timestampUs: this.currentVirtualTimeUs,
            value: voltage,
            rawState: frame.val ? 'HIGH' : 'LOW',
          });
        }
        break;
      }
      case 'analogWrite': {
        if (frame.pin !== undefined && frame.numVal !== undefined) {
          const pinKey = frame.pin;
          this.pwmOutputs[pinKey] = frame.numVal;
          const duty = Math.max(0, Math.min(100, (frame.numVal / 255) * 100));
          const voltage = (frame.numVal / 255) * 5.0;
          signalBus.publishSample(`alpha-board-1_d${pinKey}`, {
            timestampUs: this.currentVirtualTimeUs,
            value: voltage,
            rawState: 'PWM',
            dutyCycle: duty,
          });
        }
        break;
      }
      case 'delay': {
        const delayUs = frame.delayUs || 1000;
        this.delayUntilUs = this.currentVirtualTimeUs + delayUs;
        break;
      }
      case 'serial': {
        if (frame.msg && this.serialHandler) {
          this.serialHandler(frame.msg);
        }
        break;
      }
      case 'conditionalDigitalRead': {
        const pinKey = frame.condPin ?? '2';
        const readVal = this.digitalInputs[pinKey] ?? this.digitalInputs[`D${pinKey}`] ?? false;
        const conditionMet = frame.condExpected ? readVal : !readVal;
        const targetList = conditionMet ? frame.ifCommands : frame.elseCommands;
        if (targetList) {
          for (const nested of targetList) {
            this.executeFrame(nested);
          }
        }
        break;
      }
      case 'lcdClear': {
        this.lcdText = { row1: '', row2: '' };
        this.lcdCursorRow = 0;
        break;
      }
      case 'lcdSetCursor': {
        this.lcdCursorRow = frame.lcdRow ?? 0;
        break;
      }
      case 'lcdPrint': {
        if (!this.lcdText) this.lcdText = { row1: '', row2: '' };
        if (this.lcdCursorRow === 0) {
          this.lcdText.row1 = (this.lcdText.row1 + (frame.msg ?? '')).slice(0, 16);
        } else {
          this.lcdText.row2 = (this.lcdText.row2 + (frame.msg ?? '')).slice(0, 16);
        }
        break;
      }
    }
  }

  public getIoState(): FirmwareIoState {
    return {
      digitalOutputs: { ...this.digitalOutputs },
      digitalInputs: { ...this.digitalInputs },
      pwmOutputs: { ...this.pwmOutputs },
      analogInputs: { ...this.analogInputs },
      lcdText: this.lcdText ? { ...this.lcdText } : null,
    };
  }

  public getVirtualTimeUs(): number {
    return this.currentVirtualTimeUs;
  }

  private resolvePin(rawPin: string): string {
    const trimmed = rawPin.trim();
    const mapped = this.constants[trimmed] ?? trimmed;
    if (/^A[0-5]$/i.test(mapped)) return mapped.toUpperCase();
    return mapped.replace(/^D/i, '');
  }

  private extractBlock(source: string, fnName: string): string {
    const regex = new RegExp(`void\\s+${fnName}\\s*\\(\\s*\\)\\s*\\{`);
    const match = regex.exec(source);
    if (!match) return '';
    const startIdx = match.index + match[0].length;
    let depth = 1;
    let i = startIdx;
    while (i < source.length && depth > 0) {
      if (source[i] === '{') depth++;
      else if (source[i] === '}') depth--;
      i++;
    }
    return source.slice(startIdx, i - 1);
  }

  private parseBlock(block: string): ExecutionFrame[] {
    const list: ExecutionFrame[] = [];

    // For loops (e.g. Servo sweep)
    const forMatch = block.match(
      /for\s*\(\s*(?:int\s+)?([a-zA-Z0-9_]+)\s*=\s*(-?[0-9]+)\s*;\s*\1\s*(<=|<|>=|>)\s*(-?[0-9]+)\s*;\s*\1\s*(?:\+=\s*(-?[0-9]+)|-=\s*(-?[0-9]+)|\+\+|--)\s*\)\s*\{([\s\S]*?)\}/
    );
    if (forMatch) {
      const varName = forMatch[1] ?? 'i';
      const startVal = parseInt(forMatch[2] ?? '0', 10);
      const op = forMatch[3] ?? '<=';
      const endVal = parseInt(forMatch[4] ?? '180', 10);
      const stepAdd = forMatch[5] ? parseInt(forMatch[5], 10) : forMatch[6] ? -parseInt(forMatch[6], 10) : 1;
      const body = forMatch[7] ?? '';

      const checkCond = (v: number) => {
        if (op === '<=') return v <= endVal;
        if (op === '<') return v < endVal;
        if (op === '>=') return v >= endVal;
        if (op === '>') return v > endVal;
        return false;
      };

      let safety = 0;
      for (let v = startVal; checkCond(v) && safety < 100; v += stepAdd, safety++) {
        const expandedBody = body.replace(new RegExp(`\\b${varName}\\b`, 'g'), String(v));
        list.push(...this.parseSimpleStatements(expandedBody));
      }
      return list;
    }

    // Conditionals (if digitalRead == HIGH)
    const readVarMatch = block.match(/int\s+([a-zA-Z0-9_]+)\s*=\s*digitalRead\s*\(\s*([a-zA-Z0-9_]+)\s*\)/);
    const ifElseMatch = block.match(
      /if\s*\(\s*([a-zA-Z0-9_()]+)\s*==\s*(HIGH|LOW|1|0)\s*\)\s*\{([\s\S]*?)\}(?:\s*else\s*\{([\s\S]*?)\})?/
    );
    if (ifElseMatch) {
      let rawPin = ifElseMatch[1] ?? '2';
      const directDr = rawPin.match(/digitalRead\s*\(\s*([a-zA-Z0-9_]+)\s*\)/);
      if (directDr?.[1]) {
        rawPin = directDr[1];
      } else if (readVarMatch && readVarMatch[1] === rawPin && readVarMatch[2]) {
        rawPin = readVarMatch[2];
      }
      const condPin = this.resolvePin(rawPin);
      const condExpected = ifElseMatch[2] === 'HIGH' || ifElseMatch[2] === '1';
      const ifCommands = this.parseSimpleStatements(ifElseMatch[3] ?? '');
      const elseCommands = this.parseSimpleStatements(ifElseMatch[4] ?? '');

      list.push({
        type: 'conditionalDigitalRead',
        condPin,
        condExpected,
        ifCommands,
        elseCommands,
      });
      return list;
    }

    return this.parseSimpleStatements(block);
  }

  private parseSimpleStatements(block: string): ExecutionFrame[] {
    const list: ExecutionFrame[] = [];
    const lines = block.split(';');

    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;

      // digitalWrite(pin, HIGH/LOW)
      const dwMatch = line.match(/digitalWrite\s*\(\s*([a-zA-Z0-9_]+)\s*,\s*(HIGH|LOW|[0-9]+)\s*\)/i);
      if (dwMatch) {
        const pin = this.resolvePin(dwMatch[1] ?? '13');
        const val = dwMatch[2]?.toUpperCase() === 'HIGH' || dwMatch[2] === '1';
        list.push({ type: 'digitalWrite', pin, val });
        continue;
      }

      // analogWrite(pin, val)
      const awMatch = line.match(/analogWrite\s*\(\s*([a-zA-Z0-9_]+)\s*,\s*([a-zA-Z0-9_]+)\s*\)/i);
      if (awMatch && awMatch[1] && awMatch[2]) {
        const pin = this.resolvePin(awMatch[1]);
        const rawVal = this.constants[awMatch[2]] ?? awMatch[2];
        const numVal = parseInt(rawVal, 10);
        if (!isNaN(numVal)) {
          list.push({ type: 'analogWrite', pin, numVal });
        }
        continue;
      }

      // delay(ms)
      const delayMatch = line.match(/delay\s*\(\s*([0-9]+)\s*\)/i);
      if (delayMatch && delayMatch[1]) {
        const ms = parseInt(delayMatch[1], 10);
        list.push({ type: 'delay', delayUs: ms * 1000 });
        continue;
      }

      // delayMicroseconds(us)
      const delayUsMatch = line.match(/delayMicroseconds\s*\(\s*([0-9]+)\s*\)/i);
      if (delayUsMatch && delayUsMatch[1]) {
        const us = parseInt(delayUsMatch[1], 10);
        list.push({ type: 'delay', delayUs: us });
        continue;
      }

      // Serial.println / Serial.print
      const printMatch = line.match(/Serial\.(?:println|print)\s*\(\s*(?:"([^"]*)"|([a-zA-Z0-9_]+))\s*\)/i);
      if (printMatch) {
        const msg = printMatch[1] ?? printMatch[2] ?? '';
        list.push({ type: 'serial', msg });
        continue;
      }

      // lcd.clear()
      if (/lcd\.clear\s*\(\s*\)/i.test(line)) {
        list.push({ type: 'lcdClear' });
        continue;
      }

      // lcd.setCursor(col, row)
      const cursorMatch = line.match(/lcd\.setCursor\s*\(\s*([0-9]+)\s*,\s*([0-9]+)\s*\)/i);
      if (cursorMatch && cursorMatch[2]) {
        list.push({ type: 'lcdSetCursor', lcdRow: parseInt(cursorMatch[2], 10) });
        continue;
      }

      // lcd.print(str)
      const lcdPrintMatch = line.match(/lcd\.print\s*\(\s*"([^"]*)"\s*\)/i);
      if (lcdPrintMatch && lcdPrintMatch[1]) {
        list.push({ type: 'lcdPrint', msg: lcdPrintMatch[1] });
        continue;
      }
    }

    return list;
  }
}

export const firmwareAdapter = new FirmwareAdapter();

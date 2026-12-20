import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { TOOLS, getCategoryById, getToolById } from '../src/tools/registry';
import {
  addSubtractDate,
  calculateDateDifference,
  calculateExactAge,
  computePercentageCalculation,
  convertUnitValue,
  convertZonedDateTime,
  evaluateScientificExpression,
  generateCryptoPassword,
  parseQrPayload,
} from '../src/utils/everydayEngines';
import { buildFirestoreCalendarEventPayload } from '../src/utils/everydayStorage';

async function run(): Promise<void> {
  console.log('Verifying Everyday Utility Tools Suite...');

  // 1. Registry completeness & preserved LifeHub categories
  const allIds = TOOLS.map((t) => t.id);
  assert.equal(new Set(allIds).size, allIds.length, 'Every tool ID must be unique');

  const everydayCat = getCategoryById('everyday');
  assert.ok(
    everydayCat && everydayCat.name === 'Everyday Utility Tools',
    'Category must be named Everyday Utility Tools'
  );

  const everydayTools = TOOLS.filter((t) => t.category === 'everyday');
  const expected12 = [
    'calculator',
    'scientific-calculator',
    'age-calculator',
    'date-calculator',
    'unit-converter',
    'stopwatch',
    'timer',
    'password-generator',
    'calendar-planner',
    'percentage-calculator',
    'timezone-converter',
    'qr-scanner',
  ] as const;

  assert.equal(
    everydayTools.length,
    12,
    `Expected 12 everyday tools, got ${everydayTools.length}`
  );
  for (const id of expected12) {
    assert.ok(
      everydayTools.find((t) => t.id === id),
      `Missing everyday tool: ${id}`
    );
  }

  assert.equal(
    getToolById('stopwatch-timer')?.id,
    'stopwatch',
    'Legacy stopwatch-timer alias must resolve cleanly'
  );
  assert.equal(
    getToolById('age-date-calculator')?.id,
    'age-calculator',
    'Legacy age-date-calculator alias must resolve cleanly'
  );

  // Sibling categories preserved exactly
  assert.equal(TOOLS.filter((t) => t.category === 'image').length, 17, 'Image tools preserved (17)');
  assert.equal(TOOLS.filter((t) => t.category === 'pdf').length, 16, 'PDF tools preserved (16)');
  assert.equal(TOOLS.filter((t) => t.category === 'design').length, 15, 'Design tools preserved (15)');
  assert.equal(TOOLS.filter((t) => t.category === 'writing').length, 13, 'Writing tools preserved (13)');
  assert.equal(TOOLS.filter((t) => t.category === 'business').length, 14, 'Business tools preserved (14)');
  assert.equal(TOOLS.filter((t) => t.category === 'study').length, 12, 'Study tools preserved (12)');
  assert.equal(TOOLS.filter((t) => t.category === 'entertainment').length, 11, 'Entertainment tools preserved (11)');

  // 2. Scientific Calculator engine
  const s1 = evaluateScientificExpression('sin(30) + cos(60)', 'DEG');
  assert.ok(s1.ok && Math.abs(s1.value - 1) < 1e-9, 'sin(30)+cos(60) in DEG should equal 1');

  const s2 = evaluateScientificExpression('asin(0.5)', 'DEG');
  assert.ok(s2.ok && Math.abs(s2.value - 30) < 1e-9, 'asin(0.5) in DEG should equal 30');

  const s3 = evaluateScientificExpression('sin(pi / 6)', 'RAD');
  assert.ok(s3.ok && Math.abs(s3.value - 0.5) < 1e-9, 'sin(pi/6) in RAD should equal 0.5');

  const s4 = evaluateScientificExpression('log(100) + ln(e) + 5!', 'DEG');
  assert.ok(s4.ok && s4.value === 123, 'log(100) + ln(e) + 5! should equal 123');

  const s5 = evaluateScientificExpression('2^3^2 + cbrt(27) + root(4, 81)', 'DEG');
  assert.ok(s5.ok && s5.value === 518, 'Right-associative power + roots should equal 518');

  assert.equal(evaluateScientificExpression('10 / 0', 'DEG').ok, false, 'Division by zero rejected');
  assert.equal(evaluateScientificExpression('sqrt(-4)', 'DEG').ok, false, 'Negative sqrt rejected');
  assert.equal(evaluateScientificExpression('tan(90)', 'DEG').ok, false, 'tan(90 deg) asymptote rejected');
  assert.equal(evaluateScientificExpression('acos(2)', 'DEG').ok, false, 'acos domain error rejected');

  // 3. Age Calculator (including Leap Day Feb 29)
  const ageStandard = calculateExactAge('2000-01-15', '2026-03-15');
  assert.ok(ageStandard.valid);
  assert.equal(ageStandard.years, 26);
  assert.equal(ageStandard.months, 2);
  assert.equal(ageStandard.days, 0);

  const leapBirthNonLeapRef = calculateExactAge('2004-02-29', '2025-02-27');
  assert.ok(leapBirthNonLeapRef.valid);
  assert.equal(leapBirthNonLeapRef.nextBirthdayIso, '2025-02-28');
  assert.equal(leapBirthNonLeapRef.daysUntilBirthday, 1);
  assert.ok(leapBirthNonLeapRef.leapYearNote?.includes('Feb 29'));

  const leapBirthLeapRef = calculateExactAge('2004-02-29', '2028-02-20');
  assert.ok(leapBirthLeapRef.valid);
  assert.equal(leapBirthLeapRef.nextBirthdayIso, '2028-02-29');
  assert.equal(leapBirthLeapRef.daysUntilBirthday, 9);

  assert.equal(calculateExactAge('2030-01-01', '2026-01-01').valid, false);

  // 4. Date Calculator
  // 2026-06-01 (Monday) to 2026-06-07 (Sunday) => 6 diff days, 5 working days, 2 weekend days
  const dateDiff = calculateDateDifference('2026-06-01', '2026-06-07');
  assert.ok(dateDiff.valid);
  assert.equal(dateDiff.totalDays, 6);
  assert.equal(dateDiff.workingDaysInclusive, 5);
  assert.equal(dateDiff.weekendDaysInclusive, 2);

  const clampedMonthAdd = addSubtractDate('2026-01-31', 'add', { months: 1 });
  assert.ok(clampedMonthAdd.valid && clampedMonthAdd.iso === '2026-02-28');

  const leapMonthAdd = addSubtractDate('2028-01-31', 'add', { months: 1 });
  assert.ok(leapMonthAdd.valid && leapMonthAdd.iso === '2028-02-29');

  // 5. Unit Converter across all 7 categories
  assert.ok(Math.abs(convertUnitValue('length', 'km', 'mi', 1.609344) - 1) < 1e-6);
  assert.ok(Math.abs(convertUnitValue('weight', 'tonnes', 'kg', 2.5) - 2500) < 1e-6);
  assert.ok(Math.abs(convertUnitValue('temperature', 'c', 'f', 100) - 212) < 1e-6);
  assert.ok(Math.abs(convertUnitValue('temperature', 'c', 'k', 0) - 273.15) < 1e-6);
  assert.ok(Math.abs(convertUnitValue('volume', 'l', 'ml', 1.5) - 1500) < 1e-6);
  assert.ok(Math.abs(convertUnitValue('area', 'ha', 'sqm', 1) - 10000) < 1e-6);
  assert.ok(Math.abs(convertUnitValue('speed', 'mps', 'kph', 10) - 36) < 1e-6);
  assert.ok(Math.abs(convertUnitValue('data', 'gb', 'mb', 2) - 2048) < 1e-6);

  // 6. Percentage Calculator (6 modes)
  assert.equal(computePercentageCalculation('percent-of', 25, 400).primaryValue, '100');
  assert.equal(computePercentageCalculation('what-percent', 45, 180).primaryValue, '25%');
  assert.equal(computePercentageCalculation('increase', 200, 15, 'apply').primaryValue, '230');
  assert.equal(computePercentageCalculation('increase', 200, 250, 'between').primaryValue, '+25%');
  assert.equal(computePercentageCalculation('decrease', 250, 20, 'apply').primaryValue, '200');
  assert.equal(computePercentageCalculation('decrease', 250, 200, 'between').primaryValue, '20%');
  assert.equal(computePercentageCalculation('difference', 100, 150).primaryValue, '40%');
  assert.equal(computePercentageCalculation('reverse', 115, 15, 'apply').primaryValue, '100');
  assert.equal(computePercentageCalculation('reverse', 80, 20, 'between').primaryValue, '100');
  assert.equal(computePercentageCalculation('what-percent', 10, 0).valid, false);
  assert.equal(computePercentageCalculation('reverse', 50, 100, 'between').valid, false);

  // 7. Cryptographic Password Generator & Zero-Storage Source Check
  const pw = generateCryptoPassword({
    length: 24,
    uppercase: true,
    lowercase: true,
    numbers: true,
    symbols: false,
    excludeAmbiguous: true,
  });
  assert.equal(pw.password.length, 24);
  assert.ok(!/[0OIl1]/.test(pw.password), 'Ambiguous characters must be excluded');
  assert.ok(pw.entropyBits > 100);

  const pwSource = fs.readFileSync(
    path.resolve('src/components/tools/everyday/PasswordGeneratorTool.tsx'),
    'utf8'
  );
  assert.ok(
    !/localStorage\.setItem|sessionStorage\.setItem|setDoc\(|updateDoc\(/.test(pwSource),
    'PasswordGeneratorTool must never persist passwords in localStorage, sessionStorage, or Firestore'
  );

  // 8. Time Zone Converter DST + Day-Shift Verification
  const winterNyToLondon = convertZonedDateTime(
    '2026-01-15',
    '10:00',
    'America/New_York',
    'Europe/London'
  );
  assert.ok(winterNyToLondon.valid);
  assert.equal(winterNyToLondon.sourceOffsetLabel, 'UTC-05:00');
  assert.equal(winterNyToLondon.targetOffsetLabel, 'UTC+00:00');
  assert.equal(winterNyToLondon.targetTime24, '15:00');

  const summerNyToLondon = convertZonedDateTime(
    '2026-07-15',
    '10:00',
    'America/New_York',
    'Europe/London'
  );
  assert.ok(summerNyToLondon.valid);
  assert.equal(summerNyToLondon.sourceOffsetLabel, 'UTC-04:00');
  assert.equal(summerNyToLondon.targetOffsetLabel, 'UTC+01:00');
  assert.equal(summerNyToLondon.targetTime24, '15:00');

  const dayShiftTokyo = convertZonedDateTime(
    '2026-07-15',
    '22:00',
    'America/New_York',
    'Asia/Tokyo'
  );
  assert.ok(dayShiftTokyo.valid && dayShiftTokyo.dayDifference === 1);
  assert.equal(dayShiftTokyo.targetDateIso, '2026-07-16');

  // 9. QR Code Decoding Round-Trip (qrcode -> RGBA matrix -> jsQR -> parseQrPayload)
  const sampleUrl = 'https://example.com/lifehub-test';
  const qrMatrix = QRCode.create(sampleUrl, { errorCorrectionLevel: 'M' });
  const modules = qrMatrix.modules;
  const scale = 4;
  const border = 4;
  const imgDim = (modules.size + border * 2) * scale;
  const rgba = new Uint8ClampedArray(imgDim * imgDim * 4);
  rgba.fill(255);
  for (let r = 0; r < modules.size; r += 1) {
    for (let c = 0; c < modules.size; c += 1) {
      if (modules.get(r, c)) {
        for (let dy = 0; dy < scale; dy += 1) {
          for (let dx = 0; dx < scale; dx += 1) {
            const px = (c + border) * scale + dx;
            const py = (r + border) * scale + dy;
            const idx = (py * imgDim + px) * 4;
            rgba[idx] = 0;
            rgba[idx + 1] = 0;
            rgba[idx + 2] = 0;
            rgba[idx + 3] = 255;
          }
        }
      }
    }
  }
  const decoded = jsQR(rgba, imgDim, imgDim);
  assert.ok(decoded && decoded.data === sampleUrl, 'jsQR must decode synthetic QR bitmap accurately');

  const parsedUrl = parseQrPayload(decoded.data);
  assert.equal(parsedUrl.kind, 'url');
  assert.equal(parsedUrl.safeUrlHostname, 'example.com');

  const parsedWifi = parseQrPayload('WIFI:T:WPA;S:StudioNet;P:SecretKey123;;');
  assert.equal(parsedWifi.kind, 'wifi');
  assert.equal(parsedWifi.wifi?.ssid, 'StudioNet');
  assert.equal(parsedWifi.wifi?.password, 'SecretKey123');

  const parsedUnsafe = parseQrPayload('javascript:alert(1)');
  assert.ok(parsedUnsafe.unsafeSchemeWarning, 'Unsafe script schemes must be flagged');

  // 10. Firestore CalendarEvent Payload Normalization
  const payload = buildFirestoreCalendarEventPayload({
    id: 'ev_123',
    title: '  Quarterly Review  ',
    dateKey: '2026-10-12',
    startTime: '14:30',
    endTime: '15:30',
    reminderMinutes: 30,
    category: 'Work',
    notes: 'Bring Q3 summary',
  });
  assert.equal(payload.title, 'Quarterly Review');
  assert.equal(payload.dateKey, '2026-10-12');
  assert.equal(payload.category, 'Work');
  assert.equal(payload.reminderMinutes, 30);

  console.log('All Everyday Utility Tools verification assertions passed!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

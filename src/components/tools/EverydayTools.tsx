import React from 'react';
import type { EverydayToolId } from '../../types/everyday';
import { AgeCalculatorTool } from './everyday/AgeCalculatorTool';
import { CalendarTool } from './everyday/CalendarTool';
import { DateCalculatorTool } from './everyday/DateCalculatorTool';
import { PasswordGeneratorTool } from './everyday/PasswordGeneratorTool';
import { PercentageCalculatorTool } from './everyday/PercentageCalculatorTool';
import { QrCodeScannerTool } from './everyday/QrCodeScannerTool';
import { ScientificCalculatorTool } from './everyday/ScientificCalculatorTool';
import { StandardCalculatorTool } from './everyday/StandardCalculatorTool';
import { StopwatchTool } from './everyday/StopwatchTool';
import { TimerTool } from './everyday/TimerTool';
import { TimeZoneConverterTool } from './everyday/TimeZoneConverterTool';
import { UnitConverterTool } from './everyday/UnitConverterTool';

export type { EverydayToolId };

export const EverydayTools: React.FC<{ toolId: EverydayToolId }> = ({ toolId }) => {
  switch (toolId) {
    case 'calculator':
      return <StandardCalculatorTool />;
    case 'scientific-calculator':
      return <ScientificCalculatorTool />;
    case 'age-calculator':
      return <AgeCalculatorTool />;
    case 'date-calculator':
      return <DateCalculatorTool />;
    case 'unit-converter':
      return <UnitConverterTool />;
    case 'stopwatch':
      return <StopwatchTool />;
    case 'timer':
      return <TimerTool />;
    case 'password-generator':
      return <PasswordGeneratorTool />;
    case 'calendar-planner':
      return <CalendarTool />;
    case 'percentage-calculator':
      return <PercentageCalculatorTool />;
    case 'timezone-converter':
      return <TimeZoneConverterTool />;
    case 'qr-scanner':
      return <QrCodeScannerTool />;
    default:
      return <StandardCalculatorTool />;
  }
};

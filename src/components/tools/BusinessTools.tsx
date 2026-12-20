import React from 'react';
import { InvoiceTool } from './business/InvoiceTool';
import { ReceiptTool } from './business/ReceiptTool';
import { NameGeneratorTool } from './business/NameGeneratorTool';
import {
  CurrencyConverterTool,
  DiscountCalculatorTool,
  ProfitCalculatorTool,
} from './business/ProfitDiscountCurrencyTools';
import { QrCodeStudioTool } from './business/QrCodeStudioTool';

export type BusinessToolId =
  | 'invoice-generator'
  | 'receipt-generator'
  | 'qr-generator'
  | 'profit-margin-calculator'
  | 'discount-calculator'
  | 'currency-converter'
  | 'business-name-generator';

export const BusinessTools: React.FC<{ toolId: BusinessToolId }> = ({ toolId }) => {
  switch (toolId) {
    case 'invoice-generator':
      return <InvoiceTool />;
    case 'receipt-generator':
      return <ReceiptTool />;
    case 'business-name-generator':
      return <NameGeneratorTool />;
    case 'profit-margin-calculator':
      return <ProfitCalculatorTool />;
    case 'discount-calculator':
      return <DiscountCalculatorTool />;
    case 'currency-converter':
      return <CurrencyConverterTool />;
    case 'qr-generator':
      return <QrCodeStudioTool />;
  }
};

import React from 'react';
import { BusinessPlanTool } from './business/BusinessPlanTool';
import { ExpenseTrackerTool } from './business/ExpenseTrackerTool';
import { InventoryTrackerTool } from './business/InventoryTrackerTool';
import {
  LoanCalculatorTool,
  SalaryCalculatorTool,
  SalesCalculatorTool,
  TaxCalculatorTool,
} from './business/SalesLoanSalaryTaxTools';

export type BusinessExtendedToolId =
  | 'business-plan-generator'
  | 'sales-calculator'
  | 'loan-calculator'
  | 'salary-calculator'
  | 'stock-inventory-tracker'
  | 'expense-tracker'
  | 'tax-calculator';

export const BusinessExtendedTools: React.FC<{ toolId: BusinessExtendedToolId }> = ({ toolId }) => {
  switch (toolId) {
    case 'business-plan-generator':
      return <BusinessPlanTool />;
    case 'sales-calculator':
      return <SalesCalculatorTool />;
    case 'loan-calculator':
      return <LoanCalculatorTool />;
    case 'salary-calculator':
      return <SalaryCalculatorTool />;
    case 'stock-inventory-tracker':
      return <InventoryTrackerTool />;
    case 'expense-tracker':
      return <ExpenseTrackerTool />;
    case 'tax-calculator':
      return <TaxCalculatorTool />;
  }
};

export interface FBRTaxSlab {
  id: number;
  slabLabel: string;
  minPKR: number;
  maxPKR: number | null;
  ratePercentage: number;
  fixedBaseTaxPKR: number;
  description: string;
  isExempt: boolean;
}

export interface FBRTaxCalculationResult {
  totalProfitPKR: number;
  taxPayablePKR: number;
  netIncomeAfterTaxPKR: number;
  effectiveTaxRate: number;
  slabNumber: number;
  slabName: string;
  isExempt: boolean;
  exemptionRemainingPKR: number;
  calculationBreakdown: string;
}

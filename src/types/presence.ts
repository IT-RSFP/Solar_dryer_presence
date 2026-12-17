export type DryerFamily = "Sahaj" | "Samagra" | "Agraj";
export type CustomerSegment = "Farmers" | "FPOs" | "Others";

export interface SummaryRow {
  fiscal_year: string;
  state_code: string;
  state_name: string;
  dryer_family: DryerFamily;
  customer_segment: CustomerSegment;
  order_count: number;
  total_units: number;
}

export interface DistrictRow {
  fiscal_year: string;
  state_code: string;
  state_name: string;
  district_or_city: string;
  dryer_family: DryerFamily;
  customer_segment: CustomerSegment;
  order_count: number;
  total_units: number;
}

export interface FilterState {
  fiscalYear: string; // "ALL" or "2019-22" | "2022-23" | "2023-24" | "2024-25" | "2025-26"
  dryerFamily: string; // "ALL" or DryerFamily
  customerSegment: string; // "ALL" or CustomerSegment
}
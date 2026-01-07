export interface Sale {
  no: string;
  tanggal: string;
  pembeli: string;
  paket: string;
  ongkir: number;
  total: number;
  affiliate: string;
  qty: number;
  dateObj: Date;
  originalIndex: number;
  isAnomalous?: boolean;
  anomalyReason?: string;
}

export interface Product {
  name: string;
  price: number;
}

export const PRODUCTS: Product[] = [
  { name: 'BDJ', price: 330000 },
  { name: 'BQ Paperback_ID', price: 99000 },
  { name: 'BQ Paperback_EN', price: 447619 },
  { name: 'BQ HardCover_EN', price: 629470 },
];

export interface AffiliateSummary {
  name: string;
  qty: number;
  omzet: number;
  komisi: number;
}

export interface SummaryData {
  totalUnit: number;
  omzetProduk: number;
  uangMasuk: number;
  komisi: number;
  labaBersih: number;
}

export interface UnitBreakdown {
  [key: string]: number;
}

export type Anomaly = {
  index: number;
  reason: string;
};

export type DatePreset = 'all' | 'today' | 'thisWeek' | 'thisMonth' | 'thisYear' | 'lastYear' | 'custom';

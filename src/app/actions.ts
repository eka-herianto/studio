'use server';

import { detectAnomalousSales as detectAnomalousSalesFlow } from '@/ai/flows/detect-anomalous-sales';
import type { Sale, Anomaly } from '@/lib/types';

export async function detectAnomalousSales(
  salesData: Sale[]
): Promise<Anomaly[]> {
  try {
    const formattedSales = salesData.map(sale => ({
      no: sale.no,
      tanggal: sale.tanggal,
      pembeli: sale.pembeli,
      paket: sale.paket,
      ongkir: sale.ongkir,
      total: sale.total,
      affiliate: sale.affiliate,
      qty: sale.qty,
    }));
    
    const anomalies = await detectAnomalousSalesFlow({ salesData: formattedSales });
    return anomalies;
  } catch (error) {
    console.error('Error detecting anomalies:', error);
    return [];
  }
}

'use server';

/**
 * @fileOverview Anomaly detection flow for sales data.
 *
 * - detectAnomalousSales - A function that detects potentially anomalous sales data entries.
 * - DetectAnomalousSalesInput - The input type for the detectAnomalousSales function.
 * - DetectAnomalousSalesOutput - The return type for the detectAnomalousSales function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const DetectAnomalousSalesInputSchema = z.object({
  salesData: z.array(
    z.object({
      no: z.string().optional(),
      tanggal: z.string(),
      pembeli: z.string(),
      paket: z.string(),
      ongkir: z.number(),
      total: z.number(),
      affiliate: z.string(),
      qty: z.number(),
    })
  ).describe('An array of sales data objects.'),
});
export type DetectAnomalousSalesInput = z.infer<typeof DetectAnomalousSalesInputSchema>;

const DetectAnomalousSalesOutputSchema = z.array(
  z.object({
    index: z.number().describe('The index of the anomalous sales data entry in the input array.'),
    reason: z.string().describe('The reason why the sales data entry is considered anomalous.'),
  })
).describe('An array of anomalous sales data entries with their indices and reasons.');
export type DetectAnomalousSalesOutput = z.infer<typeof DetectAnomalousSalesOutputSchema>;

export async function detectAnomalousSales(input: DetectAnomalousSalesInput): Promise<DetectAnomalousSalesOutput> {
  return detectAnomalousSalesFlow(input);
}

const detectAnomalousSalesPrompt = ai.definePrompt({
  name: 'detectAnomalousSalesPrompt',
  input: {schema: DetectAnomalousSalesInputSchema},
  output: {schema: DetectAnomalousSalesOutputSchema},
  prompt: `You are an expert data analyst tasked with identifying anomalous sales data entries.

  Analyze the following sales data and identify any entries that are potentially incorrect or outliers.
  Anomalies can include incorrect categorizations, unusually high or low values, or any other inconsistencies.

  Sales Data:
  {{#each salesData}}
  - Index: {{@index}}, Tanggal: {{tanggal}}, Pembeli: {{pembeli}}, Paket: {{paket}}, Ongkir: {{ongkir}}, Total: {{total}}, Affiliate: {{affiliate}}, Qty: {{qty}}
  {{/each}}

  For each anomalous entry, provide the index from the sales data, and a brief explanation of why it is considered anomalous.
  Return the results in JSON format.
  `,
});

const detectAnomalousSalesFlow = ai.defineFlow(
  {
    name: 'detectAnomalousSalesFlow',
    inputSchema: DetectAnomalousSalesInputSchema,
    outputSchema: DetectAnomalousSalesOutputSchema,
  },
  async input => {
    const {output} = await detectAnomalousSalesPrompt(input);
    return output!;
  }
);

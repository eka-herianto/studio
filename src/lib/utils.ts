import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Sale } from "@/lib/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDate(d: Date | undefined): string {
  if (!d || isNaN(d.getTime()) || d.getTime() === 0) return "-";
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function parseCSV(text: string): Sale[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length < 2) return [];

  const dataLines = lines.slice(1);
  const headerLine = lines[0].toLowerCase();
  const hasNoColumn =
    headerLine.startsWith('"no"') ||
    headerLine.startsWith("no") ||
    headerLine.startsWith('"nomor"') ||
    headerLine.startsWith("nomor");

  const mappedData: Sale[] = [];

  dataLines.forEach((line, index) => {
    const values: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      if (line[i] === '"') {
        inQuotes = !inQuotes;
      } else if (line[i] === "," && !inQuotes) {
        values.push(current.trim().replace(/^"|"$/g, ''));
        current = "";
      } else {
        current += line[i];
      }
    }
    values.push(current.trim().replace(/^"|"$/g, ''));

    const offset = hasNoColumn ? 1 : 0;
    if (values.length >= (7 + offset -1) ) {
      const tanggalStr = values[0 + offset] || "";
      let dateObj = new Date(0);
      if (tanggalStr) {
        const parts = tanggalStr.split(/[\/\-]/); // Handles DD/MM/YYYY and DD-MM-YYYY
        if (parts.length === 3) {
            const day = parseInt(parts[0], 10);
            const month = parseInt(parts[1], 10) - 1;
            const year = parseInt(parts[2], 10);
            if (!isNaN(day) && !isNaN(month) && !isNaN(year)) {
              // Handle cases where year is 2-digits
              const fullYear = year < 100 ? 2000 + year : year;
              dateObj = new Date(fullYear, month, day);
            }
        } else {
            const parsed = Date.parse(tanggalStr);
            if (!isNaN(parsed)) {
                dateObj = new Date(parsed);
            }
        }
      }

      mappedData.push({
        no: hasNoColumn ? values[0] : (index + 1).toString(),
        tanggal: tanggalStr,
        pembeli: values[1 + offset] || "Anonim",
        paket: values[2 + offset] || "-",
        ongkir: parseInt(values[3 + offset]?.replace(/[^0-9]/g, "")) || 0,
        total: parseInt(values[4 + offset]?.replace(/[^0-9]/g, "")) || 0,
        affiliate: values[5 + offset] || "Umum",
        qty: parseInt(values[6 + offset]) || 0,
        dateObj: dateObj,
        originalIndex: index,
      });
    }
  });

  return mappedData;
}

    
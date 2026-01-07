

"use client";

import { useState, useEffect, useMemo, useCallback, ChangeEvent, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ArrowUpDown,
  BarChart,
  Boxes,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  FileUp,
  Loader2,
  PieChart,
  RefreshCw,
  Search,
  Sparkles,
  Wallet,
  X,
  ArrowUp,
  ArrowDown
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { DateRange } from "react-day-picker";
import { addDays, format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, sub, startOfYear, endOfYear, getYear } from "date-fns";


import { Sale, AffiliateSummary, SummaryData, UnitBreakdown, Anomaly, PRODUCTS, DatePreset } from "@/lib/types";
import { parseCSV, formatCurrency, formatDate, cn } from "@/lib/utils";
import { detectAnomalousSales } from "@/app/actions";
import { SummaryCard } from "./summary-card";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Separator } from '@/components/ui/separator';


const DEFAULT_SHEET_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQ0a5B75EHjEtZ4PRATW_y91LLpGWZZsGSOKBy89VeJ5vcZOLhx0xKNsjZgrDT-fETRoI_yfDQltmtp/pub?output=csv";
const ITEMS_PER_PAGE = 20;

type SortKeySales = "dateObj" | "pembeli" | "paket" | "qty" | "total" | "affiliate";
type SortKeyAff = "name" | "qty" | "omzet" | "komisi";


export default function DashboardClient() {
  const [allData, setAllData] = useState<Sale[]>([]);
  const [sheetUrl, setSheetUrl] = useState(DEFAULT_SHEET_URL);
  const [isLoading, setIsLoading] = useState(true);
  const [isDetecting, setIsDetecting] = useState(false);
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [salesSearch, setSalesSearch] = useState("");
  const [selectedPackage, setSelectedPackage] = useState<string>("all");
  const [selectedAffiliate, setSelectedAffiliate] = useState<string>("all");
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [dateRange, setDateRange] = useState<DateRange | undefined>();
  const [salesSort, setSalesSort] = useState<{ key: SortKeySales; dir: "asc" | "desc" }>({ key: "dateObj", dir: "desc" });
  const [currentPageSales, setCurrentPageSales] = useState(1);

  const [affSearch, setAffSearch] = useState("");
  const [affSort, setAffSort] = useState<{ key: SortKeyAff; dir: "asc" | "desc" }>({ key: "qty", dir: "desc" });
  const [currentPageAff, setCurrentPageAff] = useState(1);

  const fetchData = useCallback(async (url: string) => {
    setIsLoading(true);
    try {
      let csvUrl = url;
      if (url.includes('/edit')) {
        csvUrl = url.replace(/\/edit.*$/, '/export?format=csv');
      } else if (url.includes('pubhtml')) {
        csvUrl = url.replace('pubhtml', 'pub?output=csv');
      }
      
      const res = await fetch(csvUrl + (csvUrl.includes('?') ? '&' : '?') + 'cache_bust=' + Date.now());
      if (!res.ok) throw new Error("Failed to fetch spreadsheet data. Check URL and permissions.");
      
      const text = await res.text();
      const parsedData = parseCSV(text);
      setAllData(parsedData);
      toast({ title: "Success", description: `Synced ${parsedData.length} records.` });
    } catch (e: any) {
      toast({ variant: "destructive", title: "Error syncing data", description: e.message });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchData(DEFAULT_SHEET_URL);
  }, [fetchData]);

  const handleOfflineUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsLoading(true);
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const parsedData = parseCSV(text);
        if (parsedData.length === 0) throw new Error("Could not parse CSV or file is empty.");
        setAllData(parsedData);
        toast({ title: "Success", description: `Loaded ${parsedData.length} records from ${file.name}.` });
      } catch (err: any) {
        toast({ variant: "destructive", title: "Error loading file", description: err.message });
      } finally {
        setIsLoading(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
      }
    };
    reader.readAsText(file);
  };

  const handleDetectAnomalies = async () => {
    if (allData.length === 0) {
        toast({ variant: "destructive", title: "No Data", description: "Load data before detecting anomalies."});
        return;
    }
    setIsDetecting(true);
    try {
        const anomalies = await detectAnomalousSales(allData);
        if (anomalies.length === 0) {
            toast({ title: "No Anomalies Found", description: "AI analysis completed. Everything looks good!" });
        } else {
            setAllData(prevData => {
                const newData = [...prevData];
                // Reset previous anomalies
                newData.forEach(d => {
                    d.isAnomalous = false;
                    d.anomalyReason = undefined;
                });
                anomalies.forEach(anomaly => {
                    if (anomaly.index >= 0 && anomaly.index < newData.length) {
                      newData[anomaly.index].isAnomalous = true;
                      newData[anomaly.index].anomalyReason = anomaly.reason;
                    }
                });
                return newData;
            });
            toast({
                title: "Anomalies Detected!",
                description: `AI found ${anomalies.length} potential issue(s). Check the highlighted rows.`,
            });
        }
    } catch (error: any) {
        toast({ variant: "destructive", title: "AI Detection Failed", description: error.message });
    } finally {
        setIsDetecting(false);
    }
  };

  const processedSalesData = useMemo(() => {
    return allData.map(sale => {
      const product = PRODUCTS.find(p => p.name.toLowerCase() === sale.paket.toLowerCase());
      const productPrice = product ? product.price : 0;
      const productRevenue = sale.qty * productPrice;
      const total = productRevenue + sale.ongkir;

      return {
        ...sale,
        total: total
      };
    });
  }, [allData]);


  const { summaryData, unitBreakdown, affiliateSummaries } = useMemo(() => {
    const newSummaryData: SummaryData = { totalUnit: 0, omzetProduk: 0, uangMasuk: 0, komisi: 0, labaBersih: 0 };
    const newUnitBreakdown: UnitBreakdown = {};
    const newAffiliateMap: { [key: string]: { name: string, qty: number, omzet: number } } = {};
    
    processedSalesData.forEach(sale => {
        const product = PRODUCTS.find(p => p.name.toLowerCase() === sale.paket.toLowerCase());
        const productPrice = product ? product.price : 0;
        const productRevenue = sale.qty * productPrice;

        newSummaryData.totalUnit += sale.qty;
        newSummaryData.uangMasuk += sale.total;
        newSummaryData.omzetProduk += productRevenue;
        
        if (sale.paket && sale.paket !== "-") {
            newUnitBreakdown[sale.paket] = (newUnitBreakdown[sale.paket] || 0) + sale.qty;
        }

        const affName = sale.affiliate || "Umum";
        if (!newAffiliateMap[affName]) {
            newAffiliateMap[affName] = { name: affName, qty: 0, omzet: 0 };
        }
        newAffiliateMap[affName].qty += sale.qty;
        newAffiliateMap[affName].omzet += productRevenue;
    });
    
    const commissionRate = 0.10; // 10%
    
    const newAffiliateSummaries: AffiliateSummary[] = Object.values(newAffiliateMap).map(aff => {
      const commission = aff.name !== "Umum" ? aff.omzet * commissionRate : 0;
      return {
        ...aff,
        komisi: commission,
      };
    });

    const totalAffiliateCommission = newAffiliateSummaries.reduce((acc, aff) => acc + aff.komisi, 0);

    newSummaryData.komisi = totalAffiliateCommission;
    newSummaryData.labaBersih = newSummaryData.omzetProduk - newSummaryData.komisi;
    
    return { summaryData: newSummaryData, unitBreakdown: newUnitBreakdown, affiliateSummaries: newAffiliateSummaries };
  }, [processedSalesData]);

  const filteredSalesData = useMemo(() => {
    let data = [...processedSalesData];
    if (salesSearch) {
      data = data.filter(d => 
        d.pembeli.toLowerCase().includes(salesSearch.toLowerCase()) || 
        d.affiliate.toLowerCase().includes(salesSearch.toLowerCase())
      );
    }
    if (selectedPackage && selectedPackage !== "all") {
      data = data.filter(d => d.paket === selectedPackage);
    }
    if (selectedAffiliate && selectedAffiliate !== "all") {
      data = data.filter(d => d.affiliate === selectedAffiliate);
    }
    
    let fromDate: Date | undefined, toDate: Date | undefined;
    const now = new Date();

    if (datePreset !== 'all' && datePreset !== 'custom') {
      switch (datePreset) {
        case 'today':
          fromDate = new Date(now.setHours(0, 0, 0, 0));
          toDate = new Date(now.setHours(23, 59, 59, 999));
          break;
        case 'thisWeek':
          fromDate = startOfWeek(now);
          toDate = endOfWeek(now);
          break;
        case 'thisMonth':
          fromDate = startOfMonth(now);
          toDate = endOfMonth(now);
          break;
        case 'thisYear':
          fromDate = startOfYear(now);
          toDate = endOfYear(now);
          break;
        case 'lastYear':
          const lastYear = getYear(now) - 1;
          fromDate = startOfYear(new Date(lastYear, 0, 1));
          toDate = endOfYear(new Date(lastYear, 11, 31));
          break;
      }
    } else if (datePreset === 'custom' && dateRange) {
        fromDate = dateRange.from;
        toDate = dateRange.to;
    }

    if(fromDate) {
        const finalFromDate = fromDate;
        data = data.filter(d => {
          if (!d.dateObj || isNaN(d.dateObj.getTime())) return false;
          return d.dateObj >= finalFromDate;
        });
    }
    if(toDate) {
      const finalToDate = toDate;
      data = data.filter(d => {
        if (!d.dateObj || isNaN(d.dateObj.getTime())) return false;
        // set time to end of day for toDate
        finalToDate.setHours(23, 59, 59, 999);
        return d.dateObj <= finalToDate;
      });
    }

    data.sort((a, b) => {
      const key = salesSort.key;
      const dir = salesSort.dir === "asc" ? 1 : -1;
      const valA = a[key];
      const valB = b[key];
      if (valA < valB) return -1 * dir;
      if (valA > valB) return 1 * dir;
      return 0;
    });
    return data;
  }, [processedSalesData, salesSearch, selectedPackage, selectedAffiliate, datePreset, dateRange, salesSort]);
  
  const totalFilteredQty = useMemo(() => {
    return filteredSalesData.reduce((sum, sale) => sum + sale.qty, 0);
  }, [filteredSalesData]);


  const paginatedSalesData = useMemo(() => {
    const start = (currentPageSales - 1) * ITEMS_PER_PAGE;
    return filteredSalesData.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredSalesData, currentPageSales]);
  const totalSalesPages = Math.ceil(filteredSalesData.length / ITEMS_PER_PAGE);

  const filteredAffiliateData = useMemo(() => {
    let data = [...affiliateSummaries];
    if (affSearch) {
      data = data.filter(d => d.name.toLowerCase().includes(affSearch.toLowerCase()));
    }
    data.sort((a, b) => {
      const key = affSort.key;
      const dir = affSort.dir === "asc" ? 1 : -1;
      const valA = a[key];
      const valB = b[key];
      if (valA < valB) return -1 * dir;
      if (valA > valB) return 1 * dir;
      return 0;
    });
    return data;
  }, [affiliateSummaries, affSearch, affSort]);

  const paginatedAffiliateData = useMemo(() => {
    const start = (currentPageAff - 1) * ITEMS_PER_PAGE;
    return filteredAffiliateData.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredAffiliateData, currentPageAff]);
  const totalAffPages = Math.ceil(filteredAffiliateData.length / ITEMS_PER_PAGE);
  
  const handleSort = (type: 'sales' | 'aff', key: SortKeySales | SortKeyAff) => {
    if (type === 'sales') {
        const newDir = salesSort.key === key && salesSort.dir === 'asc' ? 'desc' : 'asc';
        setSalesSort({ key: key as SortKeySales, dir: newDir });
    } else {
        const newDir = affSort.key === key && affSort.dir === 'asc' ? 'desc' : 'asc';
        setAffSort({ key: key as SortKeyAff, dir: newDir });
    }
  };

  const handleResetSales = () => {
    setSalesSearch("");
    setSelectedPackage("all");
    setSelectedAffiliate("all");
    setDatePreset('all');
    setDateRange(undefined);
    setSalesSort({ key: 'dateObj', dir: 'desc' });
    setCurrentPageSales(1);
  };
  
  const handleResetAffiliates = () => {
    setAffSearch("");
    setAffSort({ key: 'qty', dir: 'desc' });
    setCurrentPageAff(1);
  };

  const SortableHeader = ({ children, sortKey, type, className, style }: { children: React.ReactNode, sortKey: SortKeySales | SortKeyAff, type: 'sales' | 'aff', className?: string, style?: React.CSSProperties}) => {
    const currentSort = type === 'sales' ? salesSort : affSort;
    const isActive = currentSort.key === sortKey;
    return (
      <TableHead className={cn("cursor-pointer select-none", className)} onClick={() => handleSort(type, sortKey)} style={style}>
        <div className="flex items-center justify-center gap-2 group">
          {children}
          {isActive ? (
            currentSort.dir === 'asc' ? (
              <ArrowUp className="h-4 w-4" />
            ) : (
              <ArrowDown className="h-4 w-4" />
            )
          ) : (
            <ArrowUpDown className="h-4 w-4 opacity-50 group-hover:opacity-100" />
          )}
        </div>
      </TableHead>
    );
  };
  
  const PaginationControls = ({ currentPage, totalPages, onPageChange }: { currentPage: number, totalPages: number, onPageChange: (page: number) => void}) => {
    if (totalPages <= 1) return null;
    return (
      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => onPageChange(currentPage - 1)} disabled={currentPage === 1}><ChevronLeft className="h-4 w-4" /></Button>
        <span className="text-sm text-muted-foreground">Page {currentPage} of {totalPages}</span>
        <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => onPageChange(currentPage + 1)} disabled={currentPage === totalPages}><ChevronRight className="h-4 w-4" /></Button>
      </div>
    );
  }

  const getPackageBadgeClass = (packageName: string) => {
    const name = packageName.toLowerCase();
    if (name.includes('bdj')) return 'bg-blue-100 text-blue-800 border-blue-200';
    if (name.includes('paperback_id')) return 'bg-purple-100 text-purple-800 border-purple-200';
    if (name.includes('paperback_en')) return 'bg-green-100 text-green-800 border-green-200';
    if (name.includes('hardcover_en')) return 'bg-orange-100 text-orange-800 border-orange-200';
    return 'bg-gray-100 text-gray-800 border-gray-200';
  };

  const affiliateOptions = useMemo(() => {
    const uniqueAffiliates = [...new Set(allData.map(item => item.affiliate || "Umum"))];
    return uniqueAffiliates.sort();
  }, [allData]);

  const packageOptions = useMemo(() => {
    return PRODUCTS.map(p => p.name);
  }, []);

  const datePresets = [
    { label: 'Today', value: 'today' },
    { label: 'This Week', value: 'thisWeek' },
    { label: 'This Month', value: 'thisMonth' },
    { label: 'This Year', value: 'thisYear' },
    { label: 'Last Year', value: 'lastYear' },
    { label: 'Custom Range...', value: 'custom' }
  ];

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-primary tracking-tight">BDJ Insights</h1>
          <p className="text-muted-foreground text-sm mt-1">Affiliate Sales Dashboard</p>
        </div>
        <div className="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto">
            <div className="flex items-center gap-2 w-full sm:w-auto">
                <Input
                    type="text"
                    value={sheetUrl}
                    onChange={(e) => setSheetUrl(e.target.value)}
                    placeholder="Google Sheet CSV URL"
                    className="w-full sm:w-64"
                />
                <Button onClick={() => fetchData(sheetUrl)} disabled={isLoading || isDetecting}>
                    {isLoading && !isDetecting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                </Button>
            </div>
            <div className="flex items-center gap-2">
                <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
                    <FileUp className="mr-2 h-4 w-4" /> CSV
                </Button>
                <input type="file" ref={fileInputRef} onChange={handleOfflineUpload} accept=".csv" className="hidden" />
                <Button variant="outline" onClick={handleDetectAnomalies} disabled={isLoading || isDetecting}>
                    {isDetecting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4 text-yellow-400" />}
                    AI Check
                </Button>
            </div>
        </div>
      </header>

      <section id="summary" className="mb-6">
        <div className="grid gap-4 md:grid-cols-5">
            <SummaryCard title="Total Unit" value={summaryData.totalUnit.toLocaleString('id-ID')} icon={<Boxes />} className="bg-blue-500" />
            <SummaryCard title="Omzet Produk" value={formatCurrency(summaryData.omzetProduk)} icon={<BarChart />} className="bg-indigo-600" />
            <SummaryCard title="Uang Masuk" value={formatCurrency(summaryData.uangMasuk)} icon={<Wallet />} className="bg-amber-500" />
            <SummaryCard title="Komisi (10%)" value={formatCurrency(summaryData.komisi)} icon={<CircleDollarSign />} className="bg-pink-600" />
            <SummaryCard title="Laba Bersih" value={formatCurrency(summaryData.labaBersih)} icon={<PieChart />} className="bg-emerald-600" />
        </div>
      </section>

      <section id="unit-breakdown" className="mb-8">
        <Card>
            <CardHeader>
                <CardTitle className="text-lg">Unit Breakdown</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                {Object.keys(unitBreakdown).length > 0 ? (
                    Object.entries(unitBreakdown)
                    .sort(([, a], [, b]) => b - a)
                    .map(([name, count]) => (
                        <div key={name} className="flex items-center gap-2">
                            <span className="text-muted-foreground">{name}:</span>
                            <span className="font-semibold text-primary">{count.toLocaleString('id-ID')} units</span>
                        </div>
                    ))
                ) : (
                    <p className="text-muted-foreground italic">No unit data to display.</p>
                )}
            </CardContent>
        </Card>
      </section>

      <div className="grid gap-8 lg:grid-cols-1">
        <section id="sales-data">
          <Card>
            <CardHeader>
                <CardTitle>Sales Data</CardTitle>
                 <div className="flex flex-col md:flex-row items-center gap-2">
                    <div className="relative w-full md:w-64">
                        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input placeholder="Search..." className="pl-8" value={salesSearch} onChange={e => {setSalesSearch(e.target.value); setCurrentPageSales(1);}}/>
                    </div>
                     <Select value={datePreset} onValueChange={(value) => {
                       setDatePreset(value as DatePreset);
                       if (value !== 'custom') setDateRange(undefined);
                       setCurrentPageSales(1);
                      }}>
                      <SelectTrigger className="w-full md:w-[180px]">
                        <SelectValue placeholder="Filter by Date" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Show All</SelectItem>
                        {datePresets.map(preset => (
                          <SelectItem key={preset.value} value={preset.value}>{preset.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={selectedPackage} onValueChange={value => { setSelectedPackage(value); setCurrentPageSales(1);}}>
                      <SelectTrigger className="w-full md:w-[180px]">
                        <SelectValue placeholder="Filter by Package" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Packages</SelectItem>
                        {packageOptions.map(pkg => <SelectItem key={pkg} value={pkg}>{pkg}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Select value={selectedAffiliate} onValueChange={value => { setSelectedAffiliate(value); setCurrentPageSales(1);}}>
                      <SelectTrigger className="w-full md:w-[180px]">
                        <SelectValue placeholder="Short By Affiliate" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Tampilkan semua</SelectItem>
                        {affiliateOptions.map(aff => <SelectItem key={aff} value={aff}>{aff}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Button variant="ghost" onClick={handleResetSales}><X className="mr-2 h-4 w-4" /> Reset</Button>
                </div>
                 {datePreset === 'custom' && (
                    <Card className="p-4 mt-2">
                      <div className="grid sm:grid-cols-2 gap-4">
                        <div className="grid gap-2">
                            <Label>Start Date</Label>
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button
                                        variant={"outline"}
                                        className={cn(
                                            "justify-start text-left font-normal",
                                            !dateRange?.from && "text-muted-foreground"
                                        )}
                                    >
                                        <CalendarIcon className="mr-2 h-4 w-4" />
                                        {dateRange?.from ? format(dateRange.from, "PPP") : <span>Pick a date</span>}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0" align="start">
                                    <Calendar
                                        mode="single"
                                        selected={dateRange?.from}
                                        onSelect={(day) => setDateRange(prev => ({...prev, from: day}))}
                                        initialFocus
                                    />
                                </PopoverContent>
                            </Popover>
                        </div>
                        <div className="grid gap-2">
                           <Label>End Date</Label>
                           <Popover>
                                <PopoverTrigger asChild>
                                    <Button
                                        variant={"outline"}
                                        className={cn(
                                            "justify-start text-left font-normal",
                                            !dateRange?.to && "text-muted-foreground"
                                        )}
                                    >
                                        <CalendarIcon className="mr-2 h-4 w-4" />
                                        {dateRange?.to ? format(dateRange.to, "PPP") : <span>Pick a date</span>}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0" align="start">
                                    <Calendar
                                        mode="single"
                                        selected={dateRange?.to}
                                        onSelect={(day) => setDateRange(prev => ({...prev, to: day}))}
                                        disabled={{ before: dateRange?.from }}
                                        initialFocus
                                    />
                                </PopoverContent>
                            </Popover>
                        </div>
                      </div>
                    </Card>
                  )}
            </CardHeader>
            <CardContent>
              <div className="rounded-md border">
                <table style={{tableLayout: 'fixed', width: '100%'}}>
                  <TableHeader>
                    <TableRow className="border-b-0 bg-blue-500 hover:bg-blue-600/90">
                      <TableHead className="text-white text-center" style={{width: '5%'}}>No.</TableHead>
                      <SortableHeader sortKey="dateObj" type="sales" className="text-white" style={{width: '12%'}}>Date</SortableHeader>
                      <SortableHeader sortKey="pembeli" type="sales" className="text-white" style={{width: '23%'}}>Buyer</SortableHeader>
                      <SortableHeader sortKey="paket" type="sales" className="text-white" style={{width: '18%'}}>Package</SortableHeader>
                      <SortableHeader sortKey="qty" type="sales" className="text-white" style={{width: '7%'}}>Qty</SortableHeader>
                      <SortableHeader sortKey="total" type="sales" className="text-white" style={{width: '15%'}}>Total</SortableHeader>
                      <SortableHeader sortKey="affiliate" type="sales" className="text-white" style={{width: '20%'}}>Affiliate</SortableHeader>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedSalesData.length > 0 ? (
                      paginatedSalesData.map((sale, index) => (
                        <TooltipProvider key={`${sale.originalIndex}-${sale.pembeli}`}>
                          <TableRow className={sale.isAnomalous ? "bg-destructive/10 hover:bg-destructive/20" : ""}>
                            <TableCell className="text-center">{(currentPageSales - 1) * ITEMS_PER_PAGE + index + 1}</TableCell>
                            <TableCell className="text-center">{formatDate(sale.dateObj)}</TableCell>
                            <TableCell className="font-medium" style={{wordBreak: 'break-word'}}>{sale.isAnomalous ? (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <span className="flex items-center gap-2 cursor-help">{sale.pembeli} <Sparkles className="h-4 w-4 text-yellow-500" /></span>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p className="font-semibold">AI Anomaly Reason:</p>
                                        <p>{sale.anomalyReason}</p>
                                    </TooltipContent>
                                </Tooltip>
                            ) : sale.pembeli}</TableCell>
                            <TableCell className="text-center"><Badge variant="outline" className={cn("font-medium", getPackageBadgeClass(sale.paket))}>{sale.paket}</Badge></TableCell>
                            <TableCell className="text-center">{sale.qty}</TableCell>
                            <TableCell className="text-right font-semibold text-primary">{formatCurrency(sale.total)}</TableCell>
                            <TableCell style={{wordBreak: 'break-word'}}>{sale.affiliate}</TableCell>
                          </TableRow>
                        </TooltipProvider>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                          {isLoading ? "Loading data..." : "No results found."}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </table>
              </div>
              <div className="flex items-center justify-between pt-4">
                 <div className="text-sm text-muted-foreground">
                  {filteredSalesData.length.toLocaleString('id-ID')} records
                  {(selectedAffiliate !== 'all' || selectedPackage !== 'all') && (
                    <span className="ml-4 font-medium text-primary">
                      Total Qty: {totalFilteredQty.toLocaleString('id-ID')}
                    </span>
                  )}
                </div>
                <PaginationControls currentPage={currentPageSales} totalPages={totalSalesPages} onPageChange={setCurrentPageSales} />
              </div>
            </CardContent>
          </Card>
        </section>

        <section id="affiliate-summary">
            <Card>
                <CardHeader>
                    <CardTitle>Affiliate Summary</CardTitle>
                    <div className="flex items-center gap-2">
                        <div className="relative w-full md:w-64">
                            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input placeholder="Search affiliate..." className="pl-8" value={affSearch} onChange={e => {setAffSearch(e.target.value); setCurrentPageAff(1);}} />
                        </div>
                        <Button variant="ghost" onClick={handleResetAffiliates}><X className="mr-2 h-4 w-4" /> Reset</Button>
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="rounded-md border">
                        <table style={{tableLayout: 'fixed', width: '100%'}}>
                            <TableHeader>
                                <TableRow className="border-b-0 bg-green-700 hover:bg-green-800/90">
                                    <TableHead className="text-white text-center" style={{width: '10%'}}>No.</TableHead>
                                    <SortableHeader sortKey="name" type="aff" className="text-white text-center" style={{width: '35%'}}>Affiliate</SortableHeader>
                                    <SortableHeader sortKey="qty" type="aff" className="text-white text-center" style={{width: '15%'}}>Sales Qty</SortableHeader>
                                    <SortableHeader sortKey="omzet" type="aff" className="text-white text-center" style={{width: '20%'}}>Revenue</SortableHeader>
                                    <SortableHeader sortKey="komisi" type="aff" className="text-white text-center" style={{width: '20%'}}>Commission</SortableHeader>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {paginatedAffiliateData.length > 0 ? (
                                    paginatedAffiliateData.map((aff, index) => (
                                        <TableRow key={aff.name}>
                                            <TableCell className="text-center">{(currentPageAff - 1) * ITEMS_PER_PAGE + index + 1}</TableCell>
                                            <TableCell className="font-medium" style={{wordBreak: 'break-word'}}>{aff.name}</TableCell>
                                            <TableCell className="text-right">{aff.qty.toLocaleString('id-ID')}</TableCell>
                                            <TableCell className="text-right">{formatCurrency(aff.omzet)}</TableCell>
                                            <TableCell className="text-right font-semibold text-accent">{formatCurrency(aff.komisi)}</TableCell>
                                        </TableRow>
                                    ))
                                 ) : (
                                    <TableRow>
                                        <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                                            {isLoading ? "Calculating..." : "No affiliates found."}
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </table>
                    </div>
                    <div className="flex items-center justify-between pt-4">
                        <p className="text-sm text-muted-foreground">{filteredAffiliateData.length.toLocaleString('id-ID')} affiliates</p>
                        <PaginationControls currentPage={currentPageAff} totalPages={totalAffPages} onPageChange={setCurrentPageAff} />
                    </div>
                </CardContent>
            </Card>
        </section>
      </div>

      <footer className="text-center text-sm text-muted-foreground mt-12 py-4">
        <p>Powered by BDJ Insights</p>
      </footer>
    </div>
  );
}

    

    

    

    

    

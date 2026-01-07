"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface SummaryCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  className?: string;
}

export function SummaryCard({ title, value, icon, className }: SummaryCardProps) {
  return (
    <Card className={cn("shadow-lg border-none text-primary-foreground flex-shrink-0", className)}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-primary-foreground/80">{title}</CardTitle>
        <div className="text-primary-foreground/80">{icon}</div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
      </CardContent>
    </Card>
  );
}

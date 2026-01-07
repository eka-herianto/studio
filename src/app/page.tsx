import DashboardClient from '@/components/dashboard/dashboard-client';
import { Toaster } from "@/components/ui/toaster"

export default function Home() {
  return (
    <>
      <DashboardClient />
      <Toaster />
    </>
  );
}

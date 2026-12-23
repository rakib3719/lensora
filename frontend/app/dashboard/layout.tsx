import { DashboardAuthGuard } from '@/components/layout/dashboard-auth-guard';
import { Header } from '@/components/layout/header';
import { Sidebar } from '@/components/layout/sidebar';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardAuthGuard>
      <div className="h-screen w-full overflow-hidden bg-[#0D0D0D] text-[#FAFAFA] flex selection:bg-[#FF6B2C]/30 selection:text-[#FAFAFA]">
        <Sidebar />

        <div className="flex flex-col flex-1 min-w-0 h-full overflow-hidden">
          <Header />
          <main className="flex-1 overflow-y-auto overflow-x-hidden">
            <div className="px-4 py-6 sm:px-7 sm:py-7 lg:px-9 lg:py-8 max-w-[1440px] w-full mx-auto">
              {children}
            </div>
          </main>
        </div>
      </div>
    </DashboardAuthGuard>
  );
}

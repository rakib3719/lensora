import { Header } from '@/components/layout/header';
import { Sidebar } from '@/components/layout/sidebar';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen w-full bg-[#09090B] text-[#F9F8F6] flex selection:bg-[#F26716]/30 selection:text-[#F9F8F6] relative overflow-x-hidden">
      {/* Subtle studio ember ambient glow */}
      <div
        className="pointer-events-none fixed top-[-18%] right-[-10%] h-[420px] w-[420px] rounded-full bg-[#F26716]/[0.06] blur-[150px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed bottom-[-20%] left-[12%] h-[340px] w-[340px] rounded-full bg-[#F26716]/[0.035] blur-[140px]"
        aria-hidden="true"
      />

      <Sidebar />

      <div className="relative z-10 flex flex-col flex-1 min-w-0">
        <Header />
        <main className="flex-1 px-4 py-6 sm:px-7 sm:py-7 lg:px-9 lg:py-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

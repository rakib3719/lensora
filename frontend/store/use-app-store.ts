import { create } from 'zustand';

interface AppState {
  mobileSidebarOpen: boolean;
  desktopSidebarCollapsed: boolean;
  setMobileSidebarOpen: (open: boolean) => void;
  toggleMobileSidebar: () => void;
  toggleDesktopSidebar: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  mobileSidebarOpen: false,
  desktopSidebarCollapsed: false,
  setMobileSidebarOpen: (open) => set({ mobileSidebarOpen: open }),
  toggleMobileSidebar: () => set((state) => ({ mobileSidebarOpen: !state.mobileSidebarOpen })),
  toggleDesktopSidebar: () =>
    set((state) => ({ desktopSidebarCollapsed: !state.desktopSidebarCollapsed })),
}));

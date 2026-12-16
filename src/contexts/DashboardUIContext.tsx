"use client";
import { createContext, useCallback, useContext, useState, useMemo, useRef } from "react";
import { usePathname } from "next/navigation";

type TimeFilter = "daily" | "monthly" | "annual";

/** Decides what to do with a navigation: call `proceed` now, later or never. */
export type LeaveGuard = (destination: string, proceed: () => void) => void;

interface DashboardUIContextValue {
  /** @deprecated Use URL param ?range= via useDateRangeParam instead. Remove in Phase B. */
  timeFilter: TimeFilter;
  /** @deprecated Use URL param ?range= via useDateRangeParam instead. Remove in Phase B. */
  setTimeFilter: (f: TimeFilter) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  activeSection: string;
  /** For a page with unsaved work. Pass null to remove it. */
  setLeaveGuard: (guard: LeaveGuard | null) => void;
  /** Every navigation of the shell goes through here. Without a guard it just proceeds. */
  confirmLeave: LeaveGuard;
}

const DashboardUIContext = createContext<DashboardUIContextValue | null>(null);

export function DashboardUIProvider({ children }: { children: React.ReactNode }) {
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("monthly");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname();
  // A ref: changing the guard must not render the whole shell.
  const leaveGuard = useRef<LeaveGuard | null>(null);
  const setLeaveGuard = useCallback((guard: LeaveGuard | null) => {
    leaveGuard.current = guard;
  }, []);
  const confirmLeave = useCallback<LeaveGuard>((destination, proceed) => {
    if (leaveGuard.current) leaveGuard.current(destination, proceed);
    else proceed();
  }, []);
  // e.g. /dashboard/overview → "overview"
  const activeSection = pathname.split("/").pop() ?? "overview";

  const value = useMemo(
    () => ({ timeFilter, setTimeFilter, sidebarOpen, setSidebarOpen, activeSection, setLeaveGuard, confirmLeave }),
    [timeFilter, sidebarOpen, activeSection, setLeaveGuard, confirmLeave]
  );

  return (
    <DashboardUIContext.Provider value={value}>
      {children}
    </DashboardUIContext.Provider>
  );
}

export function useDashboardUI() {
  const ctx = useContext(DashboardUIContext);
  if (!ctx) throw new Error("useDashboardUI must be used within DashboardUIProvider");
  return ctx;
}

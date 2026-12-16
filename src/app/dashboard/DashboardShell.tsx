"use client";
import { Suspense } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { DashboardDataProvider, useDashboardData } from "@/contexts/DashboardDataContext";
import { DashboardUIProvider, useDashboardUI } from "@/contexts/DashboardUIContext";
import Sidebar from "@/app/components/Dashboard/Sidebar";
import DashboardHeader from "@/app/components/Dashboard/DashboardHeader";
import Loader from "@/app/components/Loader/loader";
import { ClientToast } from "./ClientToast";
import { DashboardErrorBoundary } from "./DashboardErrorBoundary";
import { createClient } from "@/app/utils/supabase/client";
import type { Role } from "@/lib/permissions";
import { requiredSectionFor, defaultRouteForRole } from "@/lib/permissions";
import { clearOrderDraft } from "@/lib/linea-credito/draft";
import { useEffect } from "react";

const LOGIN_HREF = "/login";

interface DashboardShellProps {
  children: React.ReactNode;
  initialRole: Role;
  initialAllowedSections: string[];
  initialUserId: string;
  initialPmGids?: string[] | null;
  companyName?: string | null;
}

function ShellInner({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { dataLoading, allowedSections, userRole, userId } = useDashboardData();
  const { sidebarOpen, setSidebarOpen, confirmLeave } = useDashboardUI();

  useEffect(() => {
    if (!userRole || !allowedSections) return;
    const required = requiredSectionFor(pathname);
    if (required && !allowedSections.includes(required)) {
      router.replace(defaultRouteForRole(userRole));
    }
  }, [pathname, allowedSections, userRole, router]);

  const sidebarVariant = pathname.startsWith("/dashboard/settings") ? "settings" : "dashboard";

  // PM client detail pages render their own header (ClientHeader) — hide the
  // global one to avoid the "doble header" feel and reclaim vertical space.
  const isPmClientRoute = /^\/dashboard\/pm\/[^/]+$/.test(pathname);

  // Línea de Crédito pages carry their own title, as in their design.
  const hasOwnTitle = pathname.startsWith("/dashboard/linea-credito");

  const logout = async () => {
    clearOrderDraft(userId);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push(LOGIN_HREF);
  };

  const handleLogout = () => confirmLeave(LOGIN_HREF, logout);

  return (
    <div className="min-h-screen bg-secondary lg:flex flex-row">
      <Sidebar
        mobile={false}
        variant={sidebarVariant}
        onLogout={handleLogout}
      />

      <AnimatePresence>
        {sidebarOpen && (
          <Sidebar
            mobile={true}
            variant={sidebarVariant}
            onLogout={handleLogout}
          />
        )}
      </AnimatePresence>

      <div className="w-full">
        {!isPmClientRoute && (
          <Suspense>
            <DashboardHeader mobileOnly={hasOwnTitle} />
          </Suspense>
        )}

        <main className={isPmClientRoute ? "" : "p-4 lg:p-6"}>
          {dataLoading ? (
            <Loader />
          ) : (
            <AnimatePresence mode="wait" key={pathname}>
              {children}
            </AnimatePresence>
          )}
        </main>
      </div>

      <ClientToast />
    </div>
  );
}

export default function DashboardShell({
  children,
  initialRole,
  initialAllowedSections,
  initialUserId,
  initialPmGids,
  companyName,
}: DashboardShellProps) {
  return (
    <DashboardErrorBoundary>
      <DashboardDataProvider
        initialRole={initialRole}
        initialAllowedSections={initialAllowedSections}
        initialUserId={initialUserId}
        initialPmGids={initialPmGids}
        companyName={companyName}
      >
        <DashboardUIProvider>
          <ShellInner>{children}</ShellInner>
        </DashboardUIProvider>
      </DashboardDataProvider>
    </DashboardErrorBoundary>
  );
}

"use client";
import { createContext, useContext, useMemo } from "react";
import { useClientData } from "@/hooks/useClientData";
import { useAnalyticsData } from "@/hooks/useAnalyticsData";
import type { Role } from "@/lib/permissions";

interface DashboardDataProviderProps {
  children: React.ReactNode;
  initialRole: Role;
  initialAllowedSections: string[];
  initialUserId: string;
  initialPmGids?: string[] | null;
  /** Company of an external Línea de Crédito client; null for every other role. */
  companyName?: string | null;
}

const DashboardDataContext = createContext<any | null>(null);

export function DashboardDataProvider({
  children,
  initialRole,
  initialAllowedSections,
  initialUserId,
  initialPmGids,
  companyName = null,
}: DashboardDataProviderProps) {
  const {
    clients,
    selectedClient,
    setSelectedClient,
    userRole,
    allowedSections,
    profile,
    loading: clientLoading,
    error: clientError,
    refetch,
  } = useClientData({ initialPmGids });

  const {
    socialInsights,
    websiteAnalytics,
    socialDemographics,
    loading: analyticsLoading,
    error: analyticsError,
  } = useAnalyticsData(selectedClient?.clientId ?? null);

  const value = useMemo(
    () => ({
      role: userRole ?? initialRole,
      allowedSections: allowedSections ?? initialAllowedSections,
      userId: initialUserId,
      companyName,
      clients,
      selectedClient,
      setSelectedClient,
      profile,
      userRole: userRole ?? initialRole,
      socialInsights,
      websiteAnalytics,
      socialDemographics,
      dataLoading: clientLoading || analyticsLoading,
      dataError: clientError || analyticsError,
      refetch,
    }),
    [
      userRole,
      allowedSections,
      companyName,
      clients,
      selectedClient,
      profile,
      socialInsights,
      websiteAnalytics,
      socialDemographics,
      clientLoading,
      analyticsLoading,
      clientError,
      analyticsError,
    ]
  );

  return (
    <DashboardDataContext.Provider value={value}>
      {children}
    </DashboardDataContext.Provider>
  );
}

export function useDashboardData() {
  const ctx = useContext(DashboardDataContext);
  if (!ctx) throw new Error("useDashboardData must be used within DashboardDataProvider");
  return ctx;
}

"use client";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { RxDashboard } from "react-icons/rx";
import { FiGlobe, FiDollarSign, FiMessageSquare, FiUser, FiShield, FiArrowLeft, FiShare2, FiBriefcase, FiClipboard, FiUsers, FiSettings, FiBarChart2, FiPlus, FiList } from "react-icons/fi";
import { LuSparkles, LuSun as Sun, LuMoon as Moon, LuSettings as Settings, LuLogOut as LogOut, LuUser as User, LuChevronsUpDown as ChevronsUpDown, LuCheck as Check, LuBuilding2 as Building2, LuChevronDown as ChevronDown } from "react-icons/lu";
import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
  DropdownMenuGroup,
} from "@/components/ui/dropdown-menu";
import UserMenu from "./UserMenu";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useDashboardData } from "@/contexts/DashboardDataContext";
import { useDashboardUI } from "@/contexts/DashboardUIContext";
import { navigation } from "@/app/components/Dashboard/data/dataProcessors";

const iconMap = {
  RxDashboard,
  FiGlobe,
  FiDollarSign,
  FiMessageSquare,
  FiUser,
  FiShield,
  FiArrowLeft,
  FiShare2,
  FiBriefcase,
  FiClipboard,
  FiUsers,
  FiSettings,
  FiBarChart2,
  FiPlus,
  FiList,
  LuSparkles,
};

const CompanySwitcher = ({ clients, selectedClient, onClientChange, mobile, userRole }) => {
  const [open, setOpen] = useState(false);
  
  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          className={cn(
            "w-full flex items-center justify-between rounded-xl transition-all duration-200",
            "hover:bg-accent/50 focus:outline-none focus:ring-2 focus:ring-primary/30",
            "border border-border/50 hover:border-border",
            mobile ? "p-4" : "px-4 py-3"
          )}
        >
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-linear-to-br from-primary/10 to-primary/5 border border-primary/20 shadow-sm">
              {selectedClient?.logo_url ? (
                <img
                  src={selectedClient.logo_url}
                  alt={selectedClient.company_name}
                  className="h-full w-full object-cover rounded-lg"
                />
              ) : (
                <Building2 className="h-5 w-5 text-primary" />
              )}
            </div>
            <div className="grid flex-1 text-left leading-tight">
              <span className="truncate font-semibold text-foreground text-base">
                {selectedClient?.company_name || "Seleccionar Empresa"}
              </span>
            </div>
          </div>
          <ChevronsUpDown className="ml-auto h-4 w-4 text-muted-foreground/70 transition-transform duration-200" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="w-[280px] rounded-xl border border-border/50 shadow-xl backdrop-blur-sm bg-background/95 p-2"
        align="start"
        side={mobile ? "bottom" : "right"}
        sideOffset={8}
      >
        <DropdownMenuLabel className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          {userRole === 'pm' ? 'Mis clientes' : 'Teams'}
        </DropdownMenuLabel>
        {clients.length === 0 && (
          <div className="px-3 py-6 text-center">
            <p className="text-sm text-muted-foreground">
              {userRole === 'pm'
                ? 'Sin clientes asignados'
                : 'No hay clientes disponibles'}
            </p>
            {userRole === 'pm' && (
              <p className="text-xs text-muted-foreground/70 mt-1">
                Contactá a un admin para que te asigne proyectos.
              </p>
            )}
          </div>
        )}
        <DropdownMenuGroup className="max-h-[320px] overflow-y-auto space-y-1 scrollbar-themed pr-1">
          {clients.map((client) => {
            const isSelected = selectedClient?.id === client.id;
            return (
              <DropdownMenuItem
                key={client.id}
                onClick={() => {
                  onClientChange(client.id);
                  setOpen(false);
                }}
                className={cn(
                  "gap-3 p-3 cursor-pointer rounded-lg transition-all duration-200",
                  "hover:bg-accent/50 focus:bg-accent/50",
                  "group relative overflow-hidden",
                  isSelected && "bg-primary/5 hover:bg-primary/10"
                )}
              >
                <div className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-lg border transition-all duration-200",
                  "bg-linear-to-br shadow-sm",
                  isSelected 
                    ? "from-primary/20 to-primary/10 border-primary/30" 
                    : "from-accent/50 to-accent/30 border-border/50 group-hover:border-border"
                )}>
                  {client.logo_url ? (
                    <img
                      src={client.logo_url}
                      alt={client.company_name}
                      className="h-full w-full object-cover rounded-lg"
                    />
                  ) : (
                    <Building2 className={cn(
                      "h-4 w-4 transition-colors duration-200",
                      isSelected ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
                    )} />
                  )}
                </div>
                <div className="flex-1 overflow-hidden flex items-center gap-2">
                  <p className={cn(
                    "text-sm font-medium truncate transition-colors duration-200 flex-1",
                    isSelected ? "text-foreground" : "text-foreground/90 group-hover:text-foreground"
                  )}>
                    {client.company_name}
                  </p>
                  {client.status === 'green'  && <span className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0" />}
                  {client.status === 'yellow' && <span className="w-2 h-2 rounded-full bg-amber-500 flex-shrink-0" />}
                  {client.status === 'red'    && <span className="w-2 h-2 rounded-full bg-red-500   flex-shrink-0" />}
                </div>
                {isSelected && (
                  <motion.div
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                  >
                    <Check className="h-4 w-4 text-primary" />
                  </motion.div>
                )}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuGroup>
        <DropdownMenuSeparator className="my-2" />
        {userRole === 'admin_global' && (
          <>
            <DropdownMenuItem className="gap-3 p-3 cursor-pointer rounded-lg hover:bg-accent/50 transition-all duration-200 group">
              <Link href="/admin/create-client" className="flex items-center gap-3 w-full">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-dashed border-border/50 group-hover:border-primary/50 transition-colors duration-200">
                  <Building2 className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors duration-200" />
                </div>
                <span className="text-sm font-medium text-muted-foreground group-hover:text-foreground transition-colors duration-200">
                  Agregar Cliente
                </span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem className="gap-3 p-3 cursor-pointer rounded-lg hover:bg-accent/50 transition-all duration-200 group">
              <Link href="/admin/invite-user" className="flex items-center gap-3 w-full">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-dashed border-border/50 group-hover:border-primary/50 transition-colors duration-200">
                  <User className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors duration-200" />
                </div>
                <span className="text-sm font-medium text-muted-foreground group-hover:text-foreground transition-colors duration-200">
                  Invitar Usuario
                </span>
              </Link>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const NavGroup = ({ item, idx, pathname, onNavigate }) => {
  const Icon = iconMap[item.icon];
  // Generalized from a hardcoded "/dashboard/chatbot" check so any group
  // (e.g. the "Paid Media" group carrying id 'reportes') highlights/expands
  // based on its own children's routes, not just the Bot group's.
  const groupActive = item.children?.some((c) => pathname?.startsWith(c.href)) ?? false;
  const [manualOpen, setManualOpen] = useState(false);
  const open = manualOpen || groupActive;

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: idx * 0.08, duration: 0.3 }}
    >
      <button
        onClick={() => setManualOpen((o) => !o)}
        className={`relative group flex w-full items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
          groupActive
            ? "bg-primary/10 text-primary font-semibold"
            : "text-muted-foreground hover:bg-primary/10 hover:text-primary font-medium"
        }`}
      >
        <Icon className="w-5 h-5" />
        <span className="text-base">{item.name}</span>
        <ChevronDown
          className={`ml-auto w-4 h-4 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="mt-1 ml-4 flex flex-col gap-1 border-l border-border pl-3">
              {item.children.map((child) => {
                const childActive = pathname?.startsWith(child.href);
                return (
                  <button
                    key={child.id}
                    onClick={() => onNavigate(child.href)}
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all duration-200 ${
                      childActive
                        ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                        : "text-muted-foreground hover:bg-primary/10 hover:text-primary font-medium"
                    }`}
                  >
                    {child.name}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

const Sidebar = ({
  mobile,
  onLogout,
  variant = "dashboard",
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const { profile, clients, selectedClient, setSelectedClient, userRole, allowedSections, companyName } = useDashboardData();
  const { sidebarOpen, setSidebarOpen, activeSection, confirmLeave } = useDashboardUI();

  const handleClientChange = (id) => {
    const c = clients.find((cl) => cl.id === id);
    if (!c) return;
    setSelectedClient(c);

    // For PMs the dropdown IS the "open this client's tracker" gesture —
    // always route them to /dashboard/pm/[id]. For admin_global, just
    // change context and keep them on their current section.
    if (userRole === 'pm') {
      router.push(`/dashboard/pm/${id}`);
      return;
    }

    // For other roles, only navigate when already inside the PM tracker
    // (so changing client from a client tracker switches to the new one).
    if (pathname?.startsWith('/dashboard/pm/')) {
      router.push(`/dashboard/pm/${id}`);
      return;
    }

    // Same idea for the CRM: switching clients from inside the CRM mirrors
    // the pick into `?client=`, which `resolveClientId` (server-side) honors
    // only for admin_global. `replace`, not `push`, so the switcher doesn't
    // pile up history entries the way a normal navigation would.
    if (pathname?.startsWith('/dashboard/chatbot/crm')) {
      router.replace(`/dashboard/chatbot/crm?client=${id}`);
    }
  };

  const dashboardNavigation = navigation;
  // SSR-safe theme: stable initial value, then sync from DOM/localStorage after mount.
  // Reading client-only state during render causes useId hydration drift in Radix,
  // which cascades to React #310 in React 19.
  const [theme, setTheme] = useState('light');
  const [themeReady, setThemeReady] = useState(false);

  useEffect(() => {
    if (document.documentElement.classList.contains('dark')) {
      setTheme('dark');
    } else {
      const saved = localStorage.getItem('theme');
      if (saved) setTheme(saved);
    }
    setThemeReady(true);
  }, []);

  useEffect(() => {
    if (!themeReady) return;
    const root = window.document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
      localStorage.setItem('theme', 'dark');
    } else {
      root.classList.remove("dark");
      localStorage.setItem('theme', 'light');
    }
  }, [theme, themeReady]);

  // The entrance stagger needs a per-item delay, but that same delay must NOT
  // leak into hover-in/out transitions. Once the stagger has played, flip this
  // flag so every interactive transition is snappy (no delay).
  const [navMounted, setNavMounted] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setNavMounted(true), 700);
    return () => clearTimeout(t);
  }, []);

  const showSwitcher = ['admin_global', 'cm', 'pm'].includes(userRole);

  return (
    <div className={`${mobile ? 'fixed inset-0 z-50 lg:hidden' : 'hidden lg:flex'}`}>
      {mobile && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-background/80 backdrop-blur-sm"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <motion.div
        initial={mobile ? { x: -280 } : false}
        animate={{ x: 0 }}
        exit={mobile ? { x: -280 } : {}}
        transition={{ type: "spring", damping: 25, stiffness: 200 }}
        className={`${
          mobile ? 'fixed left-0 top-0 bottom-0 w-72' : 'w-72 h-screen sticky top-0'
        } bg-background border-r border-border flex flex-col ${mobile ? 'z-50 shadow-2xl' : ''}`}
      >
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="w-full px-4 border-b border-border h-[95px] flex items-center"
        >
          {showSwitcher ? (
            <CompanySwitcher
              clients={clients}
              selectedClient={selectedClient}
              onClientChange={handleClientChange}
              mobile={mobile}
              userRole={userRole}
            />
          ) : (
            <div className="flex items-center gap-3">
              {/* The V of the mark is black on light and white on dark. */}
              <Image
                src="/logo-avalon.png"
                alt="Avalon Logo"
                width={40}
                height={40}
                className="object-contain dark:hidden"
              />
              <Image
                src="/logo-avalon-dark.png"
                alt="Avalon Logo"
                width={40}
                height={40}
                className="hidden object-contain dark:block"
              />
              <div className="min-w-0">
                <h1 className="text-xl font-semibold text-primary">{companyName ? 'Avalon One' : 'Avalon'}</h1>
                {companyName && (
                  <p className="truncate text-sm text-muted-foreground">{companyName}</p>
                )}
              </div>
            </div>
          )}
        </motion.div>

        <nav className="flex-1 flex flex-col p-4">
          <div className="flex flex-col gap-2">
            {(variant === "settings"
              ? [
                  { id: "profile", name: "Perfil", icon: "FiUser" },
                  { id: "security", name: "Seguridad", icon: "FiShield" }
                ]
              : (allowedSections
                  ? dashboardNavigation
                      .filter(item => allowedSections.includes(item.section ?? item.id))
                      // Top-level filtering above only gates the group itself
                      // (e.g. 'reportes'); children are never filtered by the
                      // line above. Without this, an unfinished child route
                      // (Clientes) would render for every user who has the
                      // parent group, defeating the "ships invisible" design
                      // (D-H). `!c.section` is load-bearing: it is the default
                      // that keeps existing section-less children (Bot group)
                      // rendering exactly as before this change.
                      .map(item =>
                        item.children
                          ? {
                              ...item,
                              children: item.children.filter(
                                c => !c.section || allowedSections.includes(c.section)
                              ),
                            }
                          : item
                      )
                      // Drop a group entirely once none of its children survive
                      // the filter above, so an empty parent never renders.
                      .filter(item => !item.children || item.children.length > 0)
                  : dashboardNavigation)
            ).map((item, idx) => {
              if (item.children) {
                return (
                  <NavGroup
                    key={item.id}
                    item={item}
                    idx={idx}
                    pathname={pathname}
                    onNavigate={(href) => {
                      setSidebarOpen(false);
                      confirmLeave(href, () => router.push(href));
                    }}
                  />
                );
              }

              const Icon = iconMap[item.icon];
              // Derive active state from the href (the real source of truth for
              // "where am I"), not from the RBAC id — these diverge when the URL
              // slug differs from the section key (e.g. /agente-ia vs id 'agent_ia').
              // Fall back to activeSection for href-less items (settings variant).
              const isActive = item.href
                ? pathname === item.href || pathname?.startsWith(`${item.href}/`)
                : activeSection === item.id;

              return (
                <motion.button
                  key={item.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={navMounted ? { duration: 0.15 } : { delay: idx * 0.08, duration: 0.3 }}
                  whileHover={{ x: 4 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    setSidebarOpen(false);
                    if (item.href) confirmLeave(item.href, () => router.push(item.href));
                  }}
                  className={`relative group flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                    isActive
                      ? "bg-primary text-primary-foreground font-semibold shadow-md shadow-primary/20"
                      : "text-muted-foreground hover:bg-primary/10 hover:text-primary font-medium"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-base">{item.name}</span>
                </motion.button>
              );
            })}
          </div>
          <div className="mt-auto">
          {variant === "settings" && (
            <motion.button
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3 }}
              whileHover={{ x: -4 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => router.push("/dashboard")}
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-primary font-bold bg-primary/5 hover:bg-primary/10 transition-all duration-200 mb-4 w-full"
              >
              <FiArrowLeft className="w-5 h-5" />
              <span>Volver al Dashboard</span>
            </motion.button>
          )}
          </div>
        </nav>

        <div className="p-4 border-t border-border">
          <UserMenu onLogout={onLogout} theme={theme} setTheme={setTheme} profile={profile} />
        </div>
      </motion.div>
    </div>
  );
};

export default Sidebar;
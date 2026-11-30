import {
  Building2,
  FileText,
  Handshake,
  LayoutDashboard,
  type LucideIcon,
  Package,
  Tags,
  Users,
} from "lucide-react";

import type { AdminRole } from "@/lib/auth/get-current-profile";

export type AdminNavigationItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  roles: AdminRole[];
  available: boolean;
};

// Most frequent first: products are the daily task for both roles; user
// access, the least frequent and most sensitive, comes last.
export const adminNavigationItems: AdminNavigationItem[] = [
  {
    href: "/admin",
    label: "Inicio",
    icon: LayoutDashboard,
    roles: ["SUPER_ADMIN", "ASSOCIATION_ADMIN"],
    available: true,
  },
  {
    href: "/admin/products",
    label: "Productos",
    icon: Package,
    roles: ["SUPER_ADMIN", "ASSOCIATION_ADMIN"],
    available: true,
  },
  {
    href: "/admin/association",
    label: "Mi asociación",
    icon: Building2,
    roles: ["ASSOCIATION_ADMIN"],
    available: true,
  },
  {
    href: "/admin/associations",
    label: "Asociaciones",
    icon: Building2,
    roles: ["SUPER_ADMIN"],
    available: true,
  },
  {
    href: "/admin/categories",
    label: "Categorías",
    icon: Tags,
    roles: ["SUPER_ADMIN"],
    available: true,
  },
  {
    href: "/admin/content",
    label: "Contenido",
    icon: FileText,
    roles: ["SUPER_ADMIN"],
    available: true,
  },
  {
    href: "/admin/sponsors",
    label: "Patrocinadores",
    icon: Handshake,
    roles: ["SUPER_ADMIN"],
    available: true,
  },
  {
    href: "/admin/users",
    label: "Usuarios",
    icon: Users,
    roles: ["SUPER_ADMIN"],
    available: true,
  },
];

export function getAdminNavigation(role: AdminRole) {
  return adminNavigationItems.filter((item) => item.roles.includes(role));
}

/** On phones, the first three destinations are tabs; the rest go under «Más». */
export const ADMIN_TAB_COUNT = 3;

export function isActiveAdminPath(pathname: string, href: string) {
  return href === "/admin"
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);
}

export const adminRoleLabels: Record<AdminRole, string> = {
  SUPER_ADMIN: "Superadministrador",
  ASSOCIATION_ADMIN: "Administrador de asociación",
};

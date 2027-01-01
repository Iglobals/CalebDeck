import type { RouteObject } from "react-router";
import { AdminRoleWrapper } from './layouts/RoleWrappers';
import { RouteErrorBoundary } from './components/RouteErrorBoundary';
import { lazyWithRetry, lazyRoute } from '../utils/lazyWithRetry';
// --- Lazy Load Admin Pages ---
const AdminLogin = lazyWithRetry(() => import("./pages/admin/AdminLogin"), "AdminLogin");
const AdminDashboard = lazyWithRetry(() => import("./pages/admin/AdminDashboard"), "AdminDashboard");
const AdminOrders = lazyWithRetry(() => import("./pages/admin/AdminOrders"), "AdminOrders");
const RiderManagement = lazyWithRetry(() => import("./pages/admin/RiderManagement"), "RiderManagement");
const MenuManagement = lazyWithRetry(() => import("./pages/admin/MenuManagement"), "MenuManagement");
const AdminAnalytics = lazyWithRetry(() => import("./pages/admin/AdminAnalytics"), "AdminAnalytics");
const AdminOrderHistory = lazyWithRetry(() => import("./pages/admin/AdminOrderHistory"), "AdminOrderHistory");
const AdminSetup = lazyWithRetry(() => import("./pages/admin/AdminSetup"), "AdminSetup");
const SeedData = lazyWithRetry(() => import("./pages/admin/SeedData"), "SeedData");
const AdminReviews = lazyWithRetry(() => import("./pages/admin/AdminReviews"), "AdminReviews");
const AdminMartInventory = lazyWithRetry(() => import("./pages/admin/AdminMartInventory"), "AdminMartInventory");
const AdminMartOrders = lazyWithRetry(() => import("./pages/admin/AdminMartOrders"), "AdminMartOrders");
const AdminFashion = lazyWithRetry(() => import("./pages/admin/AdminFashion"), "AdminFashion");
const AdminFashionOrders = lazyWithRetry(() => import("./pages/admin/AdminFashionOrders"), "AdminFashionOrders");


export function createAdminRoutes(legacy = false): RouteObject[] {
    return [
      { path: "/admin/login", Component: AdminLogin, errorElement: <RouteErrorBoundary /> },
      ...(legacy ? [{ path: "/admin/setup", Component: AdminSetup, errorElement: <RouteErrorBoundary /> }] : []),
      {
        path: "/admin",
        element: <AdminRoleWrapper />,
        errorElement: <RouteErrorBoundary />,
        children: [
          { index: true, Component: AdminDashboard },
          { path: "caleb-life", lazy: lazyRoute(() => import('./pages/admin/AdminCalebLife'), "AdminCalebLife") },
          { path: "monitoring", lazy: lazyRoute(() => import('./pages/admin/AdminMonitoring'), "AdminMonitoring") },
          { path: "orders", Component: AdminOrders },
          { path: "riders", Component: RiderManagement },
          { path: "menu", Component: MenuManagement },
          { path: "analytics", Component: AdminAnalytics },
          { path: "history", Component: AdminOrderHistory },
          { path: "reviews", Component: AdminReviews },
          { path: "directory", lazy: lazyRoute(() => import('./pages/admin/AdminDirectory'), "AdminDirectory") },
          { path: "settings", lazy: lazyRoute(() => import('./pages/admin/AdminSettings'), "AdminSettings") },
          ...(legacy ? [{ path: "seed", Component: SeedData }] : []),
          { path: "mart/inventory", Component: AdminMartInventory },
          { path: "mart/orders", Component: AdminMartOrders },
          { path: "fashion", Component: AdminFashion },
          { path: "fashion/orders", Component: AdminFashionOrders },
          { path: "calebnet", lazy: lazyRoute(() => import('./pages/admin/AdminCalebNet'), "AdminCalebNet") },
          { path: "batches", lazy: lazyRoute(() => import('./pages/admin/AdminBatchManager'), "AdminBatchManager") },
          { path: "business", lazy: lazyRoute(() => import('./pages/admin/AdminBusiness'), "AdminBusiness") },
          { path: "archive", lazy: lazyRoute(() => import('./pages/admin/AdminArchive'), "AdminArchive") },
        ]
      },

    ];
}

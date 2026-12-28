import { createBrowserRouter } from "react-router";
import { Suspense } from 'react';
import { RiderRoleWrapper } from './layouts/RoleWrappers';
import StudentRoleWrapper from './layouts/StudentRoleWrapper';
import { IconGate } from './layouts/IconGate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { RouteErrorBoundary, FriendlyErrorFallback } from './components/RouteErrorBoundary';
import { DiscontinuedServicePage } from './components/DiscontinuedServicePage';
import { RootWrapper } from './components/RootWrapper';
import { Logo } from './components/design-system/Logo';
import { lazyWithRetry, lazyRoute, installVitePreloadErrorHandler } from '../utils/lazyWithRetry';
import { createAdminRoutes } from './adminRoutes';
import LandingPage from './pages/student/LandingPage';

installVitePreloadErrorHandler();

// --- Lazy Load Student Pages ---
const OrderSuccess = lazyWithRetry(() => import("./pages/student/OrderSuccess"), "OrderSuccess");
const MartCart = lazyWithRetry(() => import("./pages/student/MartCart"), "MartCart");

const FoodDiscontinuedElement = (
  <DiscontinuedServicePage
    serviceName="CalebDeck Food Delivery"
    canonicalPath="/cafeteria"
  />
);
const MartDiscontinuedElement = (
  <DiscontinuedServicePage
    serviceName="CalebDeck Mart"
    canonicalPath="/mart"
  />
);
const CalebNetDiscontinuedElement = (
  <DiscontinuedServicePage
    serviceName="CalebNet"
    canonicalPath="/calebnet"
  />
);

// --- Lazy Load Fashion Pages ---
const FashionPage = lazyWithRetry(() => import("./pages/student/FashionPage"), "FashionPage");
const FashionPDP = lazyWithRetry(() => import("./pages/student/FashionPDP"), "FashionPDP");
const FashionCheckout = lazyWithRetry(() => import("./pages/student/FashionCheckout"), "FashionCheckout");

// --- Lazy Load Info & Legal Pages ---
const PrivacyPolicy = lazyWithRetry(() => import("./pages/PrivacyPolicy"), "PrivacyPolicy");
const TermsOfService = lazyWithRetry(() => import("./pages/TermsOfService"), "TermsOfService");
const Support = lazyWithRetry(() => import("./pages/Support"), "Support");
const LearnMore = lazyWithRetry(() => import("./pages/LearnMore"), "LearnMore");

// --- Lazy Load Rider Pages ---
const RiderLogin = lazyWithRetry(() => import("./pages/rider/RiderLogin"), "RiderLogin");
const RiderDashboard = lazyWithRetry(() => import("./pages/rider/RiderDashboard"), "RiderDashboard");
const RiderOrderHistory = lazyWithRetry(() => import("./pages/rider/RiderOrderHistory"), "RiderOrderHistory");
const RiderBatchDetails = lazyWithRetry(() => import("./pages/rider/RiderBatchDetails"), "RiderBatchDetails");
const RiderBatches = lazyWithRetry(() => import("./pages/rider/RiderBatches"), "RiderBatches");
const RiderWallet = lazyWithRetry(() => import("./pages/rider/RiderWallet"), "RiderWallet");

const SuspenseFallback = () => (
  <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#121212] flex flex-col items-center justify-center gap-5">
    <Logo size="lg" />
    <div className="flex flex-col items-center gap-2">
      <div className="w-8 h-8 rounded-full border-4 border-[#7C3AED]/20 border-t-[#7C3AED] animate-spin" />
      <p className="text-sm font-semibold text-gray-500 dark:text-gray-400">Loading CalebDeck...</p>
    </div>
  </div>
);

export const router = createBrowserRouter([
  {
    path: "/",
    errorElement: <RouteErrorBoundary />,
    element: (
      <ErrorBoundary>
        <Suspense fallback={<SuspenseFallback />}>
          <RootWrapper />
        </Suspense>
      </ErrorBoundary>
    ),
    children: [
      /* Student Flow */
      {
        path: "/",
        element: <StudentRoleWrapper />,
        errorElement: <RouteErrorBoundary />,
        children: [
          { index: true, Component: LandingPage },
          { path: "cafeteria", element: FoodDiscontinuedElement },
          { path: "plate-builder/:cafeteriaId", element: FoodDiscontinuedElement },
          { path: "checkout", element: FoodDiscontinuedElement },
          { path: "order-success", Component: OrderSuccess },
          { path: "mart", element: MartDiscontinuedElement },
          { path: "cart", Component: MartCart },
          { path: "mart/checkout", element: MartDiscontinuedElement },
          { path: "calebnet", element: CalebNetDiscontinuedElement },
          { path: "calebnet/status/:paymentReference", lazy: lazyRoute(() => import("./pages/student/CalebNetStatus"), "CalebNetStatus") },
          { path: "my-orders", lazy: lazyRoute(() => import("./pages/student/MyOrders"), "MyOrders") },
          
          { path: "business", lazy: lazyRoute(() => import("./pages/student/BusinessPage"), "BusinessPage") },
          { path: "business/product/:id", lazy: lazyRoute(() => import("./pages/student/BusinessProductPage"), "BusinessProductPage") },
          { path: "business/dashboard", lazy: lazyRoute(() => import("./pages/student/VendorDashboard"), "VendorDashboard") },
          { path: "business/activate/:token", lazy: lazyRoute(() => import("./pages/student/VendorActivation"), "VendorActivation") },
          
          { path: "fashion", Component: FashionPage },
          { path: "fashion/product/:id", Component: FashionPDP },
          { path: "fashion/checkout", Component: FashionCheckout },
          { path: "caleb-life", lazy: lazyRoute(() => import("./pages/student/CalebLifePage"), "CalebLifePage") },
          
          /* ICON-Only Routes */
          {
            path: "",
            element: <IconGate />,
            errorElement: <RouteErrorBoundary />,
            children: [
              { path: "profile", lazy: lazyRoute(() => import("./pages/student/Profile"), "Profile") },
              { path: "wallet", lazy: lazyRoute(() => import("./pages/student/WalletPage"), "WalletPage") },
            ]
          }
        ]
      },

      ...createAdminRoutes(true),

      /* Rider Flow */
      { path: "/rider/login", Component: RiderLogin, errorElement: <RouteErrorBoundary /> },
      { path: "/rider/signup", element: <RiderLogin initialMode="signup" />, errorElement: <RouteErrorBoundary /> },
      {
        path: "/rider",
        element: <RiderRoleWrapper />,
        errorElement: <RouteErrorBoundary />,
        children: [
          { index: true, Component: RiderDashboard },
          { path: "history", Component: RiderOrderHistory },
          { path: "wallet", Component: RiderWallet },
          { path: "analytics", lazy: lazyRoute(() => import('./pages/rider/RiderAnalytics'), "RiderAnalytics") },
          { path: "batch/:batchId", Component: RiderBatchDetails },
          { path: "batches", Component: RiderBatches },
        ]
      },

      /* Legal & info pages */
      { path: "/about", lazy: lazyRoute(() => import("./pages/TrustPage"), "TrustPage") },
      { path: "/contact", lazy: lazyRoute(() => import("./pages/TrustPage"), "TrustPage") },
      { path: "/privacy", Component: PrivacyPolicy },
      { path: "/terms", Component: TermsOfService },
      { path: "/support", Component: Support },
      { path: "/learn-more", Component: LearnMore },
      { path: "/calebdeck-mart", element: MartDiscontinuedElement },
      { path: "/calebnet-info", element: CalebNetDiscontinuedElement },
      { path: "*", element: <FriendlyErrorFallback error={{ status: 404 }} /> },
    ]
  },
]);

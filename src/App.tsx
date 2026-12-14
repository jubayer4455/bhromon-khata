import { BrowserRouter, HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { ToastProvider } from "@/contexts/ToastContext";
import { isNativeAndroidApp } from "@/lib/app-info";
import { queryClient } from "@/lib/query-client";
import { DashboardPage } from "@/pages/DashboardPage";
import { LandingPage } from "@/pages/LandingPage";

export function App() {
  const isAndroid = isNativeAndroidApp();
  const Router = isAndroid ? HashRouter : BrowserRouter;

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <Router>
          <Routes>
            <Route path="/" element={isAndroid ? <DashboardPage /> : <LandingPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="*" element={<Navigate to={isAndroid ? "/dashboard" : "/"} replace />} />
          </Routes>
        </Router>
      </ToastProvider>
    </QueryClientProvider>
  );
}

export default App;

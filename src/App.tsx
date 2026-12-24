import { BrowserRouter, HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { PinLockGate } from "@/components/PinLockGate";
import { PreferencesProvider } from "@/contexts/PreferencesContext";
import { ToastProvider } from "@/contexts/ToastContext";
import { isNativeAndroidApp } from "@/lib/app-info";
import { queryClient } from "@/lib/query-client";
import { DashboardPage } from "@/pages/DashboardPage";
import { LandingPage } from "@/pages/LandingPage";
import { ShareViewPage } from "@/pages/ShareViewPage";

export function App() {
  const isAndroid = isNativeAndroidApp();
  const Router = isAndroid ? HashRouter : BrowserRouter;

  return (
    <QueryClientProvider client={queryClient}>
      <PreferencesProvider>
        <ToastProvider>
          <Router>
          <Routes>
            <Route
              path="/"
              element={
                isAndroid ? (
                  <PinLockGate>
                    <DashboardPage />
                  </PinLockGate>
                ) : (
                  <LandingPage />
                )
              }
            />
            <Route
              path="/dashboard"
              element={
                <PinLockGate>
                  <DashboardPage />
                </PinLockGate>
              }
            />
            <Route path="/share" element={<ShareViewPage />} />
            <Route path="*" element={<Navigate to={isAndroid ? "/dashboard" : "/"} replace />} />
          </Routes>
          </Router>
        </ToastProvider>
      </PreferencesProvider>
    </QueryClientProvider>
  );
}

export default App;

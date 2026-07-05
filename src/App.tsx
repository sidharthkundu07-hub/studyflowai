import { useState, useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { NeonProvider } from "@/contexts/NeonContext";
import SplashScreen from "@/components/SplashScreen";
import AppLayout from "@/components/AppLayout";
import AuthPage from "@/pages/AuthPage";
import ResetPassword from "@/pages/ResetPassword";
import Dashboard from "@/pages/Dashboard";
import Onboarding from "@/pages/Onboarding";
import Schedule from "@/pages/Schedule";
import Analytics from "@/pages/Analytics";
import SettingsPage from "@/pages/SettingsPage";
import Quiz from "@/pages/Quiz";
import QuestionPaper from "@/pages/QuestionPaper";
import Competitive from "@/pages/Competitive";
import Community from "@/pages/Community";
import CommunitySettings from "@/pages/CommunitySettings";
import CommunitySettingsPrivacy from "@/pages/CommunitySettingsPrivacy";
import CommunitySettingsChats from "@/pages/CommunitySettingsChats";
import NotFound from "@/pages/NotFound";
import UsernameGate from "@/components/UsernameGate";

const queryClient = new QueryClient();

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen mesh-gradient flex items-center justify-center"><div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>;
  if (!user) return <Navigate to="/auth" replace />;
  return <><UsernameGate />{children}</>;
};

const AppRoutes = () => {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/auth" element={user ? <Navigate to="/" replace /> : <AuthPage />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/onboarding" element={<ProtectedRoute><Onboarding /></ProtectedRoute>} />
      <Route path="/" element={<ProtectedRoute><AppLayout><Dashboard /></AppLayout></ProtectedRoute>} />
      <Route path="/schedule" element={<ProtectedRoute><AppLayout><Schedule /></AppLayout></ProtectedRoute>} />
      <Route path="/quiz" element={<ProtectedRoute><AppLayout><Quiz /></AppLayout></ProtectedRoute>} />
      <Route path="/question-paper" element={<ProtectedRoute><AppLayout><QuestionPaper /></AppLayout></ProtectedRoute>} />
      <Route path="/competitive" element={<ProtectedRoute><AppLayout><Competitive /></AppLayout></ProtectedRoute>} />
      <Route path="/community" element={<AppLayout><Community /></AppLayout>} />
      <Route path="/community-settings" element={<ProtectedRoute><AppLayout><CommunitySettings /></AppLayout></ProtectedRoute>} />
      <Route path="/community-settings/privacy" element={<ProtectedRoute><AppLayout><CommunitySettingsPrivacy /></AppLayout></ProtectedRoute>} />
      <Route path="/community-settings/chats" element={<ProtectedRoute><AppLayout><CommunitySettingsChats /></AppLayout></ProtectedRoute>} />
      <Route path="/analytics" element={<ProtectedRoute><AppLayout><Analytics /></AppLayout></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute><AppLayout><SettingsPage /></AppLayout></ProtectedRoute>} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

const App = () => {
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 2000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <AuthProvider>
          <ThemeProvider>
            <NeonProvider>
              <BrowserRouter>
                <SplashScreen show={showSplash} />
                {!showSplash && <AppRoutes />}
              </BrowserRouter>
            </NeonProvider>
          </ThemeProvider>
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;

import { BrowserRouter } from "react-router-dom";
import AppRoutes from "./routes/AppRoutes";
import { AuthProvider } from "./context/AuthContext";
import { SignalRProvider } from "./context/SignalRContext";
import { NotificationProvider } from "./context/NotificationContext";
import { LanguageProvider } from "./context/LanguageContext";
import SmoothScroll from "./components/SmoothScroll";
import GlobalShaderBackground from "./components/GlobalShaderBackground";
import ErrorBoundary from "./components/ErrorBoundary";
import NetworkStatusBanner from "./components/NetworkStatusBanner";

function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <SignalRProvider>
            <NotificationProvider>
              <LanguageProvider>
                <GlobalShaderBackground />
                <NetworkStatusBanner />
                <SmoothScroll>
                  <AppRoutes />
                </SmoothScroll>
              </LanguageProvider>
            </NotificationProvider>
          </SignalRProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;

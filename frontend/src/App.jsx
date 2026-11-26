import { Navigate, Route, Routes } from "react-router-dom";
import { ThemeProvider } from "./context/ThemeContext";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { homeFor, PublicOnly, RequireRole } from "./components/layout/Guards";
import LoginPage from "./pages/auth/LoginPage";
import RegisterPage from "./pages/auth/RegisterPage";
import ApplicantDashboardPage from "./pages/applicant/ApplicantDashboardPage";
import MyApplicationsPage from "./pages/applicant/MyApplicationsPage";
import NewApplicationPage from "./pages/applicant/NewApplicationPage";
import SubmissionConfirmationPage from "./pages/applicant/SubmissionConfirmationPage";
import ApplicationDetailPage from "./pages/applicant/ApplicationDetailPage";
import ApplicationDetailsPage from "./pages/applicant/ApplicationDetailsPage";
import ApplicantTrackerPage from "./pages/applicant/ApplicantTrackerPage";
import DocumentCentrePage from "./pages/applicant/DocumentCentrePage";
import NotificationsPage from "./pages/applicant/NotificationsPage";
import OfficerDashboardPage from "./pages/officer/OfficerDashboardPage";
import OfficerApplicationDetailPage from "./pages/officer/OfficerApplicationDetailPage";
import OfficerExceptionReviewPage from "./pages/officer/OfficerExceptionReviewPage";
import ProcessorWorklistPage from "./pages/processor/ProcessorWorklistPage";
import ProcessorApplicationDetailPage from "./pages/processor/ProcessorApplicationDetailPage";
import NotFoundPage from "./pages/NotFoundPage";
import AppShell from "./components/layout/AppShell";

function HomeRedirect() {
  const { user, restoring } = useAuth();
  if (restoring) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={homeFor(user.role)} replace />;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
      <Routes>
        <Route
          path="/login"
          element={
            <PublicOnly>
              <LoginPage />
            </PublicOnly>
          }
        />
        <Route
          path="/register"
          element={
            <PublicOnly>
              <RegisterPage />
            </PublicOnly>
          }
        />

        <Route element={<RequireRole role="APPLICANT"><AppShell /></RequireRole>} path="/app">
          <Route index element={<ApplicantDashboardPage />} />
          <Route path="applications" element={<MyApplicationsPage />} />
          <Route path="tracker" element={<ApplicantTrackerPage />} />
          <Route path="applications/new" element={<NewApplicationPage />} />
          <Route path="applications/:applicationId" element={<ApplicationDetailPage />} />
          <Route path="applications/:applicationId/details" element={<ApplicationDetailsPage />} />
          <Route path="applications/:applicationId/submitted" element={<SubmissionConfirmationPage />} />
          <Route path="documents" element={<DocumentCentrePage />} />
          <Route path="notifications" element={<NotificationsPage />} />
        </Route>

        <Route element={<RequireRole role="OFFICER"><AppShell /></RequireRole>} path="/officer">
          <Route index element={<OfficerDashboardPage />} />
          <Route path="applications/:applicationId" element={<OfficerApplicationDetailPage />} />
          <Route path="exceptions" element={<OfficerExceptionReviewPage />} />
          <Route path="exceptions/:applicationId" element={<OfficerExceptionReviewPage />} />
        </Route>

        <Route element={<RequireRole role="PROCESSOR"><AppShell /></RequireRole>} path="/processor">
          <Route index element={<ProcessorWorklistPage />} />
          <Route path="applications/:applicationId" element={<ProcessorApplicationDetailPage />} />
        </Route>

        <Route path="/" element={<HomeRedirect />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AuthProvider>
    </ThemeProvider>
  );
}

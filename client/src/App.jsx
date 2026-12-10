import { Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import PublicLayout from './components/layout/PublicLayout.jsx';
import ProtectedRoute from './routes/ProtectedRoute.jsx';
import GuestRoute from './routes/GuestRoute.jsx';
import PlaceholderPage from './pages/PlaceholderPage.jsx';
import HomePage from './pages/home/HomePage.jsx';
import BrowseItemsPage from './pages/items/BrowseItemsPage.jsx';
import ItemDetailsPage from './pages/items/ItemDetailsPage.jsx';
import LoginPage from './pages/auth/LoginPage.jsx';
import RegisterPage from './pages/auth/RegisterPage.jsx';
import ProfilePage from './pages/profile/ProfilePage.jsx';
import ReportItemPage from './pages/items/ReportItemPage.jsx';
import EditItemPage from './pages/items/EditItemPage.jsx';
import ClaimItemPage from './pages/claims/ClaimItemPage.jsx';
import MyClaimsPage from './pages/claims/MyClaimsPage.jsx';
import ReceivedClaimsPage from './pages/claims/ReceivedClaimsPage.jsx';
import DashboardLayout from './components/layout/DashboardLayout.jsx';
import DashboardPage from './pages/dashboard/DashboardPage.jsx';
import MyItemsPage from './pages/dashboard/MyItemsPage.jsx';
import HandoversPage from './pages/dashboard/HandoversPage.jsx';
import MatchesPage from './pages/matches/MatchesPage.jsx';
import NotificationsPage from './pages/notifications/NotificationsPage.jsx';

/**
 * Route table for FindIt.
 *
 * Public pages render inside PublicLayout (header + footer).
 * Authentication pages are guest-only. Everything under /dashboard,
 * /report and item editing requires a session.
 *
 * Page components land task-by-task in Phase 3; until then they render
 * PlaceholderPage so the shell can be verified end to end.
 */
export default function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Public */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/lost" element={<BrowseItemsPage type="LOST" />} />
          <Route path="/found" element={<BrowseItemsPage type="FOUND" />} />
          <Route path="/items/:id" element={<ItemDetailsPage />} />
          <Route path="/about" element={<PlaceholderPage title="About FindIt" description="About the platform." />} />
          <Route path="/contact" element={<PlaceholderPage title="Contact & support" description="Get in touch with the FindIt team." />} />

          {/* Guest-only auth pages */}
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>
        </Route>

        {/* Protected — dashboard shell (sidebar persists across child pages) */}
        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/dashboard/my-items" element={<MyItemsPage />} />
            <Route path="/dashboard/claims" element={<MyClaimsPage />} />
            <Route path="/dashboard/claims/received" element={<ReceivedClaimsPage />} />
            <Route path="/dashboard/matches" element={<MatchesPage />} />
            <Route path="/dashboard/notifications" element={<NotificationsPage />} />
            <Route path="/dashboard/handovers" element={<HandoversPage />} />
            <Route path="/dashboard/profile" element={<ProfilePage />} />
          </Route>

          {/* Protected — full-page flows (own headers via public shell conventions) */}
          <Route path="/report/lost" element={<ReportItemPage type="LOST" />} />
          <Route path="/report/found" element={<ReportItemPage type="FOUND" />} />
          <Route path="/items/:id/edit" element={<EditItemPage />} />
          <Route path="/items/:id/claim" element={<ClaimItemPage />} />
        </Route>

        {/* Fallback */}
        <Route
          path="*"
          element={<PlaceholderPage title="Page not found" description="The page you are looking for does not exist." />}
        />
      </Routes>
    </AuthProvider>
  );
}

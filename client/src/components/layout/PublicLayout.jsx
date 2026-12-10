import { Outlet } from 'react-router-dom';
import Header from './Header.jsx';
import Footer from './Footer.jsx';
import { useNotifications } from '../../hooks/useNotifications.js';

/**
 * Shell for public pages: header (with live unread badge), routed content,
 * footer. The notifications hook short-circuits to 0 for guests.
 */
export default function PublicLayout() {
  const { unreadCount } = useNotifications();

  return (
    <div className="flex min-h-screen flex-col">
      <Header unreadCount={unreadCount} />
      <div className="flex-1">
        <Outlet />
      </div>
      <Footer />
    </div>
  );
}

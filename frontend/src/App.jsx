import { useCallback, useEffect, useState } from "react";
import {
  Bell,
  Bookmark,
  Heart,
  Link2,
  LogOut,
  PackageCheck,
  PlusCircle,
  Recycle,
  Settings,
  Sparkles,
  Store,
  TrendingUp,
} from "lucide-react";
import { api } from "./api";
import { getCurrentSession, signOut } from "./auth/cognito";
import AuthScreen from "./pages/AuthScreen";
import MarketplacePage from "./pages/MarketplacePage";
import ProductDetailsPage from "./pages/ProductDetailsPage";
import LoopMatchPage from "./pages/LoopMatchPage";
import CreateListingPage from "./pages/CreateListingPage";
import MyListingsPage from "./pages/MyListingsPage";
import MyInterestsPage from "./pages/MyInterestsPage";
import RequirementsPage from "./pages/RequirementsPage";
import NotificationsPage from "./pages/NotificationsPage";
import ConnectionsPage from "./pages/ConnectionsPage";
import ImpactPage from "./pages/ImpactPage";
import SettingsPage from "./pages/SettingsPage";
import ToastPopup from "./components/ToastPopup";
import IntroSplash from "./components/IntroSplash";

const PAGE_TITLES = {
  home: "Marketplace",
  details: "Product Details",
  match: "LoopMatch",
  create: "Sell or Rent",
  mylistings: "My Listings",
  interests: "My Interests",
  requests: "My Requirements",
  notifications: "Notifications",
  connections: "LoopConnect",
  impact: "Impact Dashboard",
  settings: "Profile",
};

const NAV_ITEMS = [
  { id: "home", label: "Marketplace", icon: Store },
  { id: "match", label: "LoopMatch", icon: Sparkles },
  { id: "create", label: "Sell / Rent", icon: PlusCircle },
  { id: "mylistings", label: "My Listings", icon: PackageCheck },
  { id: "interests", label: "My Interests", icon: Heart },
  { id: "requests", label: "Requirements", icon: Bookmark },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "connections", label: "Connections", icon: Link2 },
  { id: "impact", label: "Impact", icon: TrendingUp },
  { id: "settings", label: "Profile", icon: Settings },
];

export default function App() {
  const [showIntro, setShowIntro] = useState(() => !localStorage.getItem("campusloop_intro_seen"));
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [page, setPage] = useState("home");
  const [selectedListingId, setSelectedListingId] = useState(null);
  const [matchInitialQuery, setMatchInitialQuery] = useState("");
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((nextToast) => {
    setToast(nextToast);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 7000);
    return () => clearTimeout(t);
  }, [toast]);

  // Restore persistent Cognito session on load
  useEffect(() => {
    (async () => {
      const existing = await getCurrentSession();
      setSession(existing);
      setAuthLoading(false);
    })();
  }, []);

  const currentUser = session?.user || null;

  useEffect(() => {
    const label = PAGE_TITLES[page] || "Marketplace";
    document.title = currentUser ? `CAMPUSLOOP — ${label}` : "CAMPUSLOOP — Sign In";
  }, [page, currentUser]);

  // Sync Cognito user name & email into DynamoDB USER profile on sign-in
  useEffect(() => {
    if (!currentUser) return;
    api.updateMe({ name: currentUser.name, email: currentUser.email }).catch(() => {});
  }, [currentUser?.userId]);

  const fetchNotifications = useCallback(async () => {
    if (!currentUser) return;
    try {
      const data = await api.getNotifications();
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // Silent background poll failure
    }
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser) return undefined;
    fetchNotifications();
    const timer = setInterval(fetchNotifications, 12000);
    return () => clearInterval(timer);
  }, [currentUser, fetchNotifications]);

  const handleViewDetails = (listingId) => {
    setSelectedListingId(listingId);
    setPage("details");
  };

  const handleNavigateToMatch = (queryText) => {
    setMatchInitialQuery(queryText);
    setPage("match");
  };

  const handleLogout = async () => {
    await signOut();
    setSession(null);
    setNotifications([]);
    setUnreadCount(0);
    setPage("home");
  };

  const handleIntroDone = () => {
    localStorage.setItem("campusloop_intro_seen", "true");
    setShowIntro(false);
  };

  if (showIntro) {
    return <IntroSplash onDone={handleIntroDone} />;
  }

  if (authLoading) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", color: "var(--forest-900)" }}>
        Restoring authenticated CAMPUSLOOP session...
      </div>
    );
  }

  if (!currentUser) {
    return <AuthScreen onAuthenticated={(newSession) => setSession(newSession)} />;
  }

  return (
    <div className="app-shell">
      <header className="navbar">
        <div className="navbar-inner">
          <div className="brand" onClick={() => setPage("home")}>
            <div className="brand-mark">
              <Recycle size={20} />
            </div>
            <div>
              <div className="brand-title">CAMPUSLOOP AI</div>
              <span className="brand-tag">Your campus. Your resources. One intelligent loop.</span>
            </div>
          </div>

          <nav className="nav-links">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                className={`nav-btn ${page === id ? "active" : ""}`}
                onClick={() => setPage(id)}
              >
                <Icon size={15} />
                <span>{label}</span>
                {id === "notifications" && unreadCount > 0 && (
                  <span className="badge-count">{unreadCount}</span>
                )}
              </button>
            ))}
          </nav>

          <div className="demo-switcher">
            <div style={{ fontSize: "0.8rem", fontWeight: 600 }}>
              {currentUser.name}
              <span style={{ display: "block", fontSize: "0.68rem", color: "#b7d3c6" }}>
                {currentUser.campus}
              </span>
            </div>
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: "5px 9px", fontSize: "0.75rem", background: "rgba(255,255,255,0.12)", color: "#fff", borderColor: "rgba(255,255,255,0.2)" }}
              onClick={handleLogout}
              title="Sign Out"
            >
              <LogOut size={13} /> Logout
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        {page === "home" && (
          <MarketplacePage
            currentUser={currentUser}
            onNavigateToMatch={handleNavigateToMatch}
            onViewDetails={handleViewDetails}
            showToast={showToast}
          />
        )}
        {page === "details" && (
          <ProductDetailsPage
            listingId={selectedListingId}
            currentUser={currentUser}
            onBack={() => setPage("home")}
            onViewDetails={handleViewDetails}
            showToast={showToast}
          />
        )}
        {page === "match" && (
          <LoopMatchPage
            currentUser={currentUser}
            initialQuery={matchInitialQuery}
            showToast={showToast}
          />
        )}
        {page === "create" && (
          <CreateListingPage
            currentUser={currentUser}
            onCreated={fetchNotifications}
            showToast={showToast}
          />
        )}
        {page === "mylistings" && <MyListingsPage showToast={showToast} />}
        {page === "interests" && <MyInterestsPage onViewDetails={handleViewDetails} />}
        {page === "requests" && <RequirementsPage currentUser={currentUser} showToast={showToast} />}
        {page === "notifications" && (
          <NotificationsPage
            notifications={notifications}
            onRefresh={fetchNotifications}
            onViewProduct={handleViewDetails}
            onViewConnections={() => setPage("connections")}
          />
        )}
        {page === "connections" && <ConnectionsPage currentUser={currentUser} showToast={showToast} />}
        {page === "impact" && <ImpactPage />}
        {page === "settings" && (
          <SettingsPage
            currentUser={currentUser}
            showToast={showToast}
          />
        )}
      </main>

      <ToastPopup toast={toast} onClose={() => setToast(null)} onNavigate={setPage} />

      <footer className="footer">
        CAMPUSLOOP • Your campus. Your resources. One intelligent loop. • Signed in as {currentUser.name} ({currentUser.campus})
      </footer>
    </div>
  );
}

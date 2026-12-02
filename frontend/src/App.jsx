import { useEffect, useState } from "react";
import { api } from "./api.js";
import Sidebar from "./components/Sidebar.jsx";
import Hero from "./components/Hero.jsx";
import FeatureCards from "./components/FeatureCards.jsx";
import SimulateTab from "./tabs/SimulateTab.jsx";
import HistoryTab from "./tabs/HistoryTab.jsx";
import SecurityTab from "./tabs/SecurityTab.jsx";
import ContactsTab from "./tabs/ContactsTab.jsx";
import ChatTab from "./tabs/ChatTab.jsx";

const TABS = [
  { id: "simulator", label: "Simulate Call" },
  { id: "history", label: "Call History" },
  { id: "security", label: "Security Centre" },
  { id: "contacts", label: "Contacts" },
  { id: "chat", label: "AI Assistant" },
];

const TAB_CLASSES = {
  active: "border-violet-accent text-electric-blue bg-surface",
  inactive: "border-transparent text-sub hover:text-main",
};

export default function App() {
  const [config, setConfig] = useState(null);
  const [settings, setSettings] = useState({ status: "Busy", theme: "Dark Mode" });
  const [tab, setTab] = useState("simulator");
  // Bumped whenever data changes so open tabs refetch
  const [refreshKey, setRefreshKey] = useState(0);

  // Load config + persisted settings
  useEffect(() => {
    Promise.all([api.config(), api.settings()])
      .then(([cfg, s]) => {
        setConfig(cfg);
        setSettings(s);
      })
      .catch((err) => console.error("Failed to load AURA config:", err));
  }, []);

  // Apply theme class to <body>
  useEffect(() => {
    const isLight = settings.theme === "Light Mode";
    document.body.classList.toggle("light-theme", isLight);
    document.body.classList.toggle("dark-theme", !isLight);
  }, [settings.theme]);

  async function persist(patch) {
    try {
      const updated = await api.saveSettings(patch);
      setSettings(updated);
    } catch (err) {
      console.error("Failed to save settings:", err);
    }
  }

  const refresh = () => setRefreshKey((k) => k + 1);

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      <Sidebar
        settings={settings}
        config={config}
        onThemeChange={(theme) => persist({ theme })}
        onStatusChange={(status) => persist({ status })}
      />

      <main className="flex-1 flex flex-col p-4 md:p-8 overflow-y-auto max-w-7xl mx-auto w-full">
        <Hero status={settings.status} />
        <FeatureCards />

        {/* Navigation tabs */}
        <nav className="flex border-b border-custom gap-2 mb-6 overflow-x-auto pb-1 text-sm font-bold">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-2.5 rounded-t-lg transition border-b-2 ${
                tab === t.id ? TAB_CLASSES.active : TAB_CLASSES.inactive
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {tab === "simulator" && (
          <SimulateTab status={settings.status} onBlocked={refresh} />
        )}
        {tab === "history" && <HistoryTab refreshKey={refreshKey} />}
        {tab === "security" && (
          <SecurityTab refreshKey={refreshKey} onBlocked={refresh} />
        )}
        {tab === "contacts" && <ContactsTab refreshKey={refreshKey} />}
        {tab === "chat" && <ChatTab aiConfigured={Boolean(config?.aiConfigured)} />}
      </main>
    </div>
  );
}

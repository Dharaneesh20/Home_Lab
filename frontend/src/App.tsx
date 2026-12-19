import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "./api";
import { ActivityBar } from "./components/ActivityBar";
import { AdminView } from "./components/AdminView";
import { HomeTab } from "./components/HomeTab";
import { LoadingScreen } from "./components/LoadingScreen";
import { MobileDock } from "./components/MobileDock";
import { ProjectTab } from "./components/ProjectTab";
import { Sidebar } from "./components/Sidebar";
import { StatusBar } from "./components/StatusBar";
import { TabBar, type TabItem } from "./components/TabBar";
import { TitleBar } from "./components/TitleBar";
import type { Project } from "./types";

function getInitialRoute(): { tab: string; openSlugs: string[] } {
  const path = window.location.pathname;
  if (path === "/admin" || path.startsWith("/admin/")) {
    return { tab: "admin", openSlugs: [] };
  }
  const match = path.match(/^\/projects\/([a-z0-9_-]+)/);
  if (match) {
    return { tab: match[1], openSlugs: [match[1]] };
  }
  return { tab: "home", openSlugs: [] };
}

export function App() {
  const initial = useMemo(() => getInitialRoute(), []);
  const [projects, setProjects] = useState<Project[]>([]);
  const [asciiLoading, setAsciiLoading] = useState("");
  const [liveCount, setLiveCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [tunnelStatus, setTunnelStatus] = useState("stopped");

  const [booting, setBooting] = useState(true);
  const [fadingOut, setFadingOut] = useState(false);

  const [activeTab, setActiveTab] = useState<string>(initial.tab);
  const [openSlugs, setOpenSlugs] = useState<string[]>(initial.openSlugs);
  const [searchQuery, setSearchQuery] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const loadHome = useCallback(async () => {
    try {
      const data = await api.getHome();
      setProjects(data.projects);
      setAsciiLoading(data.ascii_loading);
      setLiveCount(data.live_count);
      setTotalCount(data.total_count);
      if (data.tunnel_status) {
        setTunnelStatus(data.tunnel_status);
      }
    } catch {
      // ignore on transient boot
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    loadHome().finally(() => {
      if (!mounted) return;
      setTimeout(() => {
        if (!mounted) return;
        setFadingOut(true);
        setTimeout(() => {
          if (mounted) setBooting(false);
        }, 450);
      }, 350);
    });
    return () => {
      mounted = false;
    };
  }, [loadHome]);

  // Sync URL cleanly without page reload
  useEffect(() => {
    let targetPath = "/";
    if (activeTab === "admin") {
      targetPath = "/admin";
    } else if (activeTab !== "home") {
      targetPath = `/projects/${activeTab}`;
    }
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, "", targetPath);
    }
  }, [activeTab]);

  useEffect(() => {
    const onPopState = () => {
      const r = getInitialRoute();
      if (r.tab !== "home" && r.tab !== "admin") {
        setOpenSlugs((prev) => (prev.includes(r.tab) ? prev : [...prev, r.tab]));
      }
      setActiveTab(r.tab);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.short_description.toLowerCase().includes(q) ||
        p.tech_stack.some((t) => t.toLowerCase().includes(q))
    );
  }, [projects, searchQuery]);

  const openProjectTab = useCallback((slug: string) => {
    setOpenSlugs((prev) => (prev.includes(slug) ? prev : [...prev, slug]));
    setActiveTab(slug);
  }, []);

  const closeTab = useCallback(
    (id: string) => {
      if (id === "home") return;
      setOpenSlugs((prev) => prev.filter((s) => s !== id));
      if (activeTab === id) {
        setActiveTab("home");
      }
    },
    [activeTab]
  );

  const tabs: TabItem[] = useMemo(() => {
    const list: TabItem[] = [{ id: "home", label: "home", closable: false }];
    for (const slug of openSlugs) {
      const proj = projects.find((p) => p.slug === slug);
      list.push({ id: slug, label: proj ? proj.name : slug, closable: true });
    }
    if (activeTab === "admin") {
      list.push({ id: "admin", label: "admin", closable: true });
    }
    return list;
  }, [openSlugs, projects, activeTab]);

  return (
    <div className="lab-app">
      {booting && <LoadingScreen asciiArt={asciiLoading} fadingOut={fadingOut} />}

      <div className="relative z-10 flex-1 flex flex-col min-h-0 overflow-hidden">
        <TitleBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchInputRef={searchInputRef}
          onGoHome={() => {
            setMobileSidebarOpen(false);
            setActiveTab("home");
          }}
        />

        <div className="flex-1 flex min-h-0 overflow-hidden">
          <ActivityBar
            activeView={activeTab === "admin" ? "admin" : "explorer"}
            sidebarOpen={sidebarOpen}
            onSelectExplorer={() => {
              if (activeTab === "admin") {
                setActiveTab("home");
                setSidebarOpen(true);
              } else {
                setSidebarOpen((s) => !s);
              }
            }}
            onFocusSearch={() => searchInputRef.current?.focus()}
          />

          {(sidebarOpen || mobileSidebarOpen) && (
            <Sidebar
              projects={filteredProjects}
              activeTab={activeTab}
              onSelectHome={() => setActiveTab("home")}
              onSelectProject={openProjectTab}
              desktopOpen={sidebarOpen}
              mobileOpen={mobileSidebarOpen}
              onCloseMobile={() => setMobileSidebarOpen(false)}
            />
          )}

          <main className="relative flex-1 flex flex-col min-w-0 min-h-0 bg-transparent">
            <div className="relative z-10 flex-1 flex flex-col min-w-0 min-h-0">
              <TabBar
                tabs={tabs}
                activeTab={activeTab}
                onSelectTab={setActiveTab}
                onCloseTab={closeTab}
              />

              <div className="flex-1 min-h-0 overflow-hidden">
                {activeTab === "home" ? (
                  <HomeTab
                    projects={filteredProjects}
                    searchQuery={searchQuery}
                    tunnelStatus={tunnelStatus}
                    onOpenProject={openProjectTab}
                  />
                ) : activeTab === "admin" ? (
                  <AdminView
                    onProjectsChanged={loadHome}
                    onSettingsChanged={loadHome}
                    onTunnelChanged={setTunnelStatus}
                  />
                ) : (
                  <ProjectTab slug={activeTab} />
                )}
              </div>
            </div>
          </main>
        </div>

        <MobileDock
          activeTab={activeTab}
          drawerOpen={mobileSidebarOpen}
          onGoHome={() => {
            setMobileSidebarOpen(false);
            setActiveTab("home");
          }}
          onToggleExplorer={() => setMobileSidebarOpen((v) => !v)}
          onFocusSearch={() => {
            setMobileSidebarOpen(false);
            searchInputRef.current?.focus();
          }}
        />

        <StatusBar
          tunnelStatus={tunnelStatus}
          liveCount={liveCount}
          totalCount={totalCount}
        />
      </div>
    </div>
  );
}

export default App;

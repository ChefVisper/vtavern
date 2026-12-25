import { lazy, Suspense, useEffect, useState, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import {
  Play,
  History,
  Plus,
  Feather,
  Settings,
  LogOut,
  Diamond,
  BookOpen,
  ArrowLeft,
} from "lucide-react";
import type { Story } from "./types";
import "./style.css";
import "@fontsource/lora/latin-700.css";
import "@fontsource/dm-sans/latin-500.css";
import "./tavern/menu.css";

const Desk = lazy(() => import("./App"));
const Tavern = lazy(() => import("./tavern/Tavern"));

const readRoute = () => window.location.hash.slice(1) || "home";
function go(route: string) {
  location.hash = route === "home" ? "" : route;
}
function home() {
  go("home");
}

function Root() {
  const [route, setRoute] = useState(readRoute);
  const [scene, setScene] =
    useState<Pick<Story, "title" | "text" | "memory">>();
  useEffect(() => {
    const change = () => setRoute(readRoute());
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    if (route !== "write") document.documentElement.dataset.theme = "dark";
  }, [route]);
  return (
    <Suspense
      fallback={
        <div className="loading">
          <BookOpen /> Opening vTavern…
        </div>
      }
    >
      {route === "write" ? (
        <Desk
          home={home}
          explore={(s) => {
            setScene({
              title: s.title,
              text: s.text.slice(-3600),
              memory: {
                ...s.memory,
                content: s.memory.enabled
                  ? s.memory.content.slice(0, 2000)
                  : "",
              },
            });
            go("scene");
          }}
        />
      ) : route === "home" ? (
        <main className="title-screen">
          <div className="title-content">
            <h1 aria-label="vTavern">
              <span>v</span>Tavern
            </h1>
            <div className="flourish" aria-hidden="true">
              <i />
              <Diamond fill="currentColor" size={9} />
              <i />
            </div>
            <nav aria-label="Main menu">
              <button onClick={() => go("start")}>
                <Play />
                Start
              </button>
              <button onClick={() => go("continue")}>
                <History />
                Continue
              </button>
              <button onClick={() => go("create")}>
                <Plus />
                Create
              </button>
              <button onClick={() => go("write")}>
                <Feather />
                Writing desk
              </button>
              <button onClick={() => go("settings")}>
                <Settings />
                Settings
              </button>
              <button onClick={() => go("exit")}>
                <LogOut />
                Exit
              </button>
            </nav>
          </div>
          <small>v1.0</small>
        </main>
      ) : route === "exit" ? (
        <main className="title-screen">
          <div className="exit-card">
            <BookOpen />
            <h2>Until next time</h2>
            <p>You can close this tab.</p>
            <button onClick={home}>
              <ArrowLeft size={16} />
              Back to menu
            </button>
          </div>
        </main>
      ) : (
        <Tavern
          route={route}
          go={go}
          scene={route === "scene" ? scene : undefined}
        />
      )}
    </Suspense>
  );
}
document.documentElement.dataset.theme = "dark";
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);

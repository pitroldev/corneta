import React from "react";
import ReactDOM from "react-dom/client";
import { DeckApp } from "./deck/DeckApp";
import "./deck/deck.css";
import { applySavedPrefs } from "./deck/prefs";
applySavedPrefs();

// The phone page is served on the home network: no Tauri bridge, telemetry or desktop store here.
ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <DeckApp />
  </React.StrictMode>,
);

import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles.css";
import "./home-theme.css";
import "./home-discovery.css";
import './footer.css';
import './mobile.css';
import { initializeMobileApp } from './mobile';
initializeMobileApp();
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

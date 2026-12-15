import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../../shared/praxis.css";
import "./app.css";
import "./desktop.css";
import App from "./App";

createRoot(document.getElementById("raiz")!).render(<StrictMode><App /></StrictMode>);

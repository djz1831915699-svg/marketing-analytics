/// <reference types="vite/client" />
import React from "react";
import { createRoot } from "react-dom/client";
import Survey from "../app/survey";
import "../app/globals.css";
import "./pages.css";

createRoot(document.getElementById("root")!).render(<React.StrictMode><Survey localMode preview={new URLSearchParams(location.search).get("preview") === "1"} assetBase={import.meta.env.BASE_URL}/></React.StrictMode>);

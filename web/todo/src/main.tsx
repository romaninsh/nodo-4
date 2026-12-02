import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import { createVantage } from "@vantage-ui/client";
import { VantageProvider } from "@vantage-ui/client/react";
import { schema, type Schema } from "./vantage.gen";
import { auth } from "./auth";
import { App } from "./App";
import { ConfirmProvider } from "./components/Confirm";
import { ToastProvider } from "./components/Toast";
import "./index.css";

// The cast: client 0.5.2's generator writes `foreignKey: null` (with `keys`) for a relation
// joined on another column, which its own SchemaMeta type doesn't allow (0.7.4 does). Those
// relations are the access rules' (message → todo_detail, …); the web never traverses them.
const db = createVantage<Schema>({ schema: schema as never, token: () => auth.token() });

// A data router, so the form panel can hold the browser's Back while it has unsaved changes
// (useBlocker). App keeps its own <Routes> under the one catch-all route.
const router = createBrowserRouter([{ path: "*", element: <App /> }]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <VantageProvider db={db}>
      <ConfirmProvider>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </ConfirmProvider>
    </VantageProvider>
  </StrictMode>,
);

// The page's entry point. The page itself (App and everything it imports, its styles too) is loaded from here, so
// that when its code is broken (a change of Claude) Rescue.tsx still shows and offers to drop that change. Claude
// may not change this file (scripts/lib/claude.mjs FORBIDDEN).
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Rescue, RescueBoundary } from "./Rescue";

const root = createRoot(document.getElementById("root")!);

Promise.all([import("./App"), import("./index.css")]).then(
  ([{ App }]) =>
    root.render(
      <StrictMode>
        <RescueBoundary>
          <App />
        </RescueBoundary>
      </StrictMode>,
    ),
  (err: unknown) => root.render(<Rescue error={err} />),
);

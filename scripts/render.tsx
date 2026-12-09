/**
 * Renders the app with no wallet and no chain reads to prove the no-extension
 * path never crashes (the same path a phone browser without MetaMask takes).
 *
 *   npx tsx scripts/render.tsx
 */
import { renderToString } from "react-dom/server";
import App from "../src/App";
import { WalletProvider } from "../src/lib/wallet";

const html = renderToString(
  <WalletProvider>
    <App />
  </WalletProvider>,
);

if (!html.includes("Clearpad")) throw new Error("app did not render its heading");
if (html.includes("undefined")) throw new Error("rendered output contains the string undefined");
console.log(`render ok, ${html.length} bytes, no wallet present`);

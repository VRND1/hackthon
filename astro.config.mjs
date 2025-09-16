import dotenv from "dotenv";
dotenv.config();

import { defineConfig } from "astro/config";

import react from "@astrojs/react";

export default defineConfig({
  site: "http://localhost:4321",
  favicon: "/hackthon data logo.png",

  vite: {
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(
        process.env.VITE_SUPABASE_URL
      ),
      "import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify(
        process.env.VITE_SUPABASE_ANON_KEY
      ),
      "import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY": JSON.stringify(
        process.env.VITE_STRIPE_PUBLISHABLE_KEY
      ),
    },
    resolve: {
      dedupe: ["socket.io-client"],
    },
  },

  integrations: [react()],
});

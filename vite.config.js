import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    lib: {
      entry: "src/index.jsx", // entry file for library
      name: "ApiOptimizer", // global variable name for UMD
      fileName: (format) => `api-optimizer.${format}.js`, // output filenames
    },
    rollupOptions: {
      // React should not be bundled
      external: ["react", "react-dom"],
      output: {
        globals: {
          react: "React",
          "react-dom": "ReactDOM",
        },
      },
    },
  },
});

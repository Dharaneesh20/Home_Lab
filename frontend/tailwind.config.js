/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", "monospace"],
      },
      colors: {
        vscode: {
          editor: "#1e1e1e",
          sidebar: "#252526",
          activity: "#333333",
          titlebar: "#323233",
          tabActive: "#1e1e1e",
          tabInactive: "#2d2d2d",
          border: "#3c3c3c",
          status: "#007acc",
          text: "#cccccc",
          muted: "#858585",
          accent: "#007acc",
          hover: "#2a2d2e",
          selection: "#094771",
        },
      },
    },
  },
  plugins: [],
};

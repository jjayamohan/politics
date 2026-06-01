/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        saffron: { DEFAULT: "#FF9933", 50: "#FFF4E6", 100: "#FFE4B3", 500: "#FF9933", 700: "#CC6600" },
        india: { green: "#138808", white: "#FFFFFF", navy: "#000080" },
      },
    },
  },
  plugins: [],
};

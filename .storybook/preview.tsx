import type { Preview } from "@storybook/nextjs-vite";
import "../app/globals.css";
import { fontVariables } from "../app/fonts";
import { Grain } from "../components/Grain";

const preview: Preview = {
  // The editor bar keeps its spot in local storage. Each story starts it afresh at the start spot, bottom centre, so a
  // story that moves the bar never moves it in the next one. A story that needs another spot sets it in its own beforeEach.
  // The hand-check stories (parameters.barSpot "kept") skip it, so a reload there shows the spot kept, as /edit does.
  beforeEach: ({ parameters }) => {
    if (parameters.barSpot !== "kept") localStorage.removeItem("editor-bar-spot");
  },
  initialGlobals: { theme: "light", grain: "on" },
  globalTypes: {
    theme: {
      description: "Theme",
      toolbar: {
        title: "Theme",
        icon: "circlehollow",
        items: [
          { value: "light", title: "Theme: light" },
          { value: "dark", title: "Theme: dark" },
        ],
        dynamicTitle: true,
      },
    },
    grain: {
      description: "Grain",
      toolbar: {
        title: "Grain",
        icon: "photo",
        items: [
          { value: "on", title: "Grain: on" },
          { value: "off", title: "Grain: off" },
        ],
        dynamicTitle: true,
      },
    },
  },
  decorators: [
    (Story, { globals }) => {
      // Set while the decorator renders, so the theme and the font classes are on
      // <html> before the story's first paint. An effect would run after it.
      const root = document.documentElement;
      root.setAttribute("data-theme", globals.theme);
      // Harness shim, not the site's theme code: the render README (Theme on
      // Storybook frames, parameters.harness.theme) rejects data-theme as the
      // attribute it checks, so it checks this class. Nothing in app/, components/
      // or stories/ reads it, and a test keeps it that way.
      root.classList.toggle("dark", globals.theme === "dark");
      root.classList.add(...fontVariables.split(" "));
      return (
        <>
          {globals.grain === "on" ? <Grain /> : null}
          <Story />
        </>
      );
    },
  ],
};

export default preview;

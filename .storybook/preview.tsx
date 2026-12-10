import type { Preview } from "@storybook/nextjs-vite";
import { useEffect } from "react";
import "../app/globals.css";
import { fontVariables } from "../app/fonts";
import { Grain } from "../components/Grain";

const preview: Preview = {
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
      useEffect(() => {
        const root = document.documentElement;
        root.setAttribute("data-theme", globals.theme);
        // Harness-only: the render harness rejects data-theme as the attribute it
        // checks, so it checks this class. Nothing in the token file reads it.
        root.classList.toggle("dark", globals.theme === "dark");
        root.classList.add(...fontVariables.split(" "));
      }, [globals.theme]);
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

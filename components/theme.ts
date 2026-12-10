export type Theme = "light" | "dark";

// Sets the theme for this page, then tries to save it. Blocked storage keeps the
// choice for this page only and throws nothing.
export function setTheme(next: Theme, root: Pick<HTMLElement, "setAttribute">, store: () => Pick<Storage, "setItem"> = () => localStorage) {
  root.setAttribute("data-theme", next);
  try {
    store().setItem("theme", next);
  } catch {
    // this page only
  }
}

// The theme the page shows: the data-theme choice, else the OS setting.
export function readTheme(): Theme {
  const choice = document.documentElement.getAttribute("data-theme");
  if (choice === "light" || choice === "dark") return choice;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const media = matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", onChange);
  return () => {
    observer.disconnect();
    media.removeEventListener("change", onChange);
  };
}

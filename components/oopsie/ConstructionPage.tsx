import { ThemeSwitch } from "../ThemeSwitch";
import { ConstructionStage } from "./ConstructionStage";

/**
 * What a visitor sees while the whole site is locked: the theme switch and nothing that leads anywhere. It asks for no
 * data, so it stands with the rest of the site closed. Draw it inside the site layout's frame.
 */
export function ConstructionPage() {
  return (
    <div className="build">
      <header>
        <ThemeSwitch />
      </header>
      <ConstructionStage />
    </div>
  );
}

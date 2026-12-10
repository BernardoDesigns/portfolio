import type { BlockProps } from "../../lib/content/schema";
import { BlockImg } from "./Image";

/** The column count picks a class. Below 600px the styles show two columns whatever it says. */
export function Gallery({ images, columns }: BlockProps<"Gallery">) {
  return (
    <ul className={`gallery gallery-${columns}`}>
      {images.map((image, i) => (
        <li key={i}>
          <BlockImg image={image} />
        </li>
      ))}
    </ul>
  );
}

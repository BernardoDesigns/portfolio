import type { BlockProps } from "../../lib/content/schema";
import { BlockImg } from "./Image";

export function Gallery({ images }: BlockProps<"Gallery">) {
  return (
    <ul>
      {images.map((image, i) => (
        <li key={i}>
          <BlockImg image={image} />
        </li>
      ))}
    </ul>
  );
}

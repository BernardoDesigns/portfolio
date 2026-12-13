import type { Placement } from "../../lib/content/layout";
import type { BlockProps } from "../../lib/content/schema";
import { BlockImg } from "./Image";

/** The column count picks a class. Below 600px the styles show two columns whatever it says. */
export function Gallery({ images, columns, placement }: BlockProps<"Gallery"> & { placement?: Placement }) {
  return (
    <ul className={`gallery gallery-${columns}`} data-start={placement?.start} data-span={placement?.span}>
      {images.map((image, i) => (
        <li key={i}>
          <BlockImg image={image} />
        </li>
      ))}
    </ul>
  );
}

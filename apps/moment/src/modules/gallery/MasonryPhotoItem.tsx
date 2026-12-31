import { LazyImage } from "~/components/LazyImage";
import type { PhotoItem } from "~/types";

interface MasonryPhotoItemProps {
  photo: PhotoItem;
  width?: number;
  priority: boolean;
  onClick?: () => void;
}

export function MasonryPhotoItem(props: MasonryPhotoItemProps) {
  const photo = () => props.photo;

  return (
    <button
      type="button"
      class="group relative w-full cursor-pointer overflow-hidden bg-muted text-left"
      style={{ "padding-top": `${(100 * photo().height) / photo().width}%` }}
      onClick={() => props.onClick?.()}
      aria-label={photo().title}
    >
      <LazyImage
        src={photo().thumbnailUrl}
        alt={photo().title}
        thumbHash={photo().thumbHash}
        class="absolute inset-0 h-full w-full object-cover duration-300 group-hover:scale-105"
        rootMargin="400px"
        priority={props.priority}
      />
    </button>
  );
}

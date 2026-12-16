import { type ImageSize, imageUrl } from "../../../shared/awardList.ts"

interface CoverProps {
  imageId: string | null
  size: ImageSize
  /** Names the picture for screen readers; also printed when there is no picture. */
  title: string
  className?: string
}

/** An IGDB picture, or a plain block carrying the title when IGDB has none. */
export function Cover({ imageId, size, title, className = "" }: CoverProps) {
  if (imageId === null) {
    return (
      <div className={`cover cover-missing text-xs ${className}`} role="img" aria-label={title}>
        <span>{title}</span>
      </div>
    )
  }
  return <img className={`cover ${className}`} src={imageUrl(size, imageId)} alt={title} loading="lazy" />
}

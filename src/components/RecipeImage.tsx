import { UtensilsCrossed } from 'lucide-react';
import { useObjectUrl } from '@/lib/image';
import { cn } from '@/lib/utils';

type Props = {
  image?: Blob;
  alt: string;
  className?: string;
  placeholderLabel?: string;
};

/** Shows a stored recipe photo, or a quiet placeholder when there is none. */
export function RecipeImage({ image, alt, className, placeholderLabel }: Props) {
  const url = useObjectUrl(image);

  if (!image) {
    return (
      <div
        className={cn('flex items-center justify-center bg-subtle text-muted/60', className)}
        role="img"
        aria-label={placeholderLabel ?? alt}
      >
        <UtensilsCrossed className="size-8" strokeWidth={1.5} />
      </div>
    );
  }

  return url ? (
    <img src={url} alt={alt} className={cn('object-cover', className)} />
  ) : (
    <div className={cn('bg-subtle', className)} />
  );
}

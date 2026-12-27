import { useEffect, useState } from 'react';
import { FishIcon } from './FishIcon';

interface ProductImageProps {
  src?: string;
  alt: string;
  fishColor: string;
  className?: string;
  fallbackClassName?: string;
}

export function ProductImage({
  src,
  alt,
  fishColor,
  className = 'w-full h-full object-cover',
  fallbackClassName = 'w-20 h-12',
}: ProductImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return <FishIcon color={fishColor} className={fallbackClassName} />;
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}

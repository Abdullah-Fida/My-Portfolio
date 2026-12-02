import { useState } from 'react';
import { webSources } from './content';

/**
 * A screen capture as a responsive WebP <picture> (JPEG fallback), with a shimmer while it loads
 * and a fade-in once decoded. `sizes` describes how wide it is shown, so the browser picks 1x or 2x.
 */
export default function Shot({ src, alt, sizes, eager = false }: { src: string; alt: string; sizes: string; eager?: boolean }) {
  const [loaded, setLoaded] = useState(false);
  const srcSet = webSources(src);
  return <picture className={`shot-pic ${loaded ? 'is-loaded' : ''}`}>
    {srcSet && <source type="image/webp" srcSet={srcSet} sizes={sizes} />}
    <img
      src={src} alt={alt} decoding="async" loading={eager ? 'eager' : 'lazy'}
      // React 19 forwards fetchPriority to the DOM.
      fetchPriority={eager ? 'high' : 'auto'}
      ref={el => { if (el?.complete && el.naturalWidth) setLoaded(true); }}
      onLoad={() => setLoaded(true)}
    />
  </picture>;
}

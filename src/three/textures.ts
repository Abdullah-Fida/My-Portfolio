import { useLoader } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Textures decoded off the main thread.
 *
 * A plain TextureLoader hands WebGL an <img>, and the browser then decodes and converts each large
 * JPEG on the main thread during the upload (seconds, for the screen captures). ImageBitmapLoader
 * decodes in the background, flipped and ready, so the upload itself is cheap.
 *
 * Safari's and older Firefox's ImageBitmap support is unreliable with these options, so they keep
 * the standard loader.
 */
const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
const bitmapsOk = typeof createImageBitmap !== 'undefined'
  && !/^((?!chrome|android).)*safari/i.test(ua)
  && !(/firefox\/(\d+)/i.test(ua) && Number(/firefox\/(\d+)/i.exec(ua)![1]) < 98);

class BitmapTextureLoader extends THREE.Loader<THREE.Texture> {
  load(url: string, onLoad: (t: THREE.Texture) => void, onProgress?: (e: ProgressEvent) => void, onError?: (e: unknown) => void) {
    if (!bitmapsOk) {
      const t = new THREE.TextureLoader(this.manager).load(url, onLoad, onProgress, onError);
      return t;
    }
    const loader = new THREE.ImageBitmapLoader(this.manager);
    loader.setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none' });
    const texture = new THREE.Texture();
    loader.load(url, bitmap => {
      texture.image = bitmap;
      texture.flipY = false; // already flipped during decode
      texture.needsUpdate = true;
      onLoad(texture);
    }, onProgress, onError);
    return texture;
  }
}

function prepare(t: THREE.Texture) {
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}

/** Load several textures (suspends until all are ready). */
export function useTextures(urls: string[]): THREE.Texture[] {
  return (useLoader(BitmapTextureLoader, urls) as THREE.Texture[]).map(prepare);
}

/** Load one texture (suspends until ready). */
export function useTex(url: string): THREE.Texture {
  return prepare(useLoader(BitmapTextureLoader, url) as THREE.Texture);
}

import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';
import { BASE_URL, BLOG_TITLE } from './const';

export const DEFAULT_OG_IMAGE = `${BASE_URL}/logo-for-facebook.png`;
export const DEFAULT_TWITTER_IMAGE = `${BASE_URL}/logo-for-twitter.png`;
export const DEFAULT_OG_IMAGE_ALT = `${BLOG_TITLE} の OGP 画像`;
export const DEFAULT_OG_IMAGE_HEIGHT = 630;
export const DEFAULT_OG_IMAGE_TYPE = 'image/png';
export const DEFAULT_OG_IMAGE_WIDTH = 1200;

/** 記事固有の OGP 画像の絶対 URL。WebP を読めないサービスもあるので PNG で出す。 */
export const getOgImageUrl = async (image: ImageMetadata): Promise<string> => {
  const { src } = await getImage({
    src: image,
    format: 'png',
    quality: 80,
    layout: 'none',
  });
  return new URL(src, BASE_URL).toString();
};

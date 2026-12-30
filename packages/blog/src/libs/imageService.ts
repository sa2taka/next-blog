import type { ImageTransform, LocalImageService } from 'astro';
import sharpService from 'astro/assets/services/sharp';

const isGif = ({ src }: ImageTransform) =>
  typeof src === 'object' && src.format === 'gif';

/**
 * Astro の sharp による画像最適化。ただし、GIF は変換せずにそのまま出す。
 *
 * 記事の GIF は画面録画で、アニメーション WebP にも sharp の GIF にも、変換すると大きくなるものがある。
 */
const imageService: LocalImageService = {
  ...sharpService,
  validateOptions: async (options, imageConfig, logger) => {
    const validated = await sharpService.validateOptions!(
      options,
      imageConfig,
      logger
    );
    return isGif(validated)
      ? { ...validated, format: 'gif', widths: undefined, sizes: undefined }
      : validated;
  },
  transform: async (inputBuffer, transform, imageConfig, logger) =>
    transform.format === 'gif'
      ? { data: inputBuffer, format: 'gif' }
      : sharpService.transform(inputBuffer, transform, imageConfig, logger),
};

export default imageService;

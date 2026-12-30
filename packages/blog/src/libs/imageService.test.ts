import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ImageMetadata } from 'astro';
import imageService from './imageService.ts';

type TransformParameters = Parameters<typeof imageService.transform>;

const imageConfig = {
  service: { entrypoint: '', config: {} },
} as unknown as TransformParameters[2];
const logger = {} as TransformParameters[3];

const gif: ImageMetadata = {
  src: '/recording.gif',
  width: 1200,
  height: 600,
  format: 'gif',
};

test('when the source is a GIF, should offer only the original image', async () => {
  const options = await imageService.validateOptions!(
    { src: gif, width: 800, height: 400, widths: [800, 1200], sizes: '800px' },
    imageConfig,
    logger
  );

  assert.deepEqual(
    await imageService.getSrcSet!(options, imageConfig, logger),
    []
  );
});

test('when the source is a GIF, should output its bytes unchanged', async () => {
  const original = new Uint8Array([1, 2, 3]);
  const options = await imageService.validateOptions!(
    { src: gif, width: 800, height: 400 },
    imageConfig,
    logger
  );

  const { data } = await imageService.transform(
    original,
    options as TransformParameters[1],
    imageConfig,
    logger
  );

  assert.deepEqual(data, original);
});

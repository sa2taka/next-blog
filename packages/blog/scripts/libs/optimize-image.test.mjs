import assert from 'node:assert/strict';
import { test } from 'node:test';
import sharp from 'sharp';

import { optimizeImage } from './optimize-image.mjs';

const createImage = (width, height) =>
  sharp({ create: { width, height, channels: 3, background: '#336699' } });

const createAnimatedGif = async ({ width, height, frames }) => {
  const images = await Promise.all(
    Array.from({ length: frames }, (_, index) =>
      sharp({
        create: {
          width,
          height,
          channels: 3,
          background: { r: index * 60, g: 80, b: 120 },
        },
      })
        .png()
        .toBuffer()
    )
  );
  return sharp(images, { join: { animated: true } })
    .gif()
    .toBuffer();
};

test('when a PNG is larger than twice the display size, should shrink it keeping its aspect ratio', async () => {
  const png = await createImage(3200, 1000).png().toBuffer();

  const { format, width, height } = await sharp(
    await optimizeImage(png)
  ).metadata();

  assert.deepEqual(
    { format, width, height },
    { format: 'png', width: 1600, height: 500 }
  );
});

test('when a PNG is taller than twice the display size, should shrink it to the height limit', async () => {
  const png = await createImage(1000, 2560).png().toBuffer();

  const { width, height } = await sharp(await optimizeImage(png)).metadata();

  assert.deepEqual({ width, height }, { width: 500, height: 1280 });
});

test('when a PNG is exactly twice the display size, should leave it as is', async () => {
  const png = await createImage(1600, 1280).png().toBuffer();

  assert.equal(await optimizeImage(png), undefined);
});

test('when a JPEG has no metadata and fits, should leave it as is', async () => {
  const jpeg = await createImage(800, 600).jpeg().toBuffer();

  assert.equal(await optimizeImage(jpeg), undefined);
});

const LOCATION_EXIF = {
  IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '35/1 0/1 0/1' },
};
const LOCATION_XMP = `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description xmlns:exif="http://ns.adobe.com/exif/1.0/" exif:GPSLatitude="35,0.0N"/>
</rdf:RDF></x:xmpmeta><?xpacket end="w"?>`;

const locationCases = [
  {
    place: 'JPEG EXIF',
    embedLocation: (image) => image.jpeg().withExif(LOCATION_EXIF),
  },
  {
    place: 'JPEG XMP',
    embedLocation: (image) => image.jpeg().withXmp(LOCATION_XMP),
  },
  {
    place: 'PNG EXIF',
    embedLocation: (image) => image.png().withExif(LOCATION_EXIF),
  },
];

for (const { place, embedLocation } of locationCases) {
  test(`when the shooting location is in ${place}, should remove it`, async () => {
    const photo = await embedLocation(createImage(800, 600)).toBuffer();

    const { exif, xmp } = await sharp(await optimizeImage(photo)).metadata();

    assert.deepEqual({ exif, xmp }, { exif: undefined, xmp: undefined });
  });
}

test('when the image is in a format the build does not publish, should leave it as is', async () => {
  const webp = await createImage(2400, 1200).webp().toBuffer();

  assert.equal(await optimizeImage(webp), undefined);
});

test('when a photo relies on metadata for its rotation, should rotate the pixels', async () => {
  const photo = await createImage(800, 600)
    .jpeg()
    .withMetadata({ orientation: 6 })
    .toBuffer();

  const { width, height } = await sharp(await optimizeImage(photo)).metadata();

  assert.deepEqual({ width, height }, { width: 600, height: 800 });
});

test('when a GIF is wider than the display size, should shrink it without losing frames', async () => {
  const gif = await createAnimatedGif({ width: 1600, height: 600, frames: 3 });

  const { format, width, pageHeight, pages } = await sharp(
    await optimizeImage(gif),
    { animated: true }
  ).metadata();

  assert.deepEqual(
    { format, width, pageHeight, pages },
    { format: 'gif', width: 800, pageHeight: 300, pages: 3 }
  );
});

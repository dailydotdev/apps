// media.daily.dev serves only allowlisted transformations without a
// signature (Cloudinary strict mode), and what is allowlisted is the string
// Cloudinary resolves per request: f_auto becomes f_avif, f_webp or the
// source format depending on Accept, and q_auto a level that Save-Data
// lowers. Any width the code builds must be allowlisted in every one of
// those forms, or browsers that get the missing form see a broken image.
//
//   node packages/shared/scripts/checkImageWidths.mjs
import {
  dailyMediaCropByWidth,
  getResizedImageUrl,
  smallPostImage,
} from '../src/lib/image.ts';

// A post cover, and a GIF kept a still frame with pg_1.
const samples = [
  'https://media.daily.dev/image/upload/f_auto,q_auto/v1722860399/public/Placeholder%2001',
  'https://media.daily.dev/image/upload/f_auto,pg_1,q_auto/v1670512489/public/notification_animated.gif',
];

const requestForms = [
  { name: 'AVIF', headers: { accept: 'image/avif,image/webp,image/*,*/*;q=0.8' } },
  { name: 'WebP', headers: { accept: 'image/webp,image/*,*/*;q=0.8' } },
  { name: 'fallback', headers: { accept: 'image/png,image/*;q=0.8,*/*;q=0.5' } },
  {
    name: 'WebP with Save-Data',
    headers: { accept: 'image/webp,image/*,*/*;q=0.8', 'save-data': 'on' },
  },
];

const widths = Object.keys(dailyMediaCropByWidth).map(Number);
const urls = [
  ...new Set(
    samples.flatMap((sample) => [
      ...widths.map((width) => getResizedImageUrl(sample, width)),
      smallPostImage(sample),
    ]),
  ),
].filter((url) => !samples.includes(url));

const results = await Promise.all(
  urls.flatMap((url) =>
    requestForms.map(async ({ name, headers }) => {
      const response = await fetch(url, { headers, method: 'GET' });
      await response.arrayBuffer();
      return { url, name, status: response.status };
    }),
  ),
);

const failures = results.filter(({ status }) => status !== 200);
console.log(
  `Checked ${urls.length} URLs (widths ${widths.join(', ')}) in ${requestForms.length} request forms`,
);
failures.forEach(({ url, name, status }) =>
  console.log(`::error title=Image width not allowlisted::${status} for ${name}: ${url}`),
);
if (failures.length > 0) {
  console.log(
    'Allowlist every resolved form of the new transformation in Cloudinary before shipping it (see the comment above DAILY_MEDIA_RESIZABLE_PATTERN in lib/image.ts).',
  );
  process.exitCode = 1;
}

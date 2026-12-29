import { createSerwistRoute } from '@serwist/turbopack';

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } =
  createSerwistRoute({
    swSrc: 'app/sw.ts',
    useNativeEsbuild: true,
    // Only fetched when the API does not know a document, so never precached.
    globIgnores: [
      '**/node_modules/**/*',
      'public/app/assets/persisted-documents.json',
    ],
  });

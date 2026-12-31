import type { LinkHTMLAttributes, ReactElement } from 'react';
import React from 'react';
import Head from 'next/head';
import type { NextSeoProps } from 'next-seo/lib/types';

const toSnakeCase = (value: string): string =>
  value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);

// A page's title goes into the template that `DefaultSeo` set for the app.
let appTitleTemplate = '';

const getTags = (seo: NextSeoProps): ReactElement[] => {
  const { openGraph, twitter, robotsProps } = seo;
  const tags: ReactElement[] = [];
  const addMeta = (
    attribute: 'name' | 'property',
    name: string,
    content?: string | number | null,
    key = name,
  ): void => {
    if (content) {
      tags.push(
        <meta key={key} {...{ [attribute]: name }} content={`${content}`} />,
      );
    }
  };

  appTitleTemplate = seo.titleTemplate || appTitleTemplate;
  const title =
    seo.title && appTitleTemplate
      ? appTitleTemplate.replace(/%s/g, () => seo.title as string)
      : seo.title;

  if (title) {
    tags.push(<title key="title">{title}</title>);
  }

  const { maxSnippet, maxImagePreview, maxVideoPreview } = robotsProps ?? {};
  addMeta(
    'name',
    'robots',
    [
      seo.noindex ? 'noindex' : 'index',
      seo.nofollow ? 'nofollow' : 'follow',
      maxSnippet && `max-snippet:${maxSnippet}`,
      maxImagePreview && `max-image-preview:${maxImagePreview}`,
      maxVideoPreview && `max-video-preview:${maxVideoPreview}`,
    ]
      .filter(Boolean)
      .join(','),
  );
  addMeta('name', 'description', seo.description);
  addMeta('name', 'twitter:card', twitter?.cardType);
  addMeta('name', 'twitter:site', twitter?.site);
  addMeta('name', 'twitter:creator', twitter?.handle);
  addMeta('property', 'og:title', openGraph?.title || title);
  addMeta(
    'property',
    'og:description',
    openGraph?.description || seo.description,
  );

  if (openGraph) {
    const type = openGraph.type?.toLowerCase();
    addMeta('property', 'og:url', openGraph.url || seo.canonical);
    addMeta('property', 'og:type', type);

    const details =
      type === 'profile' || type === 'article' ? openGraph[type] : undefined;
    Object.entries(details ?? {}).forEach(([field, value]) => {
      if (!Array.isArray(value)) {
        addMeta('property', `${type}:${toSnakeCase(field)}`, value);
        return;
      }

      const name = `${type}:${field.replace(/s$/, '')}`;
      value.forEach((item, index) =>
        addMeta('property', name, item, `${name}:0${index}`),
      );
    });

    openGraph.images?.forEach((image, index) => {
      const add = (field: string, value?: string | number): void =>
        addMeta('property', `og:image${field}`, value, `image${field}${index}`);
      add('', image.url);
      add(':alt', image.alt);
      add(':secure_url', image.secureUrl);
      add(':type', image.type);
      add(':width', image.width);
      add(':height', image.height);
    });
    addMeta('property', 'og:locale', openGraph.locale);
    addMeta(
      'property',
      'og:site_name',
      openGraph.siteName || openGraph.site_name,
    );
  }

  if (seo.canonical) {
    tags.push(<link key="canonical" rel="canonical" href={seo.canonical} />);
  }

  seo.additionalLinkTags?.forEach((tag) => {
    tags.push(
      <link
        key={`link${tag.href}${tag.rel}`}
        {...(tag as LinkHTMLAttributes<HTMLLinkElement>)}
      />,
    );
  });

  return tags;
};

/**
 * Stands in for next-seo, which ships every option it supports to every page.
 * This one renders the options our pages use, with the same tags: open graph
 * books, videos and audio, `additionalMetaTags`, `facebook`, `themeColor` and
 * alternates are not supported.
 */
export const Seo = (props: NextSeoProps): ReactElement => (
  <Head>{getTags(props)}</Head>
);

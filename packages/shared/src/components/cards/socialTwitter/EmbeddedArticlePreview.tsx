import type { ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';
import type { Post } from '../../../graphql/posts';
import Link from '../../utilities/Link';
import { LazyImage } from '../../LazyImage';
import { ProfileImageSize, ProfilePicture } from '../../ProfilePicture';
import { IconSize } from '../../Icon';
import { ArrowIcon, TwitterIcon } from '../../icons';
import {
  cloudinaryPostImageCoverPlaceholder,
  isPlaceholderImage,
} from '../../../lib/image';
import {
  getSocialTextDirectionProps,
  getSocialTwitterMetadata,
} from './socialTwitterHelpers';

interface EmbeddedArticlePreviewProps {
  post: Post;
  className?: string;
}

export const isSharedXArticle = (post: Post): boolean =>
  (post.subType === 'repost' || post.subType === 'quote') &&
  post.sharedPost?.subType === 'article';

export function EmbeddedArticlePreview({
  post,
  className,
}: EmbeddedArticlePreviewProps): ReactElement | null {
  const article = post.sharedPost;
  if (!article) {
    return null;
  }

  const { embeddedTweetIdentity, embeddedTweetAvatarUser } =
    getSocialTwitterMetadata(post);
  const textDirectionProps = getSocialTextDirectionProps(article.language);
  const shouldRenderImage =
    !!article.image && !isPlaceholderImage(article.image);

  return (
    <Link href={article.commentsPermalink}>
      <a
        className={classNames(
          'flex flex-col rounded-12 border border-border-subtlest-tertiary p-3 hover:bg-surface-hover',
          className,
        )}
        data-testid="embedded-article-preview"
      >
        <div className="flex min-w-0 items-center gap-1">
          <ProfilePicture
            user={embeddedTweetAvatarUser}
            size={ProfileImageSize.Size16}
            className="shrink-0"
            nativeLazyLoading
          />
          {!!embeddedTweetIdentity && (
            <p
              dir="ltr"
              className="min-w-0 shrink truncate font-bold text-text-primary typo-caption1"
            >
              {embeddedTweetIdentity}
            </p>
          )}
          <TwitterIcon
            className="ml-auto shrink-0 text-text-tertiary"
            size={IconSize.XSmall}
          />
        </div>
        <h2
          {...textDirectionProps}
          className="mt-2 break-words font-bold text-text-primary typo-title3"
        >
          {article.title}
        </h2>
        {shouldRenderImage && (
          <LazyImage
            imgSrc={article.image}
            imgAlt="Article cover image"
            ratio="52%"
            className="mt-3 w-full rounded-12"
            fallbackSrc={cloudinaryPostImageCoverPlaceholder}
          />
        )}
        {!!article.summary && (
          <p
            {...textDirectionProps}
            className="mt-3 line-clamp-3 break-words text-text-tertiary typo-callout"
          >
            {article.summary}
          </p>
        )}
        <span className="mt-3 flex items-center gap-1 font-bold text-text-link typo-callout">
          Read the article
          <ArrowIcon className="rotate-90" size={IconSize.XSmall} />
        </span>
      </a>
    </Link>
  );
}

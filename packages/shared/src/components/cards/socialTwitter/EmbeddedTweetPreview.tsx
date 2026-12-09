import type { ReactElement, ReactNode } from 'react';
import React from 'react';
import classNames from 'classnames';
import type { Post } from '../../../graphql/posts';
import { LazyImage } from '../../LazyImage';
import { ProfileImageSize, ProfilePicture } from '../../ProfilePicture';
import { IconSize } from '../../Icon';
import { TwitterIcon } from '../../icons';
import {
  cloudinaryPostImageCoverPlaceholder,
  isPlaceholderImage,
} from '../../../lib/image';
import {
  getSocialTextDirectionProps,
  getSocialTwitterMetadata,
} from './socialTwitterHelpers';
import { isPostRead } from '../../../graphql/posts';
import { PostImage } from '../../post/PostImage';

interface EmbeddedTweetPreviewProps {
  post: Post;
  className?: string;
  textClampClass: string;
  bodyClassName?: string;
  showXLogo?: boolean;
  fillAvailableHeight?: boolean;
  showImage?: boolean;
  interactiveImage?: boolean;
  children?: ReactNode;
}

export function EmbeddedTweetPreview({
  post,
  className,
  textClampClass,
  bodyClassName,
  showXLogo = true,
  fillAvailableHeight = false,
  showImage = false,
  interactiveImage = false,
  children,
}: EmbeddedTweetPreviewProps): ReactElement {
  const resolvedBodyClassName = bodyClassName ?? 'typo-callout';

  // When the post has its own commentary (title differs from referenced tweet),
  // show the top tweet data; otherwise fall back to the referenced/shared tweet
  const hasOwnCommentary = !!(post.titleHtml?.trim() || post.title?.trim());
  const useMainPostData = hasOwnCommentary;

  const tweetLanguage = useMainPostData
    ? post.language
    : post.sharedPost?.language || post.language;
  const tweetTextDirectionProps = getSocialTextDirectionProps(tweetLanguage);
  const tweetBody = useMainPostData
    ? post.title
    : post.sharedPost?.title || post.title;
  const tweetBodyHtml = useMainPostData
    ? post.titleHtml
    : post.sharedPost?.titleHtml || post.sharedPost?.title || post.titleHtml;
  const tweetImage = useMainPostData
    ? post.image
    : post.sharedPost?.image || post.image;
  const shouldRenderTweetImage =
    showImage && !!tweetImage && !isPlaceholderImage(tweetImage);

  const {
    embeddedTweetIdentity,
    embeddedTweetAvatarUser,
    mainPostIdentity,
    mainPostAvatarUser,
  } = getSocialTwitterMetadata(post);

  const identity = useMainPostData ? mainPostIdentity : embeddedTweetIdentity;
  const avatarUser = useMainPostData
    ? mainPostAvatarUser
    : embeddedTweetAvatarUser;

  const tweetBodyClassName = classNames(
    'min-h-0 whitespace-pre-line break-words',
    resolvedBodyClassName,
    isPostRead(post) ? 'text-text-tertiary' : 'text-text-primary',
    textClampClass,
  );

  return (
    <div
      className={classNames(
        'flex min-h-0 flex-col overflow-hidden rounded-12 border border-border-subtlest-tertiary p-3',
        fillAvailableHeight && 'flex-1',
        className,
      )}
    >
      <div className="flex min-w-0 shrink-0 items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-1">
          <ProfilePicture
            user={avatarUser}
            size={ProfileImageSize.Size16}
            className="shrink-0"
            nativeLazyLoading
          />
          <div className="min-w-0 flex-1">
            {!!identity && (
              <p
                dir="ltr"
                suppressHydrationWarning
                className={classNames(
                  'w-full truncate font-bold typo-caption1',
                  isPostRead(post) ? 'text-text-tertiary' : 'text-text-primary',
                )}
              >
                {identity}
              </p>
            )}
          </div>
        </div>
        {showXLogo && (
          <TwitterIcon
            className="ml-auto shrink-0 text-text-tertiary"
            size={IconSize.XSmall}
          />
        )}
      </div>
      <div
        className={classNames(
          'mt-1 min-h-0',
          fillAvailableHeight && 'flex-1 overflow-hidden',
        )}
      >
        {tweetBodyHtml ? (
          <p
            {...tweetTextDirectionProps}
            suppressHydrationWarning
            className={tweetBodyClassName}
            dangerouslySetInnerHTML={{ __html: tweetBodyHtml }}
          />
        ) : (
          <p
            {...tweetTextDirectionProps}
            suppressHydrationWarning
            className={tweetBodyClassName}
          >
            {tweetBody}
          </p>
        )}
      </div>
      {shouldRenderTweetImage &&
        (interactiveImage ? (
          <PostImage src={tweetImage} className="mt-3" loading="eager" />
        ) : (
          <LazyImage
            imgSrc={tweetImage}
            imgAlt="Post cover image"
            ratio="52%"
            eager
            className="mt-3 h-auto w-full rounded-12 object-cover"
            fallbackSrc={cloudinaryPostImageCoverPlaceholder}
          />
        ))}
      {children}
    </div>
  );
}

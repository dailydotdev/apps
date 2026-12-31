import type { ReactElement } from 'react';
import React, { useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/router';
import type { DrawerRef } from '../../components/drawers/Drawer';
import { Drawer } from '../../components/drawers/Drawer';
import { PhonePostLoadingPlaceholder } from '../../components/post/PostLoadingPlaceholder';
import type { Post } from '../../graphql/posts';
import { useCloseOnBack } from '../../hooks/useCloseOnBack';
import { usePostById } from '../../hooks/usePostById';
import { getPostPath } from '../../lib/links';
import type { UpdateFilmPost } from './types';

const importSheetPost = () =>
  import(/* webpackChunkName: "filmSheetPost" */ './SheetPost');

const SheetPost = dynamic(
  () => importSheetPost().then((module) => module.SheetPost),
  { loading: () => <PhonePostLoadingPlaceholder /> },
);

interface PostSheetProps {
  /** What the film knows of the post. The rest loads as soon as this mounts. */
  post: Post;
  isOpen: boolean;
  onClose: () => void;
  onUpdatePost: UpdateFilmPost;
}

/** A post over the film, which waits behind it for the sheet to come down. */
export const PostSheet = ({
  post: { id, title },
  post: filmPost,
  isOpen,
  onClose,
  onUpdatePost,
}: PostSheetProps): ReactElement => {
  const drawer = useRef<DrawerRef>(null);
  const router = useRouter();
  const { post, isError } = usePostById({ id, options: { retry: false } });
  const path = getPostPath(filmPost);

  useCloseOnBack({
    enabled: isOpen,
    onBack: () => drawer.current?.onClose(),
  });

  useEffect(() => {
    importSheetPost().catch(() => undefined);
    import('../../components/post/PostContent').catch(() => undefined);
  }, []);

  // The page of the post knows what to say when there is none.
  const isMissing = isError && !post;
  useEffect(() => {
    if (isOpen && isMissing) {
      router.push(path);
    }
  }, [isMissing, isOpen, path, router]);

  // A vote in the sheet is there in the film too.
  const updateFilm = useRef(onUpdatePost);
  updateFilm.current = onUpdatePost;
  useEffect(() => {
    if (isOpen && post) {
      const { bookmarked, commented, numComments, numUpvotes, userState } =
        post;
      updateFilm.current(id, () => ({
        bookmarked,
        commented,
        numComments,
        numUpvotes,
        userState,
      }));
    }
  }, [id, isOpen, post]);

  return (
    <Drawer
      ref={drawer}
      isOpen={isOpen}
      onClose={onClose}
      appendOnRoot
      canExpand={false}
      aria-label={title}
      className={{
        overlay: '!bg-overlay-secondary-pepper',
        wrapper:
          'h-[calc(100%-3.5rem)] !max-h-none border-t border-border-subtlest-tertiary',
        drawer: 'p-0',
      }}
    >
      {post ? (
        <SheetPost post={post} onClose={() => drawer.current?.onClose()} />
      ) : (
        <PhonePostLoadingPlaceholder />
      )}
    </Drawer>
  );
};

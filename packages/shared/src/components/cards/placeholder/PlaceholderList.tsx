import type { ReactElement, Ref } from 'react';
import React, { forwardRef } from 'react';
import classNames from 'classnames';
import {
  CardContainer,
  CardContent,
  CardHeader,
  ListCard,
} from '../common/list/ListCard';
import { ElementPlaceholder } from '../../ElementPlaceholder';
import { TextPlaceholder, TitleTextPlaceholder } from '../../widgets/common';
import type { PlaceholderProps } from './common/common';

/**
 * Takes the height of a typical `ArticleList` at every width, so the rows
 * below it stay in place when the posts replace it.
 */
export const PlaceholderList = forwardRef(function PlaceholderCard(
  { className, ...props }: PlaceholderProps,
  ref: Ref<HTMLElement>,
): ReactElement {
  return (
    <ListCard aria-busy className={classNames(className)} {...props} ref={ref}>
      <CardContainer>
        <CardHeader>
          <ElementPlaceholder className="size-10 rounded-12 tablet:rounded-full" />
          <div className="ml-4 grid flex-1 content-center gap-1">
            <TextPlaceholder className="w-20" />
            <TextPlaceholder className="w-40" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="mr-4 flex flex-1 flex-col">
            <div className="mt-4 flex flex-col gap-3">
              <TitleTextPlaceholder className="w-full" />
              <TitleTextPlaceholder className="w-1/2" />
            </div>
            <div className="mt-2 flex flex-col gap-1.5">
              <TextPlaceholder className="w-full" />
              <TextPlaceholder className="w-full" />
              <TextPlaceholder className="w-3/4" />
            </div>
            <ElementPlaceholder className="my-2 h-6 w-40 rounded-8" />
            <ElementPlaceholder className="hidden h-8 w-56 rounded-12 tablet:block" />
          </div>
          <ElementPlaceholder className="mt-4 h-40 w-full rounded-12 mobileXL:w-60" />
        </CardContent>
      </CardContainer>
      <ElementPlaceholder className="mt-4 h-8 w-56 rounded-12 tablet:hidden" />
    </ListCard>
  );
});

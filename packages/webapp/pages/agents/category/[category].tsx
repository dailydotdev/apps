import type { GetServerSideProps } from 'next';
import type { ReactElement } from 'react';
import React from 'react';
import { AgentstoreCategoryPage } from '@dailydotdev/shared/src/features/agentstore/components/AgentstoreCategoryPage';
import type { AgentstoreCategory } from '@dailydotdev/shared/src/features/agentstore/lib';
import { getAgentstoreCategory } from '@dailydotdev/shared/src/features/agentstore/lib';
import {
  AgentstorePage,
  agentstoreLayoutProps,
  getAgentstoreLayout,
  getAgentstoreServerSideProps,
} from '../../../components/agentstore/agentstorePage';

const CategoryPage = ({
  category,
}: {
  category: AgentstoreCategory;
}): ReactElement => (
  <AgentstorePage title={`${category.label} Agents`}>
    <AgentstoreCategoryPage category={category} />
  </AgentstorePage>
);

CategoryPage.getLayout = getAgentstoreLayout;
CategoryPage.layoutProps = agentstoreLayoutProps;

export default CategoryPage;

export const getServerSideProps: GetServerSideProps = async (context) => {
  const result = await getAgentstoreServerSideProps(context);
  if ('redirect' in result) {
    return result;
  }

  const category = getAgentstoreCategory(`${context.params?.category}`);

  return category ? { props: { category } } : { notFound: true };
};

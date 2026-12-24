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
  createAgentstoreServerSideProps,
  getAgentstoreSeo,
} from '../../../components/agentstore/agentstorePage';
import { noindexSeoProps } from '../../../next-seo';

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
  const category = getAgentstoreCategory(`${context.params?.category}`);
  const result = await createAgentstoreServerSideProps(() =>
    category
      ? getAgentstoreSeo({
          title: `Make your AI great at ${category.skill}`,
          description: `${category.promise}.`,
          image: ['agentstore', category.id],
        })
      : noindexSeoProps,
  )(context);
  if (!('props' in result)) {
    return result;
  }

  return category
    ? { props: { ...(await result.props), category } }
    : { notFound: true };
};

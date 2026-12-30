import React from 'react';
import { QueryClient } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import nock from 'nock';
import { TestBootProvider } from '../../../__tests__/helpers/boot';
import { mockGraphQL } from '../../../__tests__/helpers/graphql';
import loggedUser from '../../../__tests__/fixture/loggedUser';
import {
  ADD_USER_COMPANY_MUTATION,
  GET_USER_COMPANIES,
  VERIFY_USER_COMPANY_CODE_MUTATION,
} from '../../graphql/users';
import type { UserExperience } from '../../graphql/user/profile';
import {
  LINK_VERIFIED_COMPANY_TO_EXPERIENCE,
  UserExperienceType,
} from '../../graphql/user/profile';
import type { Company } from '../../lib/userCompany';
import { generateQueryKey, RequestKey } from '../../lib/query';
import VerifyExperienceModal from './VerifyExperienceModal';

const onRequestClose = jest.fn();
const email = 'ada@acme.com';
const acme = { id: 'acme', name: 'Acme', image: 'https://acme.com/logo.png' };
const experience: UserExperience = {
  id: 'e1',
  type: UserExperienceType.Work,
  title: 'Engineer',
  createdAt: '2026-01-01T00:00:00.000Z',
  company: null,
  customCompanyName: 'Acme Systems',
  verified: false,
};
const listKey = generateQueryKey(
  RequestKey.UserExperience,
  loggedUser,
  UserExperienceType.Work,
  'settings',
);

let client: QueryClient;

const renderModal = (companies: unknown[], job = experience) => {
  mockGraphQL({
    request: { query: GET_USER_COMPANIES },
    result: { data: { companies } },
  });
  client = new QueryClient();
  client.setQueryData(listKey, {
    edges: [{ node: experience }],
    pageInfo: {},
  });
  render(
    <TestBootProvider client={client} auth={{ user: loggedUser }}>
      <VerifyExperienceModal
        isOpen
        experience={job}
        onRequestClose={onRequestClose}
      />
    </TestBootProvider>,
  );
};

const mockLink = () =>
  mockGraphQL({
    request: {
      query: LINK_VERIFIED_COMPANY_TO_EXPERIENCE,
      variables: { id: experience.id, companyId: acme.id },
    },
    result: { data: { linkVerifiedCompanyToExperience: { id: 'e1' } } },
  });

const sendCodeTo = async (value: string) => {
  fireEvent.input(await screen.findByPlaceholderText('Work email'), {
    target: { value },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send code' }));
};

const expectJobLinked = () =>
  waitFor(() =>
    expect(client.getQueryData(listKey)).toMatchObject({
      edges: [{ node: { id: 'e1', company: acme, verified: true } }],
    }),
  );

beforeEach(() => {
  jest.clearAllMocks();
  nock.cleanAll();
});

describe('VerifyExperienceModal', () => {
  it('links the job without a code when the company is already verified', async () => {
    renderModal([{ email, company: acme }]);
    mockLink();

    expect(await screen.findByText('Is this job at Acme?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Yes, add my badge' }));

    await expectJobLinked();
    expect(onRequestClose).toHaveBeenCalled();
  });

  const verifyWithCode = async () => {
    mockGraphQL({
      request: { query: ADD_USER_COMPANY_MUTATION, variables: { email } },
      result: { data: { addUserCompany: { _: true } } },
    });
    mockGraphQL({
      request: {
        query: VERIFY_USER_COMPANY_CODE_MUTATION,
        variables: { email, code: '123456' },
      },
      result: { data: { verifyUserCompanyCode: { email, company: acme } } },
    });

    await sendCodeTo(email);
    fireEvent.input(await screen.findByPlaceholderText('Enter 6-digit code'), {
      target: { value: '123456' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Verify email' }));
  };

  it('links the job as soon as the code is confirmed', async () => {
    renderModal([]);
    mockLink();

    await verifyWithCode();

    await expectJobLinked();
    expect(onRequestClose).toHaveBeenCalled();
  });

  it('asks before replacing a company the person picked', async () => {
    renderModal([], {
      ...experience,
      company: { ...acme, id: 'other', name: 'Other' } as Company,
      customCompanyName: null,
    });

    await verifyWithCode();

    expect(await screen.findByText('Is this job at Acme?')).toBeInTheDocument();
    expect(onRequestClose).not.toHaveBeenCalled();
  });

  it('does not ask for a code while a verified company is in review', async () => {
    renderModal([{ email, company: null }]);

    await sendCodeTo('Ada@acme.com');

    expect(
      await screen.findByText(/This email is already verified/),
    ).toBeInTheDocument();
    expect(
      screen.queryByPlaceholderText('Enter 6-digit code'),
    ).not.toBeInTheDocument();
  });

  it.each([
    [
      'GRAPHQL_VALIDATION_FAILED',
      'Personal email addresses cannot be verified. Use your work email.',
      'Personal email addresses cannot be verified. Use your work email.',
    ],
    [
      'RATE_LIMITED',
      'Too many requests, please try again in 3000s',
      'You asked for too many codes. Try again in an hour.',
    ],
  ])('says why the code was not sent: %s', async (code, message, shown) => {
    renderModal([]);
    mockGraphQL({
      request: { query: ADD_USER_COMPANY_MUTATION, variables: { email } },
      result: {
        errors: [{ message, extensions: { code } }],
      } as never,
    });

    await sendCodeTo(email);

    expect(await screen.findByText(shown)).toBeInTheDocument();
  });
});

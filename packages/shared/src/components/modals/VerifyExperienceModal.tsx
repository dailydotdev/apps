import type { FormEvent, ReactElement } from 'react';
import React, { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MailIcon } from '../icons';
import { TextField } from '../fields/TextField';
import { Button, ButtonSize, ButtonVariant } from '../buttons/Button';
import useTimer from '../../hooks/useTimer';
import type { ApiErrorResult, Connection } from '../../graphql/common';
import { ApiError, getApiError, gqlClient } from '../../graphql/common';
import {
  ADD_USER_COMPANY_MUTATION,
  VERIFY_USER_COMPANY_CODE_MUTATION,
} from '../../graphql/users';
import type { Company, UserCompany } from '../../lib/userCompany';
import { generateQueryKey, RequestKey } from '../../lib/query';
import { useAuthContext } from '../../contexts/AuthContext';
import { labels } from '../../lib/labels';
import { useToastNotification } from '../../hooks/useToastNotification';
import { useUserCompaniesQuery } from '../../hooks/userCompany/useUserCompaniesQuery';
import type { LazyModalCommonProps } from './common/Modal';
import { Modal } from './common/Modal';
import { ModalHeader } from './common/ModalHeader';
import { ModalBody } from './common/ModalBody';
import {
  Typography,
  TypographyColor,
  TypographyType,
} from '../typography/Typography';
import { Image, ImageType } from '../image/Image';
import { Loader } from '../Loader';
import type {
  UserExperience,
  UserProfileExperienceData,
} from '../../graphql/user/profile';
import { linkVerifiedCompanyToExperience } from '../../graphql/user/profile';

const RESEND_SECONDS = 60;

const copy = {
  invalidEmail: 'Check the email address and try again.',
  tooManyCodes: 'You asked for too many codes. Try again in an hour.',
  tooManyTries: 'Too many tries. Try again in an hour.',
  wrongCode: "That code isn't right. Use the one in the latest email.",
  expiredCode: 'That code expired. Send a new one.',
  inReview:
    "This email is already verified, so you don't need a code. We're still reviewing your company, and you can add the badge once that's done.",
};

type VerifiableExperience = Pick<
  UserExperience,
  'id' | 'title' | 'company' | 'customCompanyName'
>;

type VerifyExperienceModalProps = LazyModalCommonProps & {
  experience: VerifiableExperience;
};

const isSameName = (typed: string, name: string): boolean => {
  const [a, b] = [typed.toLowerCase(), name.toLowerCase()];
  return a.includes(b) || b.includes(a);
};

const getLinkableCompanies = (
  experience: VerifiableExperience,
  userCompanies: UserCompany[],
): Company[] => {
  const companies = userCompanies.flatMap(({ company }) => company ?? []);

  if (experience.company) {
    return companies.filter(({ id }) => id === experience.company?.id);
  }

  const typedName = experience.customCompanyName ?? '';
  return [
    ...companies.filter(({ name }) => isSameName(typedName, name)),
    ...companies.filter(({ name }) => !isSameName(typedName, name)),
  ];
};

function VerifyExperienceModal({
  onRequestClose,
  experience,
  ...props
}: VerifyExperienceModalProps): ReactElement {
  const queryClient = useQueryClient();
  const { user } = useAuthContext();
  const { displayToast } = useToastNotification();
  const { userCompanies, isLoading } = useUserCompaniesQuery();
  const [workEmail, setWorkEmail] = useState('');
  const [emailHint, setEmailHint] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [code, setCode] = useState('');
  const [codeHint, setCodeHint] = useState<string>();
  const [codeSentTo, setCodeSentTo] = useState<string>();
  const [selectedCompany, setSelectedCompany] = useState<Company>();
  const [declinedIds, setDeclinedIds] = useState<string[]>([]);
  const { timer = 0, setTimer, runTimer } = useTimer(() => {}, 0);

  const companyToConfirm = useMemo(
    () =>
      selectedCompany ??
      (codeSentTo
        ? undefined
        : getLinkableCompanies(experience, userCompanies).find(
            ({ id }) => !declinedIds.includes(id),
          )),
    [codeSentTo, declinedIds, experience, selectedCompany, userCompanies],
  );
  const isWaitingToResend = timer > 0 && workEmail.trim() === codeSentTo;
  const jobCompanyName =
    experience.company?.name ?? experience.customCompanyName;

  const updateExperiences = (
    isMatch: (node: UserExperience) => boolean,
    update: Partial<UserExperience>,
  ) => {
    const updateEdges = <T extends UserExperience>({
      edges,
      ...connection
    }: Connection<T>): Connection<T> => ({
      ...connection,
      edges: edges.map((edge) =>
        isMatch(edge.node)
          ? { ...edge, node: { ...edge.node, ...update } }
          : edge,
      ),
    });

    // Both the profile and the settings lists
    queryClient.setQueriesData<
      UserProfileExperienceData | Connection<UserExperience>
    >(
      { queryKey: generateQueryKey(RequestKey.UserExperience, user) },
      (currentData) => {
        if (!currentData) {
          return currentData;
        }

        if ('work' in currentData) {
          return { ...currentData, work: updateEdges(currentData.work) };
        }

        return 'edges' in currentData ? updateEdges(currentData) : currentData;
      },
    );
  };

  const { mutate: linkCompany, isPending: isLinking } = useMutation({
    mutationFn: (company: Company) =>
      linkVerifiedCompanyToExperience(experience.id, company.id),
    onSuccess: (_, company) => {
      updateExperiences(
        (node) =>
          node.id === experience.id ||
          (!experience.company &&
            !node.company &&
            !!node.customCompanyName &&
            node.customCompanyName === experience.customCompanyName),
        {
          company,
          image: company.image,
          customCompanyName: null,
          verified: true,
        },
      );
      displayToast(`You now have the ${company.name} badge`);
      onRequestClose();
    },
    onError: (_, company) => {
      displayToast(labels.error.generic);
      setSelectedCompany(company);
    },
  });

  const linkOrConfirm = (company: Company) => {
    // Typing the work email for this job is already the answer, unless linking
    // would replace a company the person picked.
    if (experience.company && experience.company.id !== company.id) {
      setSelectedCompany(company);
      return;
    }

    linkCompany(company);
  };

  const { mutate: sendCode, isPending: isSending } = useMutation({
    mutationFn: (email: string) =>
      gqlClient.request(ADD_USER_COMPANY_MUTATION, { email }),
    onSuccess: (_, email) => {
      setTimer(RESEND_SECONDS);
      runTimer();
      setCode('');
      setCodeHint(undefined);
      setCodeSentTo(email);
    },
    onError: (error: ApiErrorResult) => {
      if (getApiError(error, ApiError.RateLimited)) {
        setEmailHint(copy.tooManyCodes);
        return;
      }

      const invalid = getApiError(error, ApiError.GraphqlValidationFailed);
      if (invalid) {
        setEmailHint(invalid.message || copy.invalidEmail);
        return;
      }

      displayToast(labels.error.generic);
    },
  });

  const { mutate: verifyCode, isPending: isVerifying } = useMutation({
    mutationFn: (email: string) =>
      gqlClient.request<{ verifyUserCompanyCode: UserCompany }>(
        VERIFY_USER_COMPANY_CODE_MUTATION,
        { email, code },
      ),
    onSuccess: ({ verifyUserCompanyCode: verified }) => {
      queryClient.setQueryData<UserCompany[]>(
        generateQueryKey(RequestKey.UserCompanies, user),
        (current) => [...(current ?? []), verified],
      );

      const { company } = verified;

      if (!company) {
        updateExperiences((node) => !node.company, { verified: true });
        displayToast('Verification initiated');
        onRequestClose();
        return;
      }

      updateExperiences((node) => node.company?.id === company.id, {
        verified: true,
      });

      linkOrConfirm(company);
    },
    onError: (error: ApiErrorResult) => {
      if (getApiError(error, ApiError.RateLimited)) {
        setCodeHint(copy.tooManyTries);
      } else if (getApiError(error, ApiError.GraphqlValidationFailed)) {
        setCodeHint(copy.wrongCode);
      } else if (getApiError(error, ApiError.NotFound)) {
        setCodeHint(copy.expiredCode);
      } else {
        displayToast(labels.error.generic);
      }
    },
  });

  const onSendCode = () => {
    const email = workEmail.trim();
    const verified = userCompanies.find(
      (item) => item.email.toLowerCase() === email.toLowerCase(),
    );

    if (!verified) {
      sendCode(email);
      return;
    }

    if (verified.company) {
      linkOrConfirm(verified.company);
      return;
    }

    setNotice(copy.inReview);
  };

  const onDeclineCompany = () => {
    if (companyToConfirm) {
      setDeclinedIds((ids) => [...ids, companyToConfirm.id]);
    }
    setSelectedCompany(undefined);
    setCodeSentTo(undefined);
    setWorkEmail('');
    setTimer(0);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();

    if (codeSentTo) {
      if (code) {
        verifyCode(codeSentTo);
      }
      return;
    }

    if (workEmail && !isSending) {
      onSendCode();
    }
  };

  const renderContent = () => {
    if (isLoading) {
      return <Loader className="mx-auto my-6" />;
    }

    if (companyToConfirm) {
      return (
        <div className="flex flex-col items-center gap-4 text-center">
          <Image
            className="size-16 rounded-16 object-cover"
            type={ImageType.Organization}
            src={companyToConfirm.image}
            alt={`${companyToConfirm.name} logo`}
          />
          <div className="flex flex-col gap-1">
            <Typography type={TypographyType.Title3} bold>
              Is this job at {companyToConfirm.name}?
            </Typography>
            <Typography
              type={TypographyType.Callout}
              color={TypographyColor.Secondary}
            >
              {experience.title}
              {jobCompanyName ? `, ${jobCompanyName}` : ''}
            </Typography>
          </div>
          {!codeSentTo && (
            <Typography
              type={TypographyType.Callout}
              color={TypographyColor.Tertiary}
            >
              You already verified your {companyToConfirm.name} work email, so
              you don&apos;t need a code.
            </Typography>
          )}
          <div className="flex w-full flex-col gap-2">
            <Button
              type="button"
              className="w-full"
              variant={ButtonVariant.Primary}
              loading={isLinking}
              onClick={() => linkCompany(companyToConfirm)}
            >
              Yes, add my badge
            </Button>
            <Button
              type="button"
              className="w-full"
              variant={ButtonVariant.Tertiary}
              disabled={isLinking}
              onClick={onDeclineCompany}
            >
              No, it&apos;s another company
            </Button>
          </div>
        </div>
      );
    }

    return (
      <form className="flex flex-col gap-3" onSubmit={onSubmit}>
        <Typography
          type={TypographyType.Callout}
          color={TypographyColor.Secondary}
        >
          {jobCompanyName
            ? `Use your ${jobCompanyName} email. We'll send you a 6-digit code.`
            : "Use your work email. We'll send you a 6-digit code."}
        </Typography>
        <TextField
          leftIcon={<MailIcon />}
          type="email"
          inputId="new_email"
          name="traits.email"
          label="Work email"
          value={workEmail}
          valueChanged={(value) => {
            setWorkEmail(value);
            setEmailHint(undefined);
            setNotice(undefined);
          }}
          hint={emailHint}
          valid={!emailHint}
          actionButton={
            <Button
              variant={ButtonVariant.Primary}
              type="button"
              disabled={!workEmail || isWaitingToResend}
              loading={isSending || isLinking}
              onClick={onSendCode}
              size={ButtonSize.Small}
            >
              {isWaitingToResend ? `Resend code: ${timer}s` : 'Send code'}
            </Button>
          }
        />
        {notice && (
          <Typography
            role="status"
            type={TypographyType.Callout}
            color={TypographyColor.Secondary}
          >
            {notice}
          </Typography>
        )}
        {codeSentTo && (
          <>
            <TextField
              className={{ container: 'w-full', baseField: '!pr-1' }}
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              inputId="code"
              label="Enter 6-digit code"
              placeholder="Enter 6-digit code"
              value={code}
              hint={codeHint}
              valid={!codeHint}
              valueChanged={(value) => {
                setCode(value);
                setCodeHint(undefined);
              }}
            />
            <Button
              className="mt-3 w-full"
              type="submit"
              disabled={!code}
              loading={isVerifying || isLinking}
              variant={ButtonVariant.Primary}
            >
              Verify email
            </Button>
          </>
        )}
      </form>
    );
  };

  return (
    <Modal
      {...props}
      kind={Modal.Kind.FixedCenter}
      size={Modal.Size.Small}
      onRequestClose={onRequestClose}
    >
      <ModalHeader title="Verify your company" />
      <ModalBody>{renderContent()}</ModalBody>
    </Modal>
  );
}

export default VerifyExperienceModal;

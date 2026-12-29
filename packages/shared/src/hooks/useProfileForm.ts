import { useContext, useState } from 'react';
import type { UseMutateFunction } from '@tanstack/react-query';
import { useMutation } from '@tanstack/react-query';
import AuthContext from '../contexts/AuthContext';
import type { ProfileFormHint } from '../graphql/users';
import {
  handleRegex,
  parseProfileFormHint,
  UPDATE_USER_PROFILE_MUTATION,
} from '../graphql/users';
import type { LoggedUser, UserFlagsPublic, UserProfile } from '../lib/user';
import type { ResponseError } from '../graphql/common';
import { errorMessage, gqlClient } from '../graphql/common';
import { getAuthRequestErrorMessage } from '../lib/authErrors';

export interface UpdateProfileParameters extends Partial<UserProfile> {
  upload?: File;
  coverUpload?: File;
  onUpdateSuccess?: () => void;
  flags?: UserFlagsPublic;
}

interface UseProfileForm {
  hint: ProfileFormHint;
  onUpdateHint?: (hint: Partial<ProfileFormHint>) => void;
  isLoading?: boolean;
  updateUserProfile: UseMutateFunction<
    LoggedUser,
    ResponseError,
    UpdateProfileParameters
  >;
}

interface UseProfileFormProps {
  onSuccess?: () => void;
  onError?: (error: ResponseError) => void;
}

const profileFormErrorMessage = "Couldn't save your details. Try again.";

type Handles = Pick<UserProfile, 'username'>;
const minUsernameLength = 3;
const maxUsernameLength = 39;
const normalizeUsername = (username: string): string =>
  username.replace('@', '').trim();

export const onValidateHandles = (
  before: Partial<Handles>,
  after: Partial<Handles>,
): Partial<Record<keyof Handles, string>> => {
  if (after.username && after.username !== before.username) {
    const normalizedUsername = normalizeUsername(after.username);

    if (
      normalizedUsername.length < minUsernameLength ||
      normalizedUsername.length > maxUsernameLength
    ) {
      return { username: errorMessage.profile.usernameLength };
    }
    const isValid = handleRegex.test(normalizedUsername);

    if (!isValid) {
      return { username: errorMessage.profile.invalidUsername };
    }
  } else if ('username' in after && !after.username) {
    return { username: errorMessage.profile.usernameRequired };
  }

  return {};
};

/**
 * @deprecated Use useUserInfoForm instead
 */
const useProfileForm = ({
  onSuccess,
  onError,
}: UseProfileFormProps = {}): UseProfileForm => {
  const { user, updateUser } = useContext(AuthContext);
  const [hint, setHint] = useState<ProfileFormHint>({});
  const { isPending: isLoading, mutate: updateUserProfile } = useMutation<
    LoggedUser,
    ResponseError,
    UpdateProfileParameters
  >({
    mutationFn: async ({ upload, coverUpload, onUpdateSuccess, ...data }) => {
      const res = await gqlClient.request<{ updateUserProfile: LoggedUser }>(
        UPDATE_USER_PROFILE_MUTATION,
        {
          data,
          upload,
          coverUpload,
        },
      );

      return res?.updateUserProfile;
    },

    onSuccess: async (
      updatedUser,
      { onUpdateSuccess, upload, coverUpload, ...userUpdates },
    ) => {
      setHint({});

      if (user) {
        await updateUser({ ...user, ...userUpdates, ...updatedUser });
      }

      onUpdateSuccess?.();
      onSuccess?.();
    },
    onError: (err) => {
      onError?.(err);

      const data = parseProfileFormHint(err?.response?.errors?.[0]?.message);

      // No field to point at (network, server), so the form says it instead
      setHint(
        data ?? {
          form: getAuthRequestErrorMessage(err) ?? profileFormErrorMessage,
        },
      );
    },
  });

  return {
    hint,
    isLoading,
    onUpdateHint: setHint,
    updateUserProfile,
  };
};

export default useProfileForm;

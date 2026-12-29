import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useCallback } from 'react';
import type { ButtonProps } from '../components/buttons/Button';
import type {
  ButtonColorOf,
  ButtonVariant,
} from '../components/buttons/common';
import type { ModalSize } from '../components/modals/common/types';
import { generateQueryKey, RequestKey } from '../lib/query';

export const PROMPT_KEY = generateQueryKey(RequestKey.Prompt, undefined);

// Without a variant the prompt uses its default one, so the color must come in
// that variant.
export type PromptButtonProps<
  DefaultVariant extends ButtonVariant = ButtonVariant,
> = Omit<ButtonProps<'button'>, 'onClick' | 'variant' | 'color'> & {
  title?: string;
} & (
    | { variant?: DefaultVariant; color?: ButtonColorOf<DefaultVariant> }
    | {
        [V in ButtonVariant]: { variant: V; color?: ButtonColorOf<V> };
      }[ButtonVariant]
  );

export type PromptOptions = {
  title: string;
  icon?: ReactNode;
  description?: string | ReactNode;
  onConfirm?: () => Promise<unknown> | unknown;
  okButton?: PromptButtonProps<ButtonVariant.Primary>;
  cancelButton?: PromptButtonProps<ButtonVariant.Secondary> | null;
  content?: ReactNode;
  promptSize?: ModalSize.XSmall | ModalSize.Small;
  className?: {
    modal?: string;
    title?: string;
    description?: string;
    buttons?: string;
  };
  shouldCloseOnOverlayClick?: boolean;
};

type Prompt = {
  options: PromptOptions | null;
  onSuccess: () => void;
  onFail: () => void;
  onError: () => void;
};

type PromptState = Prompt | null;

type UsePromptRet = {
  showPrompt: (options: PromptOptions) => Promise<boolean>;
  prompt: PromptState;
};

export function usePrompt(): UsePromptRet {
  const client = useQueryClient();
  const { data: prompt } = useQuery({
    queryKey: PROMPT_KEY,
    queryFn: () => client.getQueryData<PromptState>(PROMPT_KEY) ?? null,
  });

  const setPrompt = useCallback(
    (data: PromptState) => client.setQueryData(PROMPT_KEY, data),
    [client],
  );

  const showPrompt = useCallback(
    (promptOptions: PromptOptions): Promise<boolean> =>
      new Promise((resolve) => {
        const closeWith = (result: boolean) => {
          resolve(result);
          setPrompt(null);
        };
        const newPrompt: Prompt = {
          options: promptOptions,
          onFail: () => closeWith(false),
          onSuccess: () => closeWith(true),
          onError: () => closeWith(false),
        };
        setPrompt(newPrompt);
      }),
    [setPrompt],
  );

  return { showPrompt, prompt: prompt ?? null };
}

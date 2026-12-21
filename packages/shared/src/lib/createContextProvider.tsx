import type { ReactElement, ReactNode } from 'react';
import React, { createContext, useContext } from 'react';

type ContextProviderProps = {
  children?: ReactNode;
};

type CreateContextProviderOptions = {
  // Sets the context and provider display names and prefixes the error message
  scope?: string;
  // Thrown by the hook when it runs outside the provider
  errorMessage?: string | (() => string);
};

export function createContextProvider<P extends ContextProviderProps, T>(
  useProviderValue: (props: P) => T,
  options?: CreateContextProviderOptions,
): readonly [(props: P) => ReactElement, () => T] {
  const Context = createContext<T | undefined>(undefined);

  const Provider = (props: P): ReactElement => {
    const value = useProviderValue(props);

    return <Context.Provider value={value}>{props.children}</Context.Provider>;
  };

  if (options?.scope) {
    Context.displayName = `${options.scope}Context`;
    Provider.displayName = `${options.scope}Provider`;
  }

  const useProvider = (): T => {
    const value = useContext(Context);

    if (value === undefined) {
      const { scope, errorMessage } = options ?? {};
      const message =
        typeof errorMessage === 'function' ? errorMessage() : errorMessage;

      throw new Error(
        [scope && `[${scope}Provider]:`, message].filter(Boolean).join(' '),
      );
    }

    return value;
  };

  return [Provider, useProvider] as const;
}

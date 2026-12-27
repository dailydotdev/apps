import type { ReactElement } from 'react';
import React from 'react';
import { AgentstoreStage } from './AgentstoreStage';
import { StartButtons } from './StartButtons';

export const AgentstoreHome = (): ReactElement => (
  <AgentstoreStage title="Get the most out of your AI">
    <StartButtons />
  </AgentstoreStage>
);

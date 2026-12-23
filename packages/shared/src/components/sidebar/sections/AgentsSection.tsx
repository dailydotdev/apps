import type { ReactElement } from 'react';
import React from 'react';
import type { SidebarMenuItem } from '../common';
import { createSidebarSeparatorItem, ListIcon } from '../common';
import { Section } from '../Section';
import type { SidebarSectionProps } from './common';
import { AppIcon } from '../../icons/App';
import { BrowserGroupIcon } from '../../icons/Browsers';
import { JoystickIcon } from '../../icons/Joystick';
import { MegaphoneIcon } from '../../icons/Megaphone';
import { PaintRollerIcon } from '../../icons/PaintRoller';
import { PlayIcon } from '../../icons/Play';
import { RoadmapIcon } from '../../icons/Roadmap';
import { SearchIcon } from '../../icons/Search';
import { TerminalIcon } from '../../icons/Terminal';
import { UserIcon } from '../../icons/User';
import type { AgentstoreCategoryId } from '../../../features/agentstore/graphql';
import {
  agentstoreCategories,
  agentstoreUrl,
  getAgentstoreCategoryUrl,
  getAgentstoreSearchUrl,
  myAgentsUrl,
} from '../../../features/agentstore/lib';

const categoryIcons: Record<AgentstoreCategoryId, typeof AppIcon> = {
  games: JoystickIcon,
  marketing: MegaphoneIcon,
  video: PlayIcon,
  apps: BrowserGroupIcon,
  engineering: TerminalIcon,
  design: PaintRollerIcon,
  product: RoadmapIcon,
};

const createItem = (
  title: string,
  path: string,
  Icon: typeof AppIcon,
): SidebarMenuItem => ({
  title,
  path,
  isForcedLink: true,
  icon: (active: boolean) => (
    <ListIcon Icon={() => <Icon secondary={active} />} />
  ),
});

const items: SidebarMenuItem[] = [
  createItem('Discover', agentstoreUrl, AppIcon),
  createItem('Search', getAgentstoreSearchUrl(), SearchIcon),
  createItem('Yours', myAgentsUrl, UserIcon),
  createSidebarSeparatorItem('agents-categories-divider'),
  ...agentstoreCategories.map(({ id, label }) =>
    createItem(label, getAgentstoreCategoryUrl(id), categoryIcons[id]),
  ),
];

export const AgentsSection = (
  props: Omit<SidebarSectionProps, 'isItemsButton'>,
): ReactElement => <Section {...props} items={items} isItemsButton={false} />;

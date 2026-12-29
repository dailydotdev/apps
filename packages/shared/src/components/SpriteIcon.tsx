import type { ReactElement, ReactNode, SVGProps } from 'react';
import React, { createContext, useContext } from 'react';

type SpriteIconProps = SVGProps<SVGSVGElement>;

const spriteUrl = process.env.ICON_SPRITE_URL;

let useInlineSprite = false;

// For documents that can't load the sprite from its URL: the companion's
// shadow root on other sites and the ChatGPT widget, which runs on OpenAI's
// origin. Puts the sprite's symbols in the document and makes icons rendered
// from now on reference them by id.
export const inlineIconSprite = (sprite: string, parent: ParentNode): void => {
  useInlineSprite = true;

  if (parent.querySelector('[data-icon-sprite]')) {
    return;
  }

  const container = document.createElement('div');
  container.hidden = true;
  container.dataset.iconSprite = '';
  container.innerHTML = sprite;
  parent.append(container);
};

// Server rendering collects the icons a page renders so the document can
// inline their symbols: they paint with the HTML instead of waiting for the
// sprite, and the client keeps referencing them by id when it hydrates.
const ServerIconsContext = createContext<Set<string> | null>(null);

export const ServerIconsProvider = ({
  icons,
  children,
}: {
  icons: Set<string>;
  children: ReactNode;
}): ReactElement => (
  <ServerIconsContext.Provider value={icons}>
    {children}
  </ServerIconsContext.Provider>
);

const inlinedIcons = new Map<string, boolean>();

const isIconInlined = (id: string): boolean => {
  if (!inlinedIcons.has(id)) {
    inlinedIcons.set(id, !!document.getElementById(id));
  }

  return !!inlinedIcons.get(id);
};

// Built by iconSpriteLoader.js for each icon `.svg` in the sprite. Renders the
// same root `<svg>` (attributes, `icon` class, 1em size) the svgr component
// did, so sizing, `currentcolor` and every prop work unchanged.
export const createSpriteIcon = (
  id: string,
  svgProps: SpriteIconProps,
): ((props: SpriteIconProps) => ReactElement) => {
  const fragment = `#${id}`;

  return function SpriteIcon(props: SpriteIconProps): ReactElement {
    const serverIcons = useContext(ServerIconsContext);
    serverIcons?.add(id);
    const isInlined =
      useInlineSprite ||
      !!serverIcons ||
      (typeof document !== 'undefined' && isIconInlined(id));

    return (
      <svg {...svgProps} width="1em" height="1em" className="icon" {...props}>
        <use href={isInlined ? fragment : `${spriteUrl}${fragment}`} />
      </svg>
    );
  };
};

import type { ReactElement } from 'react';
import React, { useState } from 'react';
import classNames from 'classnames';
import { agentstoreTile } from '../../../styles/custom';
import type { AgentstoreAgent } from '../graphql';

/** A new Agent has no picture yet, so its first letter stands in. */
export const AgentPicture = ({
  agent: { name, image },
  className,
}: {
  agent: AgentstoreAgent;
  className: string;
}): ReactElement => {
  const [isMissing, setIsMissing] = useState(false);

  return (
    <span
      style={{ background: agentstoreTile }}
      className={classNames(
        'flex items-center justify-center overflow-hidden rounded-full font-bold',
        className,
      )}
    >
      {isMissing ? (
        name.charAt(0)
      ) : (
        <img
          // Before this page's scripts ran, it could already have failed
          ref={(img) => {
            if (img?.complete && !img.naturalWidth) {
              setIsMissing(true);
            }
          }}
          src={image}
          alt=""
          className="size-full object-cover"
          onError={() => setIsMissing(true)}
        />
      )}
    </span>
  );
};

import type { HTMLAttributes, ReactElement } from 'react';
import React from 'react';
import type { DatePattern } from '../../lib/dateFormat';
import { formatDatePattern, isValidDate } from '../../lib/dateFormat';

export interface JoinedDateProps extends HTMLAttributes<HTMLDivElement> {
  date: Date;
  dateFormat?: DatePattern;
}

export default function JoinedDate({
  date,
  dateFormat = 'MMMM y',
  ...props
}: JoinedDateProps): ReactElement | null {
  if (!isValidDate(date)) {
    return null;
  }

  return (
    <div {...props}>
      Joined&nbsp;
      <time dateTime={date.toISOString()}>
        {formatDatePattern(date, dateFormat)}
      </time>
    </div>
  );
}

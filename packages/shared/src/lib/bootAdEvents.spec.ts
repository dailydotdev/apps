import { trackBootAdEvents } from './bootAdEvents';

const nextVisit = {
  name: 'NextVisit',
  eventId: 'core-next-visit-u1',
  params: { content_name: 'core' },
  xEventId: 'tw-o6izs-rlk0i',
  custom: true,
};

beforeEach(() => {
  localStorage.clear();
});

describe('trackBootAdEvents', () => {
  it('sends each boot event once per browser, with its id', () => {
    const trackEvent = jest.fn();

    trackBootAdEvents(trackEvent, [nextVisit], 'dev@daily.dev');
    trackBootAdEvents(trackEvent, [nextVisit], 'dev@daily.dev');

    expect(trackEvent).toHaveBeenCalledTimes(1);
    expect(trackEvent).toHaveBeenCalledWith(
      'NextVisit',
      { content_name: 'core' },
      {
        eventId: 'core-next-visit-u1',
        xEventId: 'tw-o6izs-rlk0i',
        email: 'dev@daily.dev',
        custom: true,
      },
    );
  });
});

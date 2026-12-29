import type { NextRouter } from 'next/router';
import { redirectToApp } from './utils';

const replace = jest.fn();
const router = { replace } as unknown as NextRouter;

const setSearch = (search: string) =>
  window.history.replaceState({}, '', `/onboarding${search}`);

describe('redirectToApp', () => {
  beforeEach(() => {
    replace.mockReset();
  });

  it('should redirect to after_auth and keep the other params', async () => {
    setSearch('?after_auth=%2Fsquads%3Fa%3D1&id=1&b=2');
    await redirectToApp(router);
    expect(replace).toHaveBeenCalledWith('/squads?a=1&b=2');
  });

  it('should not redirect to another origin', async () => {
    setSearch('?after_auth=https%3A%2F%2Fevil.com');
    await redirectToApp(router);
    expect(replace).toHaveBeenCalledWith('/');
  });
});

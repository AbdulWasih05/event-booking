import { withSingleConnection } from '../src/shared/prisma';

describe('withSingleConnection', () => {
  it('adds connection_limit=1 to a plain URL', () => {
    expect(withSingleConnection('file:./dev.db')).toBe('file:./dev.db?connection_limit=1');
  });

  it('appends with & when the URL already has other parameters', () => {
    expect(withSingleConnection('file:./dev.db?socket_timeout=10')).toBe(
      'file:./dev.db?socket_timeout=10&connection_limit=1',
    );
  });

  it('leaves a URL that already sets connection_limit alone', () => {
    expect(withSingleConnection('file:./dev.db?connection_limit=3')).toBe(
      'file:./dev.db?connection_limit=3',
    );
  });
});

/* eslint-disable @typescript-eslint/no-var-requires */
const transform = require('./jest.transform');

module.exports = {
  roots: ['<rootDir>'],
  testRegex: '(/__tests__/.*|(\\.|/)(test|spec))\\.tsx?$',
  testEnvironment: 'jsdom',
  testEnvironmentOptions: {
    customExportConditions: ['node', 'node-addons'],
  },
  setupFilesAfterEnv: ['./__tests__/setup.ts'],
  testPathIgnorePatterns: [
    './node_modules/',
    '<rootDir>/__tests__/setup.ts',
    '<rootDir>/__tests__/helpers/',
    '<rootDir>/__tests__/fixture/',
  ],
  transform,
  transformIgnorePatterns: ['/node_modules/(?!.*(@tiptap|prosemirror-|uuid/))'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
  moduleNameMapper: {
    '^node-emoji$': '<rootDir>/node_modules/node-emoji/lib/index.cjs',
    '\\.svg$': '<rootDir>/__mocks__/svgrMock.ts',
    '\\.css$': 'identity-obj-proxy',
    'border-beam': '<rootDir>/__mocks__/borderBeamMock.tsx',
    'react-markdown': '<rootDir>/__mocks__/reactMarkdownMock.tsx',
    'react-turnstile': 'identity-obj-proxy',
    '^edge-aura/react$': '<rootDir>/__mocks__/edgeAuraMock.tsx',
  },
};

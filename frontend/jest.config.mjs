import nextJest from "next/jest.js";

// next/jest compiles TS/JSX with the Next.js (SWC) compiler, mocks CSS and
// loads next.config + .env files the same way the app does.
const createJestConfig = nextJest({ dir: "./" });

// MSW 3 and some of its dependencies ship ES modules only; compile them for Jest.
// List found by walking msw's dependency tree for packages with "type": "module".
const ESM_PACKAGES = [
  "msw", "@msw", "@mswjs", "@open-draft", "@inquirer", "cookie", "headers-polyfill", "rettime",
  "set-cookie-parser", "until-async", "yargs", "yargs-parser", "cliui", "y18n",
  "fast-string-truncated-width", "fast-string-width", "fast-wrap-ansi",
];

/** @type {import('jest').Config} */
const config = {
  // jsdom with Node fetch/streams for MSW and jsdom FormData for React forms.
  testEnvironment: "<rootDir>/src/test/environment.cjs",
  setupFilesAfterEnv: ["<rootDir>/src/test/setup.ts"],
  moduleNameMapper: { "^@/(.*)$": "<rootDir>/src/$1" },
  testPathIgnorePatterns: ["<rootDir>/node_modules/", "<rootDir>/.next/", "<rootDir>/e2e/"],
  transformIgnorePatterns: [`/node_modules/(?!(${ESM_PACKAGES.join("|")})/)`],
  coverageProvider: "v8",
  collectCoverageFrom: ["src/**/*.{ts,tsx}", "!src/**/*.d.ts", "!src/test/**", "!src/app/**/layout.tsx"],
};

// next/jest prepends its own node_modules ignore pattern; replace it with ours.
const jestConfig = async () => {
  const resolved = await createJestConfig(config)();
  return {
    ...resolved,
    transformIgnorePatterns: [...config.transformIgnorePatterns, "^.+\\.module\\.(css|sass|scss)$"],
  };
};

export default jestConfig;

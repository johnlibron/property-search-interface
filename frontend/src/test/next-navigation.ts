// Shared mock for next/navigation. Tests set the current URL with setSearchParams().
export const router = { push: jest.fn(), replace: jest.fn(), refresh: jest.fn(), back: jest.fn(), prefetch: jest.fn() };
let searchParams = new URLSearchParams();
let pathname = "/";

export function setSearchParams(value: string | Record<string, string>) {
  searchParams = new URLSearchParams(value);
}
export function setPathname(value: string) {
  pathname = value;
}

export const navigationMock = {
  useRouter: () => router,
  useSearchParams: () => searchParams,
  usePathname: () => pathname,
};

beforeEach(() => {
  Object.values(router).forEach((fn) => fn.mockReset());
  searchParams = new URLSearchParams();
  pathname = "/";
});

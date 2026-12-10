import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Activity } from "react";
import { renderWithProviders } from "@/test/render";
import { session } from "@/test/fixtures";
import { navigationMock, router, setSearchParams } from "@/test/next-navigation";
import { API, server } from "@/test/server";
import { rememberSearch } from "@/features/search/last-search";
import { AuthForm } from "../AuthForm";

jest.mock("next/navigation", () => navigationMock);

beforeEach(() => {
  server.use(http.post(`${API}/auth/refresh`, () => HttpResponse.json({ error: { code: "refresh_invalid", message: "x" } }, { status: 401 })));
});

it("signs in and goes back to the page in ?next=", async () => {
  setSearchParams({ next: "/watchlist" });
  server.use(http.post(`${API}/auth/login`, () => HttpResponse.json(session())));
  renderWithProviders(<AuthForm mode="login" />);

  await userEvent.type(screen.getByLabelText("Email"), "demo@example.com");
  await userEvent.type(screen.getByLabelText("Password"), "password123");
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

  await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/watchlist"));
});

it("ignores an off-site ?next=", async () => {
  setSearchParams({ next: "//evil.example.com" });
  server.use(http.post(`${API}/auth/login`, () => HttpResponse.json(session())));
  renderWithProviders(<AuthForm mode="login" />);

  await userEvent.type(screen.getByLabelText("Email"), "demo@example.com");
  await userEvent.type(screen.getByLabelText("Password"), "password123");
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

  await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/"));
});

it("without a ?next=, goes back to the last search rather than an empty one", async () => {
  rememberSearch("?min_bedrooms=3");
  server.use(http.post(`${API}/auth/login`, () => HttpResponse.json(session())));
  renderWithProviders(<AuthForm mode="login" />);

  await userEvent.type(screen.getByLabelText("Email"), "demo@example.com");
  await userEvent.type(screen.getByLabelText("Password"), "password123");
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

  await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/?min_bedrooms=3"));
  rememberSearch("");
});

it("shows the API's message on bad credentials and keeps the email", async () => {
  server.use(
    http.post(`${API}/auth/login`, () =>
      HttpResponse.json({ error: { code: "invalid_credentials", message: "Email or password is incorrect" } }, { status: 401 }),
    ),
  );
  renderWithProviders(<AuthForm mode="login" />);

  await userEvent.type(screen.getByLabelText("Email"), "demo@example.com");
  await userEvent.type(screen.getByLabelText("Password"), "wrong-password");
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Email or password is incorrect");
  expect(screen.getByLabelText("Email")).toHaveValue("demo@example.com");
  expect(router.replace).not.toHaveBeenCalled();
});

it("says how long to wait when sign-in is rate limited", async () => {
  server.use(
    http.post(`${API}/auth/login`, () =>
      HttpResponse.json(
        { error: { code: "rate_limited", message: "Too many requests.", details: { retry_after: 30 } } },
        { status: 429, headers: { "Retry-After": "30" } },
      ),
    ),
  );
  renderWithProviders(<AuthForm mode="login" />);
  await userEvent.type(screen.getByLabelText("Email"), "demo@example.com");
  await userEvent.type(screen.getByLabelText("Password"), "password123");
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Too many attempts. Please wait 30 seconds and try again.");
});

it("clears the error after you leave the page and come back", async () => {
  server.use(
    http.post(`${API}/auth/login`, () =>
      HttpResponse.json({ error: { code: "invalid_credentials", message: "Email or password is incorrect" } }, { status: 401 }),
    ),
  );
  // Next.js keeps a page you leave mounted inside a hidden <Activity>.
  const { rerender } = renderWithProviders(
    <Activity mode="visible">
      <AuthForm mode="login" />
    </Activity>,
  );
  await userEvent.type(screen.getByLabelText("Email"), "demo@example.com");
  await userEvent.type(screen.getByLabelText("Password"), "wrong-password");
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByRole("alert")).toBeInTheDocument();

  rerender(
    <Activity mode="hidden">
      <AuthForm mode="login" />
    </Activity>,
  );
  rerender(
    <Activity mode="visible">
      <AuthForm mode="login" />
    </Activity>,
  );

  await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  expect(screen.getByLabelText("Email")).toHaveValue("");
});

it("shows field errors from registration", async () => {
  server.use(
    http.post(`${API}/auth/register`, () =>
      HttpResponse.json(
        {
          error: {
            code: "validation_failed",
            message: "Email has already been taken",
            details: { email: ["Email has already been taken"], password: ["Password is too short (minimum is 8 characters)"] },
          },
        },
        { status: 422 },
      ),
    ),
  );
  renderWithProviders(<AuthForm mode="register" />);

  await userEvent.type(screen.getByLabelText("Name"), "New Buyer");
  await userEvent.type(screen.getByLabelText("Email"), "demo@example.com");
  await userEvent.type(screen.getByLabelText("Password"), "short");
  await userEvent.click(screen.getByRole("button", { name: "Create account" }));

  expect(await screen.findByText("Email has already been taken")).toBeInTheDocument();
  expect(screen.getByLabelText("Password")).toHaveAccessibleDescription("Password is too short (minimum is 8 characters)");
  expect(screen.getByLabelText("Name")).toHaveValue("New Buyer");
});

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ApiError } from "@/lib/api/client";
import { ErrorState } from "../ErrorState";

it("shows the error and retries on click", async () => {
  const onRetry = jest.fn();
  render(<ErrorState error={new ApiError(500, "http_error", "Server exploded")} onRetry={onRetry} />);

  expect(screen.getByRole("alert")).toHaveTextContent("Server exploded");
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(onRetry).toHaveBeenCalled();
});

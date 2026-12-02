import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Select, type SelectGroup, type SelectOption } from "../Select";

const OPTIONS: (SelectOption | SelectGroup)[] = [
  { value: "", label: "Anywhere" },
  { label: "Victoria", options: [{ value: "1", label: "Box Hill" }, { value: "2", label: "Bendigo", disabled: true }, { value: "3", label: "Richmond" }] },
];

function Harness({ onChange = jest.fn() }: { onChange?: (value: string) => void }) {
  const [value, setValue] = useState("");
  return (
    <>
      <label htmlFor="near">Near suburb</label>
      <Select
        id="near"
        label="Near suburb"
        value={value}
        options={OPTIONS}
        onChange={(next) => {
          setValue(next);
          onChange(next);
        }}
      />
      <button type="button">Elsewhere</button>
    </>
  );
}

const field = () => screen.getByRole("combobox", { name: "Near suburb" });

it("shows the chosen option and opens a list below the field on click", async () => {
  const onChange = jest.fn();
  render(<Harness onChange={onChange} />);
  expect(field()).toHaveTextContent("Anywhere");
  expect(field()).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

  await userEvent.click(field());
  expect(field()).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByRole("listbox", { name: "Near suburb" })).toBeInTheDocument();
  expect(screen.getByRole("option", { name: "Anywhere" })).toHaveAttribute("aria-selected", "true");

  await userEvent.click(screen.getByRole("option", { name: "Richmond" }));
  expect(onChange).toHaveBeenCalledWith("3");
  expect(field()).toHaveTextContent("Richmond");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  expect(field()).toHaveFocus();
});

it("works from the keyboard, skipping disabled options", async () => {
  const onChange = jest.fn();
  render(<Harness onChange={onChange} />);
  field().focus();

  await userEvent.keyboard("{ArrowDown}");
  expect(screen.getByRole("listbox")).toBeInTheDocument();
  expect(field()).toHaveAttribute("aria-activedescendant", screen.getByRole("option", { name: "Anywhere" }).id);

  await userEvent.keyboard("{ArrowDown}{ArrowDown}"); // Box Hill, then past Bendigo (disabled) to Richmond
  expect(field()).toHaveAttribute("aria-activedescendant", screen.getByRole("option", { name: "Richmond" }).id);

  await userEvent.keyboard("{Enter}");
  expect(onChange).toHaveBeenLastCalledWith("3");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

  await userEvent.keyboard(" ");
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  expect(onChange).toHaveBeenCalledTimes(1);
});

it("jumps to an option by typing its name", async () => {
  const onChange = jest.fn();
  render(<Harness onChange={onChange} />);
  field().focus();
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("bo");
  expect(field()).toHaveAttribute("aria-activedescendant", screen.getByRole("option", { name: "Box Hill" }).id);
  await userEvent.keyboard("{Enter}");
  expect(onChange).toHaveBeenLastCalledWith("1");
});

it("labels groups and ignores clicks on disabled options", async () => {
  const onChange = jest.fn();
  render(<Harness onChange={onChange} />);
  await userEvent.click(field());
  expect(screen.getByRole("group", { name: "Victoria" })).toBeInTheDocument();

  await userEvent.click(screen.getByRole("option", { name: "Bendigo" }));
  expect(onChange).not.toHaveBeenCalled();
  expect(screen.getByRole("listbox")).toBeInTheDocument();
});

it("closes when focus leaves", async () => {
  render(<Harness />);
  await userEvent.click(field());
  await userEvent.click(screen.getByRole("button", { name: "Elsewhere" }));
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
});

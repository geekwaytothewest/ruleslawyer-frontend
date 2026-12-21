import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SimpleCheckbox } from "@/components/ui/simple-checkbox";

function renderCheckbox(onChange = jest.fn()) {
  const { container } = render(
    <SimpleCheckbox
      id="want-to-win"
      label="Enter to win"
      isSelected={false}
      onChange={onChange}
    />
  );
  return {
    onChange,
    control: container.querySelector(".checkbox__control") as HTMLElement,
    content: container.querySelector(".checkbox__content") as HTMLElement,
  };
}

describe("SimpleCheckbox", () => {
  it("is a checkbox named by its label", () => {
    renderCheckbox();
    expect(
      screen.getByRole("checkbox", { name: "Enter to win" })
    ).not.toBeChecked();
  });

  // HeroUI v3 lays the checkbox out as a column; its clickable content row
  // holds the box and the label side by side. A box outside the content
  // stacks above the label and isn't clickable.
  it("puts the box and its label together in the clickable content", () => {
    const { control, content } = renderCheckbox();
    expect(content).toContainElement(control);
    expect(content).toContainElement(screen.getByText("Enter to win"));
  });

  it("toggles when the box itself is clicked", async () => {
    const { control, onChange } = renderCheckbox();
    await userEvent.click(control);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("toggles when the label is clicked", async () => {
    const { onChange } = renderCheckbox();
    await userEvent.click(screen.getByText("Enter to win"));
    expect(onChange).toHaveBeenCalledWith(true);
  });
});

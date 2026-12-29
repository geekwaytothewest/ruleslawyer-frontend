import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FloatingActions } from "@/components/ui/floating-actions";

// jsdom applies no CSS, so both the mouse and touch layouts are present here.
describe("FloatingActions", () => {
  it("shows a single action's label without a menu", async () => {
    const onPress = jest.fn();
    render(<FloatingActions actions={[{ label: "Add User", icon: null, onPress }]} />);

    expect(screen.queryByRole("button", { name: "Actions" })).not.toBeInTheDocument();
    expect(screen.getByText("Add User")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add User" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("offers several actions as a labelled menu", async () => {
    const onImport = jest.fn();
    const onCreate = jest.fn();
    render(
      <FloatingActions
        actions={[
          { label: "Import", icon: null, onPress: onImport },
          { label: "Create", icon: null, onPress: onCreate },
        ]}
      />
    );

    await userEvent.click(screen.getByRole("button", { name: "Actions" }));
    const menu = await screen.findByRole("menu");
    expect(within(menu).getAllByRole("menuitem")).toHaveLength(2);
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Import" }));
    expect(onImport).toHaveBeenCalledTimes(1);
    expect(onCreate).not.toHaveBeenCalled();
  });

  it("renders nothing without actions", () => {
    const { container } = render(<FloatingActions actions={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

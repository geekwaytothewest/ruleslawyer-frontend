import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AttendeeMissingBadgeModal from "@/components/attendee/atttendee-missing-badge-modal";
import { useDisclosure } from "@/utilities/useDisclosure";

function setup(isOpen: boolean) {
  const onClose = jest.fn();
  const disclosure = { isOpen, onOpen: jest.fn(), onClose } as unknown as ReturnType<
    typeof useDisclosure
  >;
  const { container } = render(<AttendeeMissingBadgeModal disclosure={disclosure} />);
  return { onClose, container };
}

describe("AttendeeMissingBadgeModal", () => {
  it("renders nothing while closed", () => {
    expect(setup(false).container).toBeEmptyDOMElement();
  });

  it("shows the steps for finding a badge", () => {
    setup(true);
    expect(
      screen.getByRole("dialog", { name: "Unable to find an attendee badge?" })
    ).toBeInTheDocument();
    expect(screen.getAllByText(/^Step \d:/)).toHaveLength(4);
  });

  it("closes when Close is pressed", async () => {
    const { onClose } = setup(true);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

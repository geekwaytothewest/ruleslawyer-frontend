import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ExportPlaysModal from "@/components/collection/export-plays-modal";
import frontendFetch from "@/utilities/frontendFetch";
import { toastNetworkError, toastSaveError } from "@/utilities/toastFetchError";
import { useDisclosure } from "@/utilities/useDisclosure";

jest.mock("@/utilities/swr/useAuth", () => ({
  useAuth: () => ({ data: { token: "tok" } }),
}));
jest.mock("@/utilities/frontendFetch", () => jest.fn());
jest.mock("@/utilities/toastFetchError", () => ({
  toastNetworkError: jest.fn(),
  toastSaveError: jest.fn(),
}));

const fetchMock = frontendFetch as jest.Mock;

describe("ExportPlaysModal", () => {
  const { createObjectURL, revokeObjectURL } = URL;
  let saved: { name: string; blob: Blob }[];

  // Catch the download, which jsdom can't perform.
  beforeEach(() => {
    jest.clearAllMocks();
    saved = [];
    let blob: Blob;
    URL.createObjectURL = jest.fn((source: Blob) => {
      blob = source;
      return "blob:export";
    }) as typeof URL.createObjectURL;
    URL.revokeObjectURL = jest.fn();
    jest
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function (this: HTMLAnchorElement) {
        saved.push({ name: this.download, blob });
      });
  });
  afterEach(() => {
    jest.restoreAllMocks();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
  });

  function setup(
    conventionIds: number[],
    respond: () => Promise<unknown> = async () => ({
      ok: true,
      json: async () => ({ csvText: "game,plays", collectionName: "Main" }),
    })
  ) {
    fetchMock.mockImplementation((_method: string, url: string) =>
      url.startsWith("/con/")
        ? Promise.resolve({
            ok: true,
            json: async () => ({ name: `Geekway ${url.split("/")[2]}` }),
          })
        : respond()
    );
    const onClose = jest.fn();
    const disclosure = { isOpen: true, onOpen: jest.fn(), onClose } as unknown as ReturnType<
      typeof useDisclosure
    >;
    render(
      <ExportPlaysModal collectionId={3} conventionIds={conventionIds} disclosure={disclosure} />
    );
    return onClose;
  }

  const picker = (name: RegExp) => screen.findByRole("button", { name });
  const exportPlays = () =>
    userEvent.click(screen.getByRole("button", { name: "Export" }));
  const exported = () =>
    fetchMock.mock.calls.map(([, url]) => url).filter((url) => url.includes("/exportPlays"));

  it("starts on the collection's only convention", async () => {
    const onClose = setup([5]);
    await picker(/Geekway 5/);
    await exportPlays();

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(exported()).toEqual(["/collection/3/exportPlays?conventionId=5"]);
    expect(saved[0].name).toBe("Main-Geekway 5-plays.csv");
    expect(saved[0].blob.type).toBe("text/csv");
    expect(saved[0].blob.size).toBe("game,plays".length);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:export");
  });

  it("exports the convention chosen from several", async () => {
    const onClose = setup([5, 6]);
    await userEvent.click(await picker(/All conventions/));
    await userEvent.click(await screen.findByRole("option", { name: "Geekway 6" }));
    await exportPlays();

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(exported()).toEqual(["/collection/3/exportPlays?conventionId=6"]);
  });

  it.each([[[]], [[5, 6]]])("exports every convention by default for %j", async (ids) => {
    const onClose = setup(ids);
    await exportPlays();

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(exported()).toEqual(["/collection/3/exportPlays"]);
    expect(saved[0].name).toBe("Main-plays.csv");
  });

  it("reports a refused export and stays open", async () => {
    const response = { ok: false, status: 403 };
    const onClose = setup([], async () => response);
    await exportPlays();

    await waitFor(() => expect(toastSaveError).toHaveBeenCalledWith(response));
    expect(toastNetworkError).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(saved).toEqual([]);
  });

  it("reports a network failure and stays open", async () => {
    const onClose = setup([], () => Promise.reject(new Error("offline")));
    await exportPlays();

    await waitFor(() => expect(toastNetworkError).toHaveBeenCalledTimes(1));
    expect(onClose).not.toHaveBeenCalled();
    expect(saved).toEqual([]);
  });
});

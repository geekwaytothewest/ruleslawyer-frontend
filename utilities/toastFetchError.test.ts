import { toast } from "@heroui/react";
import {
  toastSaveError,
  toastNetworkError,
  toastDeleteError,
  toastDeleteNetworkError,
  toastDetachError,
  toastDetachNetworkError,
  toastSyncError,
  toastSyncAttendeeError,
  toastRegistrationError,
  toastReplaceBadgeError,
  toastCheckinError,
  toastCheckinNetworkError,
  toastBadgeLookupError,
  toastBadgeLookupNetworkError,
  toastPlaySubmitError,
  toastLinkUserError,
  toastDrawError,
  toastNothingSynced,
  toastCreateOrganizationError,
  toastLibrarianError,
} from "@/utilities/toastFetchError";

jest.mock("@heroui/react", () => ({ toast: jest.fn() }));

const toastMock = toast as unknown as jest.Mock;

// HeroUI v3's toast(title, { description, variant }) replaced v2's
// addToast({ title, description, color }). Reshape the recorded call back into a
// single object so the existing copy/branch assertions read naturally.
const lastToast = () => {
  const [title, options] = toastMock.mock.calls.at(-1) as [
    string,
    { description?: string; variant?: string },
  ];
  return { title, description: options?.description, variant: options?.variant };
};

function res(status: number, body?: string): Response {
  return {
    status,
    text: async () => body ?? "",
  } as unknown as Response;
}

beforeEach(() => toastMock.mockReset());

const NOT_AUTHENTICATED =
  "You're not signed in, or your session is no longer valid. Please sign in again.";

describe("toastSaveError", () => {
  it("uses a not-authenticated message for 401", () => {
    toastSaveError(res(401));
    expect(lastToast()).toEqual({
      title: "Unable to save",
      description: NOT_AUTHENTICATED,
      variant: "danger",
    });
  });

  it("uses a permission message for 403", () => {
    toastSaveError(res(403));
    expect(lastToast()).toEqual({
      title: "Unable to save",
      description: "You don't have permission to make this change.",
      variant: "danger",
    });
  });

  it("uses a generic message for other statuses", () => {
    toastSaveError(res(500));
    expect(lastToast().description).toBe("Something went wrong saving your changes.");
  });
});

describe("toastDeleteError", () => {
  it("uses a not-authenticated message for 401", () => {
    toastDeleteError(res(401));
    expect(lastToast()).toMatchObject({ title: "Unable to delete", description: NOT_AUTHENTICATED });
  });

  it("uses a permission message for 403", () => {
    toastDeleteError(res(403));
    expect(lastToast()).toMatchObject({
      title: "Unable to delete",
      description: "You don't have permission to delete this.",
    });
  });

  it("uses a generic message for other statuses", () => {
    toastDeleteError(res(404));
    expect(lastToast().description).toBe("Something went wrong deleting this item.");
  });
});

describe("toastDetachError", () => {
  it("uses a not-authenticated message for 401", () => {
    toastDetachError(res(401));
    expect(lastToast()).toMatchObject({ title: "Unable to detach", description: NOT_AUTHENTICATED });
  });

  it("uses a permission message for 403", () => {
    toastDetachError(res(403));
    expect(lastToast().description).toBe("You don't have permission to detach this collection.");
  });

  it("uses a generic message for other statuses", () => {
    toastDetachError(res(500));
    expect(lastToast().description).toBe("Something went wrong detaching this collection.");
  });
});

describe("network-error helpers", () => {
  it("toastNetworkError surfaces a save retry message", () => {
    toastNetworkError();
    expect(lastToast()).toMatchObject({
      title: "Unable to save",
      description: "Could not reach the server. Please try again.",
    });
  });

  it("toastDeleteNetworkError surfaces a delete retry message", () => {
    toastDeleteNetworkError();
    expect(lastToast()).toMatchObject({ title: "Unable to delete" });
  });

  it("toastDetachNetworkError surfaces a detach retry message", () => {
    toastDetachNetworkError();
    expect(lastToast()).toMatchObject({ title: "Unable to detach" });
  });
});

describe("toastSyncError", () => {
  it("uses a not-authenticated message for 401 without reading the body", async () => {
    await toastSyncError(res(401));
    expect(lastToast()).toMatchObject({ title: "Unable to sync", description: NOT_AUTHENTICATED });
  });

  it("uses the permission message for a 403 with an empty body", async () => {
    await toastSyncError(res(403));
    expect(lastToast().description).toBe("You don't have permission to sync this game.");
  });

  it("uses the permission message for a 403 with Nest's generic message", async () => {
    await toastSyncError(res(403, JSON.stringify({ message: "Forbidden resource" })));
    expect(lastToast().description).toBe("You don't have permission to sync this game.");
  });

  it("prefers an explicit ForbiddenException message on a 403", async () => {
    await toastSyncError(
      res(403, JSON.stringify({ message: "BGG support is not enabled for this organization." }))
    );
    expect(lastToast().description).toBe("BGG support is not enabled for this organization.");
  });

  it("prefers a string message from the response body", async () => {
    await toastSyncError(res(400, JSON.stringify({ message: "Game has no BoardGameGeek ID." })));
    expect(lastToast().description).toBe("Game has no BoardGameGeek ID.");
  });

  it("joins an array message from the response body", async () => {
    await toastSyncError(res(400, JSON.stringify({ message: ["bad", "input"] })));
    expect(lastToast().description).toBe("bad input");
  });

  it("falls back to generic copy when the body is empty", async () => {
    await toastSyncError(res(500, ""));
    expect(lastToast().description).toBe("Something went wrong syncing with BoardGameGeek.");
  });

  it("falls back to generic copy when the body is not valid JSON", async () => {
    await toastSyncError(res(500, "<html>nope</html>"));
    expect(lastToast().description).toBe("Something went wrong syncing with BoardGameGeek.");
  });

  it("falls back to generic copy when the body has no message field", async () => {
    await toastSyncError(res(500, JSON.stringify({ error: "x" })));
    expect(lastToast().description).toBe("Something went wrong syncing with BoardGameGeek.");
  });
});

describe("toastReplaceBadgeError", () => {
  const GENERIC = "Something went wrong replacing the badge.";

  it.each([
    [400, "toBadgeNumber must be a string", GENERIC],
    [401, "Unauthorized", NOT_AUTHENTICATED],
    [403, "Forbidden resource", "You don't have permission to replace badges."],
    [404, "No badge 202 here.", "No badge 202 here."],
    [409, "The replacement badge is already checked in.", "The replacement badge is already checked in."],
    [500, "Internal server error", GENERIC],
  ])("describes a %s", async (status, message, description) => {
    await toastReplaceBadgeError(res(status, JSON.stringify({ message })));
    expect(lastToast()).toEqual({
      title: "Unable to replace badge",
      description,
      variant: "danger",
    });
  });
});

describe("toastCheckinError", () => {
  it.each([
    [401, "Unauthorized", NOT_AUTHENTICATED],
    [403, "Forbidden resource", "This account isn't a kiosk for this convention."],
    [404, "No attendee matches that badge number.", "No attendee matches that badge number."],
    [500, "Internal server error", "Something went wrong checking you in."],
  ])("describes a %s", async (status, message, description) => {
    await toastCheckinError(res(status, JSON.stringify({ message })));
    expect(lastToast()).toEqual({
      title: "Unable to check in",
      description,
      variant: "danger",
    });
  });

  it("describes a network failure", () => {
    toastCheckinNetworkError();
    expect(lastToast()).toEqual({
      title: "Unable to check in",
      description: "Could not reach the server. Please try again.",
      variant: "danger",
    });
  });
});

describe("toastBadgeLookupError", () => {
  it.each([
    [401, "Unauthorized", NOT_AUTHENTICATED],
    [403, "Forbidden resource", "This account isn't a kiosk for this convention."],
    [404, "attendee not found", "No attendee has that badge number."],
    [
      409,
      "play and win closed",
      "Play and Win is closed for this convention, so plays can no longer be entered or changed.",
    ],
    [500, "Internal server error", "Something went wrong. Please try again."],
  ])("describes a %s", async (status, message, description) => {
    await toastBadgeLookupError(res(status, JSON.stringify({ message })));
    expect(lastToast()).toEqual({
      title: "Unable to find your games",
      description,
      variant: "danger",
    });
  });

  it("describes a network failure", () => {
    toastBadgeLookupNetworkError();
    expect(lastToast()).toEqual({
      title: "Unable to find your games",
      description: "Could not reach the server. Please try again.",
      variant: "danger",
    });
  });
});

describe("toastRegistrationError", () => {
  const GENERIC = "Something went wrong registering your badge.";

  it("uses a not-authenticated message for 401", async () => {
    await toastRegistrationError(res(401, JSON.stringify({ message: "Unauthorized" })));
    expect(lastToast()).toEqual({
      title: "Unable to register",
      description: NOT_AUTHENTICATED,
      variant: "danger",
    });
  });

  it("shows the server message for a 404", async () => {
    const message = "No attendee matches that QR Code, name, and badge combination";
    await toastRegistrationError(res(404, JSON.stringify({ message })));
    expect(lastToast().description).toBe(message);
  });

  it("joins validation messages for a 400", async () => {
    await toastRegistrationError(
      res(400, JSON.stringify({ message: ["name should not be empty", "badgeNumber should not be empty"] }))
    );
    expect(lastToast().description).toBe("name should not be empty badgeNumber should not be empty");
  });

  it("uses generic copy for a 5xx even when the body has a message", async () => {
    await toastRegistrationError(res(500, JSON.stringify({ message: "Internal server error" })));
    expect(lastToast().description).toBe(GENERIC);
  });

  it("falls back to generic copy when a 4xx body has no message", async () => {
    await toastRegistrationError(res(404, ""));
    expect(lastToast().description).toBe(GENERIC);
  });
});

describe("toastPlaySubmitError", () => {
  const GENERIC = "Something went wrong submitting your play.";

  it("uses a not-authenticated message for 401", async () => {
    await toastPlaySubmitError(res(401, JSON.stringify({ message: "Unauthorized" })));
    expect(lastToast()).toEqual({
      title: "Unable to submit play",
      description: NOT_AUTHENTICATED,
      variant: "danger",
    });
  });

  it.each([
    ["already submitted", "A play has already been entered for this game."],
    ["too many players", "There are more players than this game allows."],
    ["player not in convention", "Every player must have a badge for this convention."],
    [
      "play and win closed",
      "Play and Win is closed for this convention, so plays can no longer be entered or changed.",
    ],
  ])("translates the server's reason %p", async (message, description) => {
    await toastPlaySubmitError(res(409, JSON.stringify({ message })));
    expect(lastToast().description).toBe(description);
  });

  it("uses generic copy for an unrecognized reason", async () => {
    await toastPlaySubmitError(res(400, JSON.stringify({ message: ["players must be an array"] })));
    expect(lastToast().description).toBe(GENERIC);
  });

  it("uses generic copy for a 5xx", async () => {
    await toastPlaySubmitError(res(500, JSON.stringify({ message: "already submitted" })));
    expect(lastToast().description).toBe(GENERIC);
  });

  describe("when editing", () => {
    it("titles the toast for saving, with the same reasons", async () => {
      await toastPlaySubmitError(
        res(409, JSON.stringify({ message: "no play to edit" })),
        { editing: true }
      );
      expect(lastToast()).toEqual({
        title: "Unable to save play",
        description: "No play has been entered for this game yet.",
        variant: "danger",
      });
    });

    it("uses generic saving copy for a 5xx", async () => {
      await toastPlaySubmitError(res(500), { editing: true });
      expect(lastToast().description).toBe(
        "Something went wrong saving your play."
      );
    });
  });
});

describe("toastSyncAttendeeError", () => {
  it.each([
    [401, undefined, NOT_AUTHENTICATED],
    [403, "Forbidden resource", "You don't have permission to sync attendees."],
    [400, "Check the password.", "Check the password."],
    [502, "Tabletop.Events is not responding.", "Tabletop.Events is not responding."],
    [500, "Internal server error", "Something went wrong syncing this attendee."],
  ])("explains a %s", async (status, message, description) => {
    await toastSyncAttendeeError(res(status, message && JSON.stringify({ message })));
    expect(lastToast()).toEqual({
      title: "Unable to sync",
      description,
      variant: "danger",
    });
  });
});

describe("toastLinkUserError", () => {
  it.each([
    [401, undefined, NOT_AUTHENTICATED],
    [403, undefined, "You don't have permission to change who this badge belongs to."],
    [409, "Ada is already linked to badge #101.", "Ada is already linked to badge #101."],
    [400, undefined, "Something went wrong linking the user."],
    [500, "column \"x\" does not exist", "Something went wrong linking the user."],
  ])("explains a %s", async (status, message, description) => {
    await toastLinkUserError(res(status, message && JSON.stringify({ message })));
    expect(lastToast()).toEqual({
      title: "Unable to link user",
      description,
      variant: "danger",
    });
  });
});

describe("toastDrawError", () => {
  it.each([
    [401, undefined, NOT_AUTHENTICATED],
    [403, undefined, "You don't have permission to do this."],
    [409, "The draw is already certified.", "The draw is already certified."],
    [400, undefined, "Something went wrong with the draw."],
    [500, "column \"x\" does not exist", "Something went wrong with the draw."],
  ])("explains a %s under the given title", async (status, message, description) => {
    await toastDrawError("Unable to draw", res(status, message && JSON.stringify({ message })));
    expect(lastToast()).toEqual({ title: "Unable to draw", description, variant: "danger" });
  });
});

describe("toastNothingSynced", () => {
  it("says the game wasn't updated", () => {
    toastNothingSynced();
    expect(lastToast()).toEqual({
      title: "Nothing synced",
      description:
        "The game wasn't updated. Check that it still exists and has a BoardGameGeek ID saved.",
      variant: "danger",
    });
  });
});

describe("toastCreateOrganizationError", () => {
  const taken = 'An organization named "Geekway" already exists.';
  it.each([
    [401, undefined, NOT_AUTHENTICATED],
    [403, "Forbidden resource", "You don't have permission to create organizations."],
    [409, taken, taken],
    [400, undefined, "Something went wrong creating the organization."],
    [500, "Internal server error", "Something went wrong creating the organization."],
  ])("explains a %s", async (status, message, description) => {
    await toastCreateOrganizationError(res(status, message && JSON.stringify({ message })));
    expect(lastToast()).toEqual({
      title: "Unable to create organization",
      description,
      variant: "danger",
    });
  });
});

describe("toastLibrarianError", () => {
  it.each([
    [404, "copy not found", "No copy at this convention has that ID."],
    [
      409,
      "attendee already has a game checked out. Game: Azul, Barcode: 5",
      "Attendee already has a game checked out. Game: Azul, Barcode: 5",
    ],
    [500, "Internal server error", "Something went wrong. Please try again."],
    [403, "Forbidden resource", "You need to be a librarian for this convention."],
    [401, "Unauthorized", NOT_AUTHENTICATED],
  ])("explains a %s (%s)", async (status, message, description) => {
    await toastLibrarianError("Unable to check out", res(status, JSON.stringify({ message })));
    expect(lastToast()).toEqual({ title: "Unable to check out", description, variant: "danger" });
  });
});

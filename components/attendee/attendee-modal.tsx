"use client";
import frontendFetch from "@/utilities/frontendFetch";
import {
  toastLinkUserError,
  toastNetworkError,
  toastSaveError,
} from "@/utilities/toastFetchError";
import { Button, Modal } from "@heroui/react";
import { SimpleCheckbox } from "@/components/ui/simple-checkbox";
import { SimpleTextField } from "@/components/ui/simple-field";
import {
  SimpleAutocomplete,
  SimpleSelect,
  SimpleSelectItem,
} from "@/components/ui/simple-select";
import { useAuth } from "@/utilities/swr/useAuth";
import React, { useEffect, useRef, useState } from "react";
import usePermissions from "@/utilities/swr/usePermissions";
import { useDisclosure } from "@/utilities/useDisclosure";
import { badgeBarcode, followBarcode } from "@/utilities/barcodes";
import { Attendee, UserSummary } from "@/types/models";

// The user search needs this many characters (GET /con/:id/userSearch).
const USER_SEARCH_MIN_LENGTH = 3;
// Wait for a pause in typing before searching.
const USER_SEARCH_DEBOUNCE_MS = 250;

// How an account appears in the linked-user dropdown: name and email, or the
// email alone when the account has no name.
export function userLabel(user: UserSummary) {
  if (!user.email) return `User #${user.id}`;
  return user.name ? `${user.name} (${user.email})` : user.email;
}

// The attendee's linked account as the dropdown starts. The admin listing
// includes `user`; should it be missing while userId is set, keep the id so
// saving untouched doesn't unlink anyone.
function initialLinkedUser(attendee: Attendee): UserSummary | null {
  if (attendee.user) return attendee.user;
  if (attendee.userId != null) {
    return { id: attendee.userId, email: "", name: null };
  }
  return null;
}

interface AttendeeUpdate {
  badgeName?: string;
  badgeFirstName?: string;
  badgeLastName?: string;
  legalName?: string;
  badgeNumber?: string;
  barcode?: string;
  pronounsId?: number | null;
  email?: string | null;
  userId?: number | null;
  user?: UserSummary | null;
  eligibleForPrizes?: boolean;
  checkedIn?: boolean;
  tteBadgeNumber?: null;
}

interface AttendeeModalProps {
  attendeeIn?: Attendee;
  disclosure: ReturnType<typeof useDisclosure>;
  onSaved?: (updated: AttendeeUpdate) => void;
  /** Called to sync this attendee from Tabletop.Events instead of editing. */
  onSync?: () => void;
  conventionId?: number;
  pronounsIn?: { id: number; pronouns: string }[];
  organizationId?: number;
}

export default function AttendeeModal(props: AttendeeModalProps) {
  const {
    attendeeIn,
    disclosure,
    onSaved,
    onSync,
    conventionId,
    pronounsIn,
    organizationId,
  } = props;

  const [attendee, setData] = useState<Attendee | null>(null);
  const [attendeeBadgeName, setAttendeeBadgeName] = useState("");
  const [attendeeBadgeFirstName, setAttendeeBadgeFirstName] = useState("");
  const [attendeeBadgeLastName, setAttendeeBadgeLastName] = useState("");
  const [attendeeLegalName, setAttendeeLegalName] = useState("");
  const [attendeePronounsId, setAttendeePronounsId] = useState<number | null>(null);
  const [attendeeEmail, setAttendeeEmail] = useState<string | null>(null);
  const [attendeeBadgeNumber, setAttendeeBadgeNumber] = useState("");
  const [attendeeBarcode, setAttendeeBarcode] = useState("");
  const [eligibleForPrizes, setEligibleForPrizes] = useState(true);
  // The eligibility on the server. It can move ahead of attendeeIn: when a save
  // sets it but then fails to link the user, the form stays open for a retry.
  const savedEligibleForPrizes = useRef(true);
  const [checkedIn, setCheckedIn] = useState(false);
  // As last known on the server, for the same reason.
  const savedCheckedIn = useRef(false);
  const [disconnectTte, setDisconnectTte] = useState(false);
  // Linked user: the chosen account, the dropdown's text, what the admin last
  // typed (only typing searches, not showing a chosen account's label), and
  // the search results.
  const [linkedUser, setLinkedUser] = useState<UserSummary | null>(null);
  const [linkedUserInput, setLinkedUserInput] = useState("");
  const [userQuery, setUserQuery] = useState("");
  const [userResults, setUserResults] = useState<UserSummary[]>([]);
  const [isSearchingUsers, setSearchingUsers] = useState(false);
  // Derive from the prop rather than seeding state once: the parent fetches
  // pronouns asynchronously, so a value captured at first mount would freeze to
  // the empty initial list and never pick up the fetched options.
  const pronouns = pronounsIn ?? [];
  const [isLoading, setLoading] = useState(true);
  const [readOnly, setReadOnly] = useState(true);

  const { permissions, isLoading: isLoadingPermissions } = usePermissions();

  const session = useAuth();

  const { isOpen, onClose } = disclosure;

  // Eligibility has its own admin-only route; the attendee PUT rejects it.
  // Resolves true when there was nothing to change or the change was saved.
  const savePrizeEligibility = async (saving: Attendee): Promise<boolean> => {
    if (eligibleForPrizes === savedEligibleForPrizes.current) return true;

    const res = await frontendFetch(
      "PUT",
      `/con/${saving.conventionId}/attendee/${saving.id}/prizeEligibility`,
      { eligibleForPrizes },
      session?.data?.token
    );
    if (!res.ok) {
      toastSaveError(res);
      return false;
    }
    savedEligibleForPrizes.current = eligibleForPrizes;
    return true;
  };

  // Link (or unlink) the chosen account through its own admin-only route; the
  // attendee PUT can't change the user. Resolves true when there was nothing
  // to change or the change was saved.
  const saveLinkedUser = async (attendeeToLink: Attendee): Promise<boolean> => {
    const userId = linkedUser?.id ?? null;
    if (userId === (attendeeToLink.userId ?? null)) return true;

    const res = await frontendFetch(
      "PUT",
      `/con/${attendeeToLink.conventionId}/attendee/${attendeeToLink.id}/user`,
      { userId },
      session?.data?.token
    );
    if (!res.ok) {
      await toastLinkUserError(res);
      return false;
    }
    return true;
  };

  const onSave = () => {
    if (attendeeIn) {
      const fields = {
        badgeName: attendeeBadgeName,
        badgeFirstName: attendeeBadgeFirstName,
        badgeLastName: attendeeBadgeLastName,
        legalName: attendeeLegalName,
        badgeNumber: attendeeBadgeNumber,
        barcode: attendeeBarcode,
        pronounsId: attendeePronounsId,
        email: attendeeEmail,
      };

      frontendFetch(
        "PUT",
        "/attendee/" + attendeeIn?.id,
        {
          ...fields,
          // Only when changed: the attendee may have checked in by scanning
          // their badge since this was opened.
          ...(checkedIn !== savedCheckedIn.current ? { checkedIn } : {}),
          ...(disconnectTte ? { disconnectTte } : {}),
        },
        session?.data?.token
      )
      .then(async (res) => {
        if (!res.ok) {
            toastSaveError(res);
            return;
        }
        savedCheckedIn.current = checkedIn;
        if (
          !(await savePrizeEligibility(attendeeIn)) ||
          !(await saveLinkedUser(attendeeIn))
        ) {
          // The fields saved but the rest didn't. Stay open with the form as
          // the admin left it, to change something or retry (re-saving the
          // fields is harmless). Not calling onSaved keeps the form from being
          // reset to the attendee; the grid refetches when the modal closes.
          return;
        }
        onSaved?.({
          ...fields,
          userId: linkedUser?.id ?? null,
          user: linkedUser,
          eligibleForPrizes,
          checkedIn,
          ...(disconnectTte ? { tteBadgeNumber: null } : {}),
        });
        onClose();
      })
      .catch(() => {
          toastNetworkError();
      });
    } else {
      frontendFetch(
        "POST",
        "/con/" + conventionId + "/attendee",
        {
          convention: { connect: { id: conventionId } },
          badgeName: attendeeBadgeName,
          badgeFirstName: attendeeBadgeFirstName,
          badgeLastName: attendeeBadgeLastName,
          legalName: attendeeLegalName,
          badgeNumber: attendeeBadgeNumber,
          barcode: attendeeBarcode,
          eligibleForPrizes,
          checkedIn,
          ...(attendeePronounsId != null
            ? { pronouns: { connect: { id: attendeePronounsId } } }
            : {}),
          ...(attendeeEmail ? { email: attendeeEmail } : {}),
        },
        session?.data?.token
      )
      .then((res) => {
        if (!res.ok) {
            toastSaveError(res);
            return;
        }
        onClose();
      })
      .catch(() => {
          toastNetworkError();
      });
    }
  };

  // Attendee data: from the passed-in prop, or fetched by id.
  useEffect(() => {
    if (attendeeIn) {
      setData(attendeeIn);
      setLoading(false);
    } else if (attendee?.id) {
      frontendFetch(
        "GET",
        "/attendee/" + attendee?.id,
        null,
        session?.data?.token
      )
        .then((res) => res.json())
        .then((data) => {
          setData(data);
          setLoading(false);
        })
        .catch(() => {});
    } else {
      setLoading(false);
    }
  }, [attendeeIn, attendee?.id, session?.data?.token]);

  useEffect(() => {
    if (attendee && isOpen) {
      setAttendeeBadgeName(attendee.badgeName ?? "");
      setAttendeeBadgeFirstName(attendee.badgeFirstName ?? "");
      setAttendeeBadgeLastName(attendee.badgeLastName ?? "");
      setAttendeeLegalName(attendee.legalName ?? "");
      setAttendeePronounsId(attendee.pronounsId ?? null);
      setAttendeeEmail(attendee.email ?? null);
      setAttendeeBadgeNumber(attendee.badgeNumber ?? "");
      setAttendeeBarcode(attendee.barcode ?? "");
      setEligibleForPrizes(attendee.eligibleForPrizes);
      savedEligibleForPrizes.current = attendee.eligibleForPrizes;
      setCheckedIn(attendee.checkedIn);
      savedCheckedIn.current = attendee.checkedIn;
      setDisconnectTte(false);
      const user = initialLinkedUser(attendee);
      setLinkedUser(user);
      setLinkedUserInput(user ? userLabel(user) : "");
      setUserQuery("");
      setUserResults([]);
    } else if (isOpen) {
      // The create form stays mounted between uses; don't let one attendee's
      // flags carry over to the next.
      setEligibleForPrizes(true);
      setCheckedIn(false);
    }
  }, [attendee, isOpen]);

  // Search accounts as the admin types, after a pause. A newer search, or
  // closing the modal, cancels the one in flight.
  const searchConventionId = attendeeIn?.conventionId ?? conventionId;
  useEffect(() => {
    const query = userQuery.trim();
    if (query.length < USER_SEARCH_MIN_LENGTH || !searchConventionId) {
      setUserResults([]);
      setSearchingUsers(false);
      return;
    }

    setSearchingUsers(true);
    const controller = new AbortController();
    const timer = setTimeout(() => {
      frontendFetch(
        "GET",
        `/con/${searchConventionId}/userSearch?search=${encodeURIComponent(query)}`,
        null,
        session?.data?.token,
        controller.signal
      )
        .then((res) => (res.ok ? res.json() : []))
        .then((users: UserSummary[]) => {
          setUserResults(users);
          setSearchingUsers(false);
        })
        .catch(() => {
          // A cancelled search was superseded; the next one takes over.
          if (controller.signal.aborted) return;
          setUserResults([]);
          setSearchingUsers(false);
        });
    }, USER_SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [userQuery, searchConventionId, session?.data?.token]);

  // The dropdown's rows: the search results, plus the chosen account so it
  // stays selectable (and shows as selected) when it isn't among them.
  const userOptions =
    linkedUser && !userResults.some((u) => u.id === linkedUser.id)
      ? [linkedUser, ...userResults]
      : userResults;

  useEffect(() => {
    if (permissions.user?.data) {
      if (permissions.user.data.superAdmin) {
        setReadOnly(false);
      } else if (conventionId) {
        if (
          permissions.conventions.data?.filter(
            (d) =>
              d.conventionId == conventionId && d.admin === true
          ).length > 0
        ) {
          setReadOnly(false);
        } else {
          if (permissions.organizations.data?.filter(
            (d) =>
              d.organizationId == organizationId && d.admin === true
          ).length > 0) {
            setReadOnly(false);
          }
        }
      } else {
        setReadOnly(true);
      }
    } else {
      setReadOnly(true);
    }
  }, [permissions.user?.data, permissions.conventions?.data, permissions.organizations?.data, conventionId, organizationId]);

  const canSync = !readOnly && Boolean(attendeeIn && onSync);
  // The sync looks the badge up by these.
  const isFromTte =
    Boolean(attendeeIn?.tteBadgeId) && attendeeIn?.tteBadgeNumber != null;

  // Render nothing while closed so HeroUI Modal/DialogTrigger does not mount
  // a (hidden, thus non-focusable) trigger — e.g. inside collapsed Accordion panels.
  if (!disclosure.isOpen) return null;
  if (isLoading || isLoadingPermissions) return <div></div>;

  return (
    <Modal state={disclosure}>
      {/* hidden trigger so HeroUI DialogTrigger has a pressable child; see game-modal.tsx */}
      <Modal.Trigger tabIndex={-1} />
      <Modal.Backdrop>
        <Modal.Container scroll="outside">
          <Modal.Dialog>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSave();
              }}
            >
              <div>
                <Modal.Header>
                  <Modal.Heading>
                    Attendee Editor - {attendee?.badgeName ?? "New Attendee"}
                  </Modal.Heading>
                </Modal.Header>
                <Modal.Body>
                  <SimpleTextField
                    label="Badge Name"
                    onChange={setAttendeeBadgeName}
                    value={attendeeBadgeName}
                    isReadOnly={readOnly}
                  />
                  <SimpleTextField
                    label="Badge First Name"
                    onChange={setAttendeeBadgeFirstName}
                    value={attendeeBadgeFirstName}
                    isReadOnly={readOnly}
                  />
                  <SimpleTextField
                    label="Badge Last Name"
                    onChange={setAttendeeBadgeLastName}
                    value={attendeeBadgeLastName}
                    isReadOnly={readOnly}
                  />
                  <SimpleTextField
                    label="Legal Name"
                    onChange={setAttendeeLegalName}
                    value={attendeeLegalName}
                    isReadOnly={readOnly}
                  />
                  {/* Badge number/barcode are required + unique per convention;
                      editable on both create and update. The barcode follows
                      the number unless it was set by hand. */}
                  <SimpleTextField
                    label="Badge Number"
                    onChange={(value) => {
                      setAttendeeBadgeNumber(value);
                      setAttendeeBarcode(
                        followBarcode(
                          attendeeBarcode,
                          attendeeBadgeNumber,
                          value,
                          badgeBarcode
                        )
                      );
                    }}
                    value={attendeeBadgeNumber}
                    isReadOnly={readOnly}
                    isRequired
                  />
                  <SimpleTextField
                    label="Barcode"
                    onChange={setAttendeeBarcode}
                    value={attendeeBarcode}
                    isReadOnly={readOnly}
                    isRequired
                  />
                  <SimpleTextField
                    label="Email"
                    onChange={setAttendeeEmail}
                    value={attendeeEmail ?? ""}
                    isReadOnly={readOnly}
                  />
                  <SimpleSelect
                    label="Pronouns"
                    placeholder="Select Pronouns"
                    selectedKey={
                      attendeePronounsId != null
                        ? String(attendeePronounsId)
                        : null
                    }
                    isDisabled={readOnly}
                    onSelectionChange={(key) => {
                      setAttendeePronounsId(key != null ? Number(key) : null);
                    }}
                    className="mb-4"
                  >
                    {pronouns.map((p) => (
                      <SimpleSelectItem
                        key={p.id}
                        id={String(p.id)}
                        textValue={p.pronouns}
                      />
                    ))}
                  </SimpleSelect>
                  <div className="mb-4">
                    <SimpleCheckbox
                      id="attendee-checked-in"
                      label="Checked in"
                      isSelected={checkedIn}
                      onChange={setCheckedIn}
                      isDisabled={readOnly}
                    />
                  </div>
                  <div className="mb-4">
                    <SimpleCheckbox
                      id="attendee-eligible-for-prizes"
                      label="Eligible to win prizes"
                      isSelected={eligibleForPrizes}
                      onChange={setEligibleForPrizes}
                      isDisabled={readOnly}
                    />
                  </div>
                  {/* Linking is for existing attendees: a new one is created
                      first, then linked from here. Both the text and the
                      selection are controlled, so this keeps them in step. */}
                  {attendeeIn ? (
                    <SimpleAutocomplete
                      name="linkedUser"
                      label="Linked User"
                      placeholder="Search by name or email"
                      inputValue={linkedUserInput}
                      onInputChange={(value) => {
                        setLinkedUserInput(value);
                        setUserQuery(value);
                        // Clearing the text unlinks.
                        if (value === "") setLinkedUser(null);
                      }}
                      selectedKey={linkedUser ? String(linkedUser.id) : null}
                      onSelectionChange={(key) => {
                        // Also fires on blur with the current key, to put the
                        // chosen account's label back over half-typed text.
                        const user =
                          key != null
                            ? userOptions.find((u) => String(u.id) === String(key))
                            : undefined;
                        setLinkedUser(user ?? null);
                        setLinkedUserInput(user ? userLabel(user) : "");
                        setUserQuery("");
                      }}
                      isDisabled={readOnly}
                      emptyState={
                        userQuery.trim().length < USER_SEARCH_MIN_LENGTH
                          ? `Type at least ${USER_SEARCH_MIN_LENGTH} characters of a name or email`
                          : isSearchingUsers
                            ? "Searching…"
                            : "No matching users"
                      }
                      className="mb-4"
                    >
                      {userOptions.map((u) => (
                        <SimpleSelectItem
                          key={u.id}
                          id={String(u.id)}
                          textValue={userLabel(u)}
                        />
                      ))}
                    </SimpleAutocomplete>
                  ) : null}
                  {canSync && isFromTte ? (
                    <div className="mb-4">
                      <SimpleCheckbox
                        id="attendee-disconnect-tte"
                        label="Disconnect from Tabletop.Events"
                        isSelected={disconnectTte}
                        onChange={setDisconnectTte}
                      />
                      <p className="text-sm text-slate-300">
                        {disconnectTte
                          ? "Once saved, this can't be undone."
                          : "Otherwise the next sync replaces changes to their name, email, pronouns, badge number and barcode."}
                      </p>
                    </div>
                  ) : null}
                  {canSync && !isFromTte ? (
                    <p className="text-sm text-slate-300">
                      Sync with TTE isn&apos;t available because{" "}
                      {attendeeIn?.tteBadgeId
                        ? "this attendee was disconnected from Tabletop.Events."
                        : "this attendee didn't come from Tabletop.Events."}
                    </p>
                  ) : null}
                </Modal.Body>
                <Modal.Footer>
                  {readOnly ? null : (
                    <Button variant="primary" type="submit">
                      Save
                    </Button>
                  )}
                  {canSync ? (
                    <Button
                      variant="secondary"
                      onPress={onSync}
                      isDisabled={!isFromTte}
                    >
                      Sync with TTE
                    </Button>
                  ) : null}
                  <Button variant="secondary" onPress={onClose}>
                    Close
                  </Button>
                </Modal.Footer>
              </div>
            </form>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}

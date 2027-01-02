// Domain types for data returned by the ruleslawyer-backend API.
//
// These mirror the backend response entities one-to-one
// (ruleslawyer-backend/src/common/entities/*.entity.ts), adjusted for their
// JSON-serialized form on the wire:
//   - Prisma `DateTime`  -> string (ISO)
//   - Prisma `Decimal`   -> string | number
//   - Prisma `Bytes`     -> CoverArtData (org/convention logos, inlined as JSON)
// Relation/`_count` variants match the same optionality the entities declare,
// except where a specific endpoint always includes a relation (noted inline).
//
// Game cover art and per-copy cover-art overrides are NOT inlined: the backend
// omits those blobs from all JSON responses and streams them from dedicated
// public routes instead (GET /api/game/:id/cover, GET /api/copy/:id/cover), so
// they have no field here.

/** Prisma `Bytes` as serialized over JSON (org/convention logos). */
export type CoverArtData =
  | string
  | { type: "Buffer"; data: number[] }
  | Record<string, number>;

// ---------------------------------------------------------------------------
// Scalar entities (mirror *.entity.ts `implements <PrismaModel>`)
// ---------------------------------------------------------------------------

/** UserEntity */
export interface User {
  id: number;
  email: string;
  name: string | null;
  username: string | null;
  superAdmin: boolean;
  pronounsId: number | null;
}

/** UserSummaryEntity — just enough of an account to tell accounts apart
 * (GET /con/:id/userSearch, and an attendee's linked user). */
export interface UserSummary {
  id: number;
  email: string;
  name: string | null;
  /** Null for social sign-ins. Older backends leave it out. */
  username?: string | null;
}

/** OrganizationEntity */
export interface Organization {
  id: number;
  name: string;
  ownerId: number;
}

/** CollectionEntity */
export interface Collection {
  id: number;
  name: string;
  organizationId: number;
  public: boolean;
  allowWinning: boolean;
  /** The only type of draw the collection can have; null allows either. */
  prizeType: DrawType | null;
  archived: boolean;
}

/** GameEntity (weight: Decimal, bggRating: Decimal; cover art served separately). */
export interface Game {
  id: number;
  organizationId: number;
  bggId: number | null;
  bggVersionId: number | null;
  bggRank: number | null;
  bggRating: string | number | null;
  lastBGGSync: string | null;
  name: string;
  shortDescription: string | null;
  designer: string | null;
  artist: string | null;
  publisher: string | null;
  longDescription: string | null;
  minPlayers: number | null;
  maxPlayers: number | null;
  minTime: number | null;
  maxTime: number | null;
  minAge: number | null;
  weight: string | number | null;
  yearPublished: number | null;
}

/** CopyEntity (cover-art override served separately, see header note). */
export interface Copy {
  id: number;
  gameId: number;
  dateAdded: string;
  barcodeLabel: string;
  barcode: string;
  dateRetired: string | null;
  comments: string | null;
  winnable: boolean;
  winnerId: number | null;
  bggVersionOverride: number | null;
  collectionId: number;
  organizationId: number;
}

/** CheckOutEntity */
export interface CheckOut {
  id: number;
  attendeeId: number;
  checkOut: string;
  checkIn: string | null;
  copyId: number | null;
  submitted: boolean;
}

/** PlayerEntity — one attendee's participation in a CheckOut (a play). */
export interface Player {
  id: number;
  checkOutId: number;
  attendeeId: number;
  rating: number | null;
  wantToWin: boolean;
}

/** AttendeeEntity */
export interface Attendee {
  id: number;
  conventionId: number;
  badgeName: string;
  badgeFirstName: string;
  badgeLastName: string;
  legalName: string;
  userId: number | null;
  badgeNumber: string;
  barcode: string;
  badgeTypeId: number | null;
  tteBadgeNumber: number | null;
  tteBadgeId: string | null;
  email: string | null;
  pronounsId: number | null;
  // Populated by endpoints that include the relation (e.g. convention attendees).
  pronouns?: { id: number; pronouns: string } | null;
  // The linked account; populated by the admin convention attendee listing.
  user?: UserSummary | null;
  checkedIn: boolean;
  printed: boolean;
  registrationCode: string | null;
  merch: string | null;
  eligibleForPrizes: boolean;
  lostBadge: boolean;
}

/**
 * AttendeeWithConventionEntity — one of a user's badges (`/user/:id/badges`),
 * with the convention it is for and its pronouns.
 */
export interface AttendeeWithConvention extends Attendee {
  convention: { id: number; name: string };
  pronouns: { id: number; pronouns: string } | null;
}

/** ConventionEntity (logo/logoSquare: Bytes). */
export interface Convention {
  id: number;
  organizationId: number;
  name: string;
  theme: string;
  logo: CoverArtData;
  logoSquare: CoverArtData;
  icon: string;
  startDate: string;
  endDate: string;
  registrationUrl: string | null;
  typeId: number;
  /** Resolved convention type — embedded by the convention read endpoints
   * (GET /con, GET /con/:id, GET /org/:id/conventions) via a scalar select, so
   * the logo/logoSquare blobs are omitted. Absent on create/update responses. */
  type?: ConventionTypeSummary;
  annual: string;
  size: number | null;
  cancelled: boolean;
  tteConventionId: string | null;
  /**
   * Whether Play and Win plays can still be entered or edited. Staff close it
   * to cut off entries.
   */
  playAndWinOpen: boolean;
}

/** ConventionTypeEntity (logo/logoSquare: Bytes). */
export interface ConventionType {
  id: number;
  name: string;
  description: string | null;
  logo: CoverArtData | null;
  logoSquare: CoverArtData | null;
  icon: string | null;
  content: string | null;
  organizationId: number;
}

/** ConventionTypeSummaryEntity — the convention type as embedded in convention
 * reads: every scalar except the logo/logoSquare Bytes blobs. */
export type ConventionTypeSummary = Omit<
  ConventionType,
  "logo" | "logoSquare"
>;

/** ConventionCollectionsEntity */
export interface ConventionCollections {
  id: number;
  conventionId: number;
  collectionId: number;
}

/** UserOrganizationPermissionsEntity */
export interface UserOrganizationPermissions {
  id: number;
  userId: number;
  organizationId: number;
  admin: boolean;
  geekGuide: boolean;
  librarian: boolean;
  kiosk: boolean;
  readOnly: boolean;
}

/** UserConventionPermissionsEntity */
export interface UserConventionPermissions {
  id: number;
  userId: number;
  conventionId: number;
  admin: boolean;
  geekGuide: boolean;
  librarian: boolean;
  kiosk: boolean;
  attendee: boolean;
}

// ---------------------------------------------------------------------------
// Relation-included entities (mirror *-with-relations / *-with-* entities)
// ---------------------------------------------------------------------------

/** CollectionCountEntity */
export interface CollectionCount {
  copies: number;
  conventions: number;
}

/** CollectionWithRelationsEntity — all relations optional (includes vary). */
export interface CollectionWithRelations extends Collection {
  _count?: CollectionCount;
  /** The certified draw, if any; provisional draws are left out. */
  draws?: { certifiedAt: string }[];
  organization?: Organization;
  conventions?: ConventionCollections[];
}

/**
 * Specialization of CollectionWithRelations for the card/grid reads
 * (collectionsByOrg, convention()), which always include `_count`.
 */
export interface CollectionWithCount extends Collection {
  _count: CollectionCount;
  /** The certified draw, if any; provisional draws are left out. */
  draws?: { certifiedAt: string }[];
  conventions?: ConventionCollections[];
}

/**
 * CopyWithRelationsEntity — relations optional (includes vary by route).
 * Checkouts never carry their attendee on these routes.
 */
export interface CopyWithRelations extends Copy {
  checkOuts?: CheckOut[];
  game?: Game;
  collection?: CollectionWithRelations;
}

/**
 * A copy nested under `game.copies` for the game-with-copies routes, which
 * always include `checkOuts` (only the latest, no attendee) and `game`.
 */
export interface GameCopy extends Copy {
  checkOuts: CheckOut[];
  game: Pick<Game, "id" | "name">;
  collection?: Collection;
}

/** What lists of games leave out; GET /game/:id has it. */
type GameDetails =
  | "shortDescription"
  | "longDescription"
  | "designer"
  | "artist"
  | "publisher";

/** GameWithCopiesEntity */
export interface GameWithCopies
  extends Omit<Game, GameDetails>,
    Partial<Pick<Game, GameDetails>> {
  copies: GameCopy[];
}

/** copy() route: copy with its collection + game (CopyWithRelations subset). */
export interface CopyDetail extends Copy {
  collection: Collection;
  game: Game;
}

/**
 * Copy shape consumed by CopyModal: always has `game`; `collection`/`checkOuts`
 * may be present depending on the source endpoint. Both GameCopy and CopyDetail
 * are assignable to this.
 */
export interface CopyForEditor extends Copy {
  game: Pick<Game, "id" | "name">;
  collection?: Collection;
  checkOuts?: CheckOut[];
}

/** CopyWithGameEntity — a copy with its game, as included on a user's checkouts. */
export interface CopyWithGame extends Copy {
  game: Game;
}

/**
 * CopyWithGameAndCollectionEntity — a copy with its game and collection. The
 * collection says whether a play of the copy counts toward Play and Win
 * (`allowWinning`).
 */
export interface CopyWithGameAndCollection extends CopyWithGame {
  collection: Collection;
}

/**
 * CheckOutWithCopyEntity — a checkout with its copy, game and collection.
 * `copy` is null when no copy is linked (CheckOut.copyId is optional).
 */
export interface CheckOutWithCopy extends CheckOut {
  copy: CopyWithGameAndCollection | null;
}

/**
 * PlayerWithAttendeeEntity — a player at a play's table. Only the attendee's
 * id and badge name are exposed: these are other people's attendee records.
 */
export interface PlayerWithAttendee extends Player {
  attendee: { id: number; badgeName: string };
}

/**
 * CheckOutWithCopyAndPlayersEntity — a play's session with everyone at the
 * table. `attendee` is who checked the game out, who need not be a player; a
 * backend that predates it leaves it out.
 */
export interface CheckOutWithCopyAndPlayers extends CheckOutWithCopy {
  attendee?: { id: number; badgeName: string };
  players: PlayerWithAttendee[];
}

/**
 * PlayConventionEntity — the convention a play or checkout was at.
 * `playAndWinOpen` says whether plays there can still be entered or edited.
 */
export interface PlayConvention {
  id: number;
  name: string;
  playAndWinOpen: boolean;
}

/**
 * PlayWithCheckOutEntity — the user's own Player row plus the convention it
 * was at (via their badge) and its session.
 */
export interface PlayWithCheckOut extends Player {
  attendee: { convention: PlayConvention };
  checkOut: CheckOutWithCopyAndPlayers;
}

/** UserCheckOutEntity — one of the user's checkouts, with its convention. */
export interface UserCheckOut extends CheckOutWithCopy {
  attendee: { convention: PlayConvention };
}

/** CheckOutsAndPlaysEntity — `/user/:id/checkOutsAndPlays`, both lists newest first. */
export interface CheckOutsAndPlays {
  checkOuts: UserCheckOut[];
  plays: PlayWithCheckOut[];
}

/**
 * PlayEntryPlayerEntity — a player already entered on a checkout's play, for
 * editing it.
 */
export interface PlayEntryPlayer {
  attendeeId: number;
  rating: number | null;
  wantToWin: boolean;
  attendee: PlayerSearchAttendee;
}

/**
 * PlayEntryCheckOutEntity — `/user/:id/play/:checkOutId`: one of the user's
 * checkouts with what is needed to enter or edit a play for it. Only for a copy
 * in a Play and Win collection (`copy.collection.allowWinning`), once the copy is
 * checked in. A play is entered once (POST) and can then be edited (PUT).
 */
export interface PlayEntryCheckOut extends CheckOut {
  copy: CopyWithGameAndCollection | null;
  /** The user's own badge on the checkout, with the convention it is for. */
  attendee: {
    id: number;
    badgeName: string;
    badgeNumber: string;
    conventionId: number;
    convention: PlayConvention;
  };
  /**
   * Who was entered on the play, in the order entered: empty until it is
   * submitted. A submitted checkout with no players was made outside Play and
   * Win (those are created submitted) and has no play to edit.
   */
  players: PlayEntryPlayer[];
}

/**
 * PlayerSearchAttendeeEntity — an attendee who can be added as a player. The
 * badge number tells apart people who share a name. Also the item type of
 * `/user/:id/play/:checkOutId/previous-players` (the user's past tablemates).
 */
export interface PlayerSearchAttendee {
  id: number;
  badgeName: string;
  badgeNumber: string;
}

/**
 * PlayerSearchResultEntity — `/user/:id/play/:checkOutId/attendees`.
 * `tooBroad` (with no attendees) when the search matched too many people.
 */
export interface PlayerSearchResult {
  attendees: PlayerSearchAttendee[];
  tooBroad: boolean;
}

/**
 * KioskCheckOutsEntity — `/playAndWin/con/:conId/checkOuts`: a badge and its Play
 * and Win checkouts that are checked in but not yet submitted, newest first.
 */
export interface KioskCheckOuts {
  attendee: PlayerSearchAttendee;
  checkOuts: CheckOutWithCopy[];
}

/** ConventionCollectionEntity — join row with its resolved collection. */
export interface ConventionCollectionWithCollection extends ConventionCollections {
  // convention() always includes the collection (+ its `_count`).
  collection: CollectionWithCount;
}

/** ConventionWithCollectionsEntity — `/con/:id`. */
export interface ConventionWithCollections extends Convention {
  collections: ConventionCollectionWithCollection[];
}

/** UserOrganizationPermissionsWithUserEntity — `/userOrgPerm/organization/:id`. */
export interface UserOrganizationPermissionsWithUser extends UserOrganizationPermissions {
  user: User;
}

/** UserConventionPermissionsWithUserEntity — `/userConPerm/convention/:id`. */
export interface UserConventionPermissionsWithUser extends UserConventionPermissions {
  user: User;
}

/** UserConventionPermissionsWithConventionEntity — permissions endpoint. */
export interface UserConventionPermissionsWithConvention extends UserConventionPermissions {
  convention: Convention;
}

/**
 * A user-permission row rendered by UserGrid/UserCard/UserModal. The org and
 * convention list endpoints each return their own permission joined with `user`
 * (UserOrganizationPermissionsWithUser / UserConventionPermissionsWithUser);
 * components branch on `userType`, so role flags exclusive to one side are
 * optional here.
 */
export interface UserPermissionRow {
  id: number;
  userId: number;
  organizationId?: number;
  conventionId?: number;
  admin: boolean;
  geekGuide: boolean;
  librarian: boolean;
  kiosk?: boolean;
  readOnly?: boolean;
  attendee?: boolean;
  user: User;
  conventions?: { conventionId: number }[];
}

// ---------------------------------------------------------------------------
// Pagination + composite envelopes
// ---------------------------------------------------------------------------

/** PaginatedGamesDto — `/game/withCopies`, `/org/:id/games/withCopies`. */
export interface PaginatedGames {
  data: GameWithCopies[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasMore: boolean;
}

/** `/collection/:id/copiesByGames` — a collection plus its paginated games. */
export interface CollectionCopiesByGames extends Collection {
  games: GameWithCopies[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasMore: boolean;
}

/** `/org/:id/games/autocomplete/:name` — id/name pairs. */
export interface GameAutocompleteItem {
  id: number;
  name: string;
}

// ---------------------------------------------------------------------------
// Prize draws (`/draw/con/:conId/collection/:colId`)
// ---------------------------------------------------------------------------

export interface DrawWin {
  id: number;
  copy: { id: number; barcodeLabel: string; game: { id: number; name: string } };
  attendee: {
    id: number;
    badgeName: string;
    badgeLastName: string;
    badgeNumber: string;
  };
}

/**
 * PLAY_AND_WIN picks a random play of each copy's game, then one of its
 * players; DOOR_PRIZES gives each copy to a random badge.
 */
export type DrawType = "PLAY_AND_WIN" | "DOOR_PRIZES";

/**
 * PrizeEntity — `/user/:id/prizes`: a copy one of the user's badges won. Only
 * certified draws are included, most recently certified first.
 */
export interface Prize {
  id: number;
  draw: { type: DrawType; certifiedAt: string };
  copy: {
    id: number;
    barcodeLabel: string;
    game: Game;
    collection: { id: number; name: string };
  };
  attendee: {
    badgeNumber: string;
    convention: { id: number; name: string };
  };
}

/** Winners are provisional until certifiedAt is set; voidedAt means redrawn. */
export interface Draw {
  id: number;
  drawnAt: string;
  drawnBy: { id: number; name: string | null };
  type: DrawType;
  /** Door prizes only: whether just geek guides were entered. */
  geekGuidesOnly: boolean;
  /** Door prizes only: whether winners of the convention's other door prizes were left out. */
  onePerConvention: boolean;
  /** Play and Win only: shortest and longest play that counted, in minutes; null for no limit. */
  minDuration: number | null;
  maxDuration: number | null;
  certifiedAt: string | null;
  voidedAt: string | null;
  voidReason: string | null;
  wins: DrawWin[];
}

/**
 * What a draw would work with. Copies already won aren't counted. Door prizes
 * have no plays or games: any badge can win any copy.
 */
export interface DrawSummary {
  playAndWinOpen: boolean;
  copies: number;
  plays: number;
  eligiblePlayers: number;
  games: {
    gameId: number;
    name: string;
    copies: number;
    plays: number;
    eligiblePlayers: number;
    tooFewPlayers: boolean;
  }[];
  /**
   * Door prizes only: the convention's other collections whose door prizes are
   * drawn but not certified. They hold up a draw limited to one per convention.
   */
  uncertifiedDoorPrizes: string[];
}

// ---------------------------------------------------------------------------
// Library desk (`/librarian/con/:conId`)
// ---------------------------------------------------------------------------

/** LibrarianCopySummaryEntity */
export interface LibrarianCopySummary {
  id: number;
  barcodeLabel: string;
  game: Pick<Game, "id" | "name" | "lastBGGSync">;
  collection: { id: number; name: string };
}

/** LibrarianOpenCheckOutEntity */
export interface LibrarianOpenCheckOut {
  id: number;
  checkOut: string;
  attendee: { id: number; badgeName: string; badgeNumber: string };
}

/** LibrarianCopyEntity — `checkOuts` is empty while the copy is in the library. */
export interface LibrarianCopy extends LibrarianCopySummary {
  checkOuts: LibrarianOpenCheckOut[];
}

/** LibrarianCheckOutEntity */
export interface LibrarianCheckOut extends LibrarianOpenCheckOut {
  checkIn: string | null;
  copy: LibrarianCopySummary | null;
}

// ---------------------------------------------------------------------------
// Permissions (`/permissions/:email`, PermissionsResponseDto)
// ---------------------------------------------------------------------------

/**
 * Org permission as returned by the permissions endpoint. The service includes
 * `organization` and synthesizes admin entries for owned orgs that carry only
 * `admin` + `organization` (role flags / `user` absent), so those are optional.
 */
export interface OrganizationPermissionWithOrg {
  id: number;
  userId: number;
  organizationId: number;
  admin: boolean;
  geekGuide?: boolean;
  librarian?: boolean;
  kiosk?: boolean;
  readOnly?: boolean;
  organization: Organization;
  user?: User;
}

/** PermissionsResponseDto (organizations/conventions carry their relations). */
export interface PermissionsResponse {
  user: User;
  organizations: OrganizationPermissionWithOrg[];
  conventions: UserConventionPermissionsWithConvention[];
  /** Whether the user has a badge at any convention. Older backends leave it out. */
  hasBadges?: boolean;
}

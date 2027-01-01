# Convention admin

Convention admins run one convention: its attendees, badges and prize drawings. They can also do everything [librarians](librarian.md) and [kiosks](kiosk.md) can at that convention.

## The convention page

Open **All Conventions**. The convention running now is already open, or else the next one.

![A convention with its buttons and collections](images/conadmin-conventions.png)

The buttons, from left to right:

| Button | What it does |
| --- | --- |
| Edit | [Changes the convention's details](#edit-the-convention) |
| Attendees | [Manages attendees and badges](#attendees-and-badges) |
| User Permissions | Shows who has a role at the convention |
| Attendee Checkin Kiosk | Opens the [self check-in page](kiosk.md) |
| Librarian Kiosk | Opens the [library desk](librarian.md) |
| Play and Win Kiosk | Opens the [Play and Win kiosk](kiosk.md#play-and-win-kiosks) |
| Legacy apps | Open the older admin, librarian and Play and Win entry apps |

Open a collection to see its games or [run a drawing](#prize-drawings). Only [organization admins](organization-admin.md#collections) can change collections or attach them to the convention.

Convention admins can see who has a role at the convention, but only [organization admins](organization-admin.md#users-and-roles) can change that.

![The people with a role at the convention](images/conadmin-users.png)

## Edit the convention

Set the name, theme and dates. Only organization admins can change the type. **TTE Convention Id** is its ID on Tabletop.Events, and is needed to sync attendees.

**Play and Win open** controls whether plays can be recorded or changed. Uncheck it before a Play and Win drawing.

<img src="images/edit-convention.png" alt="The Edit Convention form" width="360">

The dates matter: they decide when self check-in works, and when librarians and kiosks are taken to the library desk and the Play and Win kiosk.

## Attendees and badges

![The attendee list](images/attendees.png)

Search by name or badge number. If you can't find someone, **Unable to find an Attendee Badge?** lists what to check.

### Add attendees

The round buttons at the bottom right, from top to bottom:

- **Sync with Tabletop Events** brings in everyone registered there. It asks for a Tabletop.Events user name, password and API key. Syncing again keeps the QR codes on badges you've already printed, and skips anyone whose badge was transferred or replaced. For everyone else, it replaces changes made here to names, emails, pronouns, badge numbers and barcodes, unless you [disconnect them](#edit-an-attendee).
- **Import Attendees From CSV** adds people from a file with their first name, last name and badge number. Don't include a header row. It runs in the background, so large files take a while to show up.
- **Export Badge File** downloads what's needed to print badges, including each QR code's address. **Keep this file private.** It has everything needed to claim someone's badge.
- **Create Attendee Badge** adds one person.

<img src="images/import-attendees.png" alt="The Import Attendees dialog" width="360">

### Edit an attendee

Choose the pencil on their card.

<img src="images/edit-attendee.png" alt="The attendee editor" width="360">

- **Checked in** makes them eligible for door prizes. Use it for anyone without an account, such as children under 13.
- **Eligible to win prizes** should be off for staff, family and anyone else who can't win.
- **Barcode** fills in from the badge number. Only change it if the badge was printed with something else.
- **Linked User** connects the badge to an account when someone can't add it themselves. Search by name or email. They need to have an account first. Linking doesn't check them in.

**Sync with TTE** brings in the latest details for just this person. It only works for people who came from Tabletop.Events, and asks for the same sign-in as the full sync. It replaces any changes made here to their name, email, pronouns, badge number or barcode. It's turned off once a badge is transferred or replaced.

To keep your changes, check **Disconnect from Tabletop.Events** before you save. Syncs then leave that person alone. This can't be undone.

### Transfer a badge

Use this when someone else will use the badge. Choose the second icon on the original attendee's card and follow the steps shown.

<img src="images/transfer-badge.png" alt="The Badge Transfer dialog" width="360">

The badge keeps its number and QR code, but is disconnected from the first person's account. The new person can then [add it to theirs](attendee.md#add-your-badge).

### Replace a lost badge

Choose the third icon on the attendee's card and follow the steps shown.

<img src="images/lost-badge.png" alt="The Replace Badge dialog" width="360">

The new badge number must be one of the convention's spare badges that is already in the attendee list and isn't checked in. Their account, loans, plays and prizes move to the new badge. The lost one can no longer borrow games or win.

## Prize drawings

There are two kinds:

- **Play and Win** picks winners from the people who played each game and wanted to win it.
- **Door Prizes** picks from everyone who is checked in, or only [geek guides](geek-guide.md).

Either way, each badge can win one copy per collection.

### Before you draw

- The collection must allow winning, not be archived, and be attached to the convention. An organization admin [sets this up](organization-admin.md#collections).
- Turn off **Eligible to win prizes** for anyone who can't win.
- For Play and Win, make sure games are checked back in and plays are recorded, then [close Play and Win](#edit-the-convention).
- For door prizes, make sure people are checked in.

### Run it

1. Open the collection and choose **Draw** (the gift).
2. Choose the drawing type and its options. For Play and Win, you can leave out plays that were too short or too long.
3. Check the numbers shown, then choose **Run Draw**.

<img src="images/draw-door-prizes.png" alt="The options for a door prize drawing" width="360">

**Limit to one door prize per attendee for the whole convention** leaves out anyone who already won a door prize there. Turn it on for every drawing it should apply to. Earlier door prize drawings have to be certified first.

### Check the winners

The winners are provisional at first. **Download CSV** lists them by last name.

<img src="images/draw-provisional.png" alt="Provisional winners, with Redraw and Certify" width="360">

If something is wrong, fix it, enter a reason and choose **Redraw**. This picks every winner again. The earlier drawing and your reason stay on record.

When the winners are right, an organization admin [certifies the drawing](organization-admin.md#certify-a-drawing). Wait until then to **Print Labels**. They fit Avery 6460 sheets and must be printed at 100% scale.

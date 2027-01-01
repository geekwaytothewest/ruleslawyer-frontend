# Kiosk

The Kiosk role is for an account signed in on a shared device where attendees check themselves in or enter Play and Win plays. It can't manage anything, so it's safer to leave out than an admin account.

Being checked in makes a badge eligible for door prizes. Attendees who [add their badge to an account](attendee.md#add-your-badge) are already checked in, so the kiosk is mostly for everyone else.

## Set up a check-in kiosk

1. Open `/checkin` on the dashboard's address.
2. Sign in with the kiosk account.
3. If more than one convention is running, choose one.
4. Lock the device to that page, using kiosk mode or guided access.

The page only works while the convention is running, between its start and end dates.

![The self check-in page](images/kiosk-checkin.png)

## Check in

Type the badge number, or scan the badge's QR code with a handheld scanner, and choose **Check In**. The name on the badge appears, and the page is ready for the next person.

![The message after checking in](images/kiosk-checked-in.png)

If the badge isn't found, a convention admin can [check the attendee in](convention-admin.md#edit-an-attendee).

## Play and Win kiosks

A Play and Win kiosk is a shared device where attendees record their plays by badge number, without an account of their own. Attendees with an account can also [record plays on their own device](attendee.md#record-a-play).

### Set up a Play and Win kiosk

1. Sign in to the dashboard with a kiosk account that has no badge. While a convention is running, it opens that convention's Play and Win kiosk.
2. Lock the device to that page, using kiosk mode or guided access.

Admins can also open it with **Play and Win Kiosk** (the meeple) on the convention. The [Librarian](librarian.md) role doesn't give access to it.

![The Play and Win kiosk asking for a badge number](images/pnw-kiosk-badge.png)

To sign the device out, open `/dashboard/conventions` and use **Sign Out** in the sidebar. The kiosk page has no sidebar of its own.

### Enter a play

1. Type your badge number and choose **Next**.
2. Choose **Enter Play** on the game you played.
3. Add everyone who played, and leave **Want to Win** checked for everyone who'd like to win a copy. Star ratings are optional.
4. Choose **Review**, check it, then choose **Submit Play**.
5. Choose **I'm Done** to get the page ready for the next person, or **Enter Another Play** if you have more.

![The games a badge can enter plays for](images/pnw-kiosk-games.png)

![The message after submitting a play](images/pnw-kiosk-done.png)

**Start Over** goes back to the badge number at any time. Nothing you've filled in is kept.

### If something's missing

- **A game isn't listed.** It has to be a Play and Win game, checked in, with no play yet.
- **The badge number isn't found.** If the badge was reported lost, use its replacement.
- **A play is wrong.** Whoever borrowed the game can fix it with [their own account](attendee.md#record-a-play), but not at the kiosk.
- **Play and Win is closed.** A convention admin can [open it again](convention-admin.md#edit-the-convention).

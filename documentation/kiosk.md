# Kiosk

The Kiosk role is for an account signed in on a shared device where attendees check themselves in. It can't manage anything, so it's safer to leave out than an admin account.

Being checked in makes a badge eligible for door prizes. Attendees who [add their badge to an account](attendee.md#add-your-badge) are already checked in, so the kiosk is mostly for everyone else.

## Set up the device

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

The Kiosk role also works in the older Play and Win entry app at `/legacy/playandwin`, where attendees can record plays without an account of their own.

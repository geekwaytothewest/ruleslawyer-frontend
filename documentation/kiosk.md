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

Attendees can enter plays here without an account of their own.

To set up the device, sign in to the dashboard with a kiosk account that has no badge. While a convention is running, it opens straight to that convention's Play and Win kiosk. Then lock the device to that page. Admins can also open it with **Play and Win Kiosk** on the convention.

At the kiosk, an attendee:

1. Types their badge number and chooses **Next**.
2. Chooses **Enter Play** on one of their games. Only Play and Win games that are checked in and have no play yet are listed.
3. Adds who played, reviews the play and submits it, as [attendees do on their own devices](attendee.md#record-a-play).
4. Chooses **I'm Done**, which gets the page ready for the next person, or **Enter Another Play**.

**Start Over** goes back to the badge number at any time. Plays can't be changed at the kiosk once submitted.

The page has no sidebar. To sign the device out, open `/dashboard/conventions` and use **Sign Out** there.

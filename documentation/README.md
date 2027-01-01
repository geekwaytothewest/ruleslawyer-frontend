# Dashboard guide

What each role can do in the Geekway dashboard, and how to do it.

Each feature is explained once, in the guide for the role it belongs to. Roles that can do more link back to it.

| Guide | For |
| --- | --- |
| [Attendee](attendee.md) | Anyone with a convention badge |
| [Geek guide](geek-guide.md) | Convention volunteers |
| [Kiosk](kiosk.md) | Shared devices where attendees check themselves in |
| [Librarian](librarian.md) | People lending games at the library desk |
| [Read only](read-only.md) | People who need to look at an organization's library, but not change it |
| [Convention admin](convention-admin.md) | People running one convention |
| [Organization admin and owner](organization-admin.md) | People running the organization, its game library and all its conventions |
| [Super admin](super-admin.md) | The people running the whole system |

The screenshots use made-up people, games and conventions.

## How roles work

A role is given for either an **organization** or a **single convention**.

- An organization role covers all of the organization's conventions. A convention role covers only that one.
- Someone can have several roles, and can do everything that any of them allows.
- Attendee is only a convention role, and Read Only is only an organization role. Admin, Librarian, Kiosk and Geek Guide can be either.
- Organization admins give out roles. See [Users and roles](organization-admin.md#users-and-roles). Attendees get theirs automatically when they [add their badge](attendee.md#add-your-badge).

## What each role can do

"Con" means at the conventions the role covers.

| | Attendee | Kiosk | Librarian | Read only | Con admin | Org admin | Super admin |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| See your own badges, plays and prizes | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| See a convention and its collections | Con | Con | Con | ✓ | Con | ✓ | ✓ |
| Use the self check-in page | | Con | | | Con | ✓ | ✓ |
| Lend and return games | | | Con | | Con | ✓ | ✓ |
| See all of an organization's collections | | | Org role only | ✓ | | ✓ | ✓ |
| See who has a role in the organization | | | Org role only | ✓ | | ✓ | ✓ |
| Manage attendees and badges | | | | | Con | ✓ | ✓ |
| Edit a convention | | | | | Con | ✓ | ✓ |
| Run prize drawings | | | | | Con | ✓ | ✓ |
| Certify prize drawings | | | | | | ✓ | ✓ |
| Create conventions and convention types | | | | | | ✓ | ✓ |
| Manage collections, games and copies | | | | | | ✓ | ✓ |
| Give people roles | | | | | | ✓ | ✓ |
| Create organizations | | | | | | | ✓ |

Geek Guide isn't listed because it doesn't give any access. It only decides who can win [prizes meant for geek guides](geek-guide.md).

Some of this doesn't work yet. See [Known problems](#known-problems).

## Finding your way around

The sidebar shows only what your roles can use. Use the arrows at the top to shrink or expand it. On a phone, the same button opens it as a menu.

<img src="images/phone-menu.png" alt="The sidebar open as a menu on a phone" width="260">

- **Your organization's name, Conventions, Games and Collections** appear if you're an admin, librarian or read-only user of one organization.
- **Organizations** appears instead if you have more than one, or are a super admin.
- **All Conventions** lists every convention you have access to.
- **Your Badges, Your Plays and Your Prizes** appear for everyone except librarian accounts that have no badge.

After signing in, librarians go straight to the [library desk](librarian.md) of the convention running now. Everyone else goes to **Your Plays**.

Icons show their name when you point at them with a mouse. On a touch screen, the name is written next to them, or under **Actions**.

## Known problems

Found on December 31, 2026 while writing this guide. In each case the page says "Something went wrong".

| Who | What fails | Until it's fixed |
| --- | --- | --- |
| Anyone without an organization role, including attendees | Opening a collection to see its games | Librarians can find a game with [Search Copies](librarian.md#find-a-game). |
| Convention admins without an organization role | The Conventions page, and opening a collection to run a drawing | An organization admin also gives them the organization's **Read Only** role. |
| Convention admins, even with that role | **Edit** on a convention, including closing Play & Win | An organization admin does it. |
| Read-only users | The Conventions page, when it opens a convention's details | Use **Collections** and **Games**. |

Convention admins are also shown buttons to create, import, attach, edit and detach collections, but using them fails. Only organization admins can do those things.

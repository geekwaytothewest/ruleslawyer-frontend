# Organization admin and owner

Organization admins manage the game library, every convention, and who can do what. They can do everything a [convention admin](convention-admin.md) can, at all of the organization's conventions.

The **owner** is whoever created the organization, and can do the same things without being given a role.

Choose the organization's name in the sidebar for everything in one place.

![The organization page](images/organization.png)

## Set up a convention

1. In **Convention Types**, add a type if you don't have one. Types group conventions of the same kind, such as each year's spring event.
2. In **Conventions**, choose **Create Convention** (the plus) and fill in [its details](convention-admin.md#edit-the-convention).
3. Next to **Collections** on the convention, attach the collections that will be there. Librarians can only lend games from attached collections. You can also create or import a new one there.
4. [Add its attendees](convention-admin.md#add-attendees).
5. [Give people their roles](#users-and-roles).

![The convention types](images/convention-types.png)

![A convention with its collections and the buttons to change them](images/org-conventions.png)

## Collections

A collection is a group of game copies, such as the main library or the Play and Win games.

![The organization's collections](images/collections.png)

- **Create Collection** makes an empty one. **Import Collection** makes one from a file with the game name, barcode number and maximum players. Don't include a header row.
- **Allow Winning** lets its games be given away in drawings, and lets attendees record plays for them.
- **Detach**, on a convention's page, removes a collection from that convention without deleting it. Return any borrowed games first, because the library desk can't find them afterwards.
- **Delete** only appears on collections with no games that aren't attached to a convention.

<img src="images/import-collection.png" alt="The Import Collection dialog" width="360">

### Archive a collection

Choose **Archive** when editing a collection you've finished with. Its games can no longer be changed or drawn, by anyone. **The dashboard can't undo this.**

<img src="images/edit-collection.png" alt="Editing a collection, with the Archive button" width="360">

## Games and copies

A game is a title. A copy is one physical box with its own barcode.

Open a collection to work with its games:

![A Play and Win collection with its buttons](images/collection-games.png)

The buttons at the bottom right, from top to bottom:

- **Draw** runs a [prize drawing](convention-admin.md#prize-drawings). It only appears if the collection allows winning.
- **Print Collection Labels** prints a [barcode label](#print-barcode-labels) for every copy.
- **Export Collection Plays** downloads the recorded plays, from one convention or all of them.
- **Import Copies** adds copies to the collection from a file.
- **Create Game** adds one copy.

### Add a copy

Choose the collection and game. On a collection's page, that collection is already chosen. Then enter the label printed on the box. The barcode fills in from the label. Only change it if the sticker has something else. If the game isn't in the list, choose **--- NEW GAME ---**.

<img src="images/create-copy.png" alt="The Create Copy form" width="360">

Each barcode and label can only be used once in the organization. In collections that allow winning, uncheck **Winnable** to keep a copy out of drawings.

### Print barcode labels

Each label has the Geekway logo, the game's name, a Code 39 barcode, the copy's number and the convention's name. Winnable copies also say **Play and Win** or **Door Prize** if their collection is set to one of those prize types.

- For a whole collection, open it and choose **Print Collection Labels**.
- For one game, select it and choose **Print Labels**. This prints the copies shown there.
- For one copy, select it and choose **Print Label**. Save any changes first.

If the collection is at several conventions, choose which one to print, or **None**.

To finish a partly used sheet, choose the position of its first unused label. Labels fit Avery 6460 sheets and must be printed at 100% scale.

### Edit a game

Select a game to rename it, or to select one of its copies and edit that.

<img src="images/edit-game.png" alt="Editing a game and its copies" width="360">

Enter a **BoardGameGeek ID** and choose **Sync With BGG** to fill in the cover, player count and other details. Add a **Version ID** for a particular edition's cover. This has to be turned on for the organization.

A game can be deleted once it has no copies. A copy that has been borrowed can't be deleted.

## Users and roles

There are two lists:

- **Users**, on the organization page, for roles that cover every convention.
- **User Permissions**, on a convention, for roles at that convention only.

![The organization's users](images/users.png)

To add someone, choose **Add User**, enter the email they sign in with, and check their roles. If they don't have an account yet, the role is waiting when they register with that email. To change someone's roles, select their card.

<img src="images/edit-user.png" alt="Choosing a user's roles" width="360">

The trash can removes someone's roles. It doesn't delete their account. You can't change or remove your own.

See [What each role can do](README.md#what-each-role-can-do) to choose the right ones. Give people only what they need, and use separate accounts for shared devices.

## Certify a drawing

Certifying makes a drawing's winners final. Only organization admins, owners and super admins can do it.

Open the drawing from the collection, [check the winners](convention-admin.md#check-the-winners), then choose **Certify**.

- **This can't be undone, and the collection can never be drawn again.**
- Winners who added their badge see their prize right away, and are notified if they turned that on. Certify only when you're ready for them to know.
- Tell winners without an account yourself.

<img src="images/draw-certified.png" alt="A certified drawing" width="360">

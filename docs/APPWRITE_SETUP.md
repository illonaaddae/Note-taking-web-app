# Appwrite Setup: Notes Collection Permissions

Note privacy is enforced **server-side** by Appwrite document permissions.
The web client additionally scopes listed notes to documents that grant read
to the current user explicitly, so notes another user made readable to
`any`/`users` never appear in someone else's dashboard; this is display
scoping, not the access control. The collection must therefore be configured as
below, or every signed-in user can read (and possibly edit or delete) every
other user's notes.

## Required settings for `notesdb` / `notes`

In the Appwrite Console, open **Databases → notesdb → notes → Settings**:

1. **Document Security**: **Enabled**.
2. **Permissions** (collection level):

   | Role                  | Create | Read | Update | Delete |
   | --------------------- | :----: | :--: | :----: | :----: |
   | `Users` (any account) |   ✅   |  ❌  |   ❌   |   ❌   |
   | `Any` / `Guests`      |   ❌   |  ❌  |   ❌   |   ❌   |

   Remove every collection-level **Read**, **Update** and **Delete** grant for
   `Any`, `Guests` and `Users`. Keep only **Create** for `Users`.

With these settings, each note is only accessible through the document-level
permissions set when it is created (`createNote` in `scripts/appwrite.js` and
`seedData` in `scripts/seedData.js`):

```js
Permission.read(Role.user(user.$id)),
Permission.update(Role.user(user.$id)),
Permission.delete(Role.user(user.$id)),
```

## Verify

1. Sign in as user A and create a note; copy its ID.
2. Sign in as user B (another browser profile) and run in the DevTools console:

   ```js
   const { Client, Databases } = Appwrite;
   const client = new Client()
     .setEndpoint("https://fra.cloud.appwrite.io/v1")
     .setProject("69430f2d001f367e2aca");
   const db = new Databases(client);
   (await db.listDocuments("notesdb", "notes")).documents; // only B's notes
   await db.getDocument("notesdb", "notes", "<A's note ID>"); // 404 / 401
   ```

`listDocuments` must return only user B's notes, and `getDocument` on user A's
note must fail.

## Note on shared links

`shared.html?note=<id>` reads a note with `getDocument`. With the settings
above, a shared link only opens for the note's owner. Making a note readable by
others requires granting read on that specific document (e.g.
`Permission.read(Role.any())` when the owner chooses to share it), never a
collection-level read grant.

/**
 * Appwrite Configuration and Database Operations
 * This module handles all interactions with Appwrite cloud database
 */

// Appwrite SDK is loaded via CDN in index.html
// We access it through the global 'Appwrite' object

// ============================================
// CONFIGURATION
// ============================================

const CONFIG = {
  endpoint: "https://fra.cloud.appwrite.io/v1",
  projectId: "69430f2d001f367e2aca",
  databaseId: "notesdb",
  collectionId: "notes",
};

// ============================================
// INITIALIZE APPWRITE CLIENT
// ============================================

let client;
let databases;
let account;

/**
 * Initialize the Appwrite client
 * Must be called after the SDK is loaded
 */
export async function initAppwrite() {
  // Access the Appwrite SDK from the global scope (loaded via CDN)
  const { Client, Databases, Account } = window.Appwrite;

  client = new Client();
  client.setEndpoint(CONFIG.endpoint).setProject(CONFIG.projectId);

  databases = new Databases(client);
  account = new Account(client);

  // Ping the Appwrite server to verify the setup
  try {
    const ping = await client.ping();
    console.log("✅ Appwrite connection verified:", ping);
  } catch (error) {
    console.error("❌ Appwrite ping failed:", error.message);
    console.log(
      "Make sure you've added 'localhost' and '127.0.0.1' as Web platforms in Appwrite Console → Settings → Platforms"
    );
  }

  console.log("Appwrite initialized successfully!");
}

/**
 * Get the initialized Appwrite client
 * @returns {Object} - The Appwrite client instance
 */
export function getClient() {
  return client;
}

// ============================================
// AUTHENTICATION
// ============================================

/**
 * Get current logged in user
 * @returns {Promise<Object|null>} - User object or null
 */
export async function getCurrentUser() {
  try {
    const user = await account.get();
    return user;
  } catch (error) {
    // User is not logged in - this is not an error, just return null
    return null;
  }
}

/**
 * Logout the current user
 * @returns {Promise<boolean>} - True if successful
 */
export async function logout() {
  try {
    await account.deleteSession("current");
    return true;
  } catch (error) {
    console.error("Logout error:", error);
    return false;
  }
}

/**
 * Update user's password
 * @param {string} newPassword - New password
 * @param {string} oldPassword - Current password
 * @returns {Promise<boolean>} - True if successful
 */
export async function updatePassword(newPassword, oldPassword) {
  try {
    await account.updatePassword(newPassword, oldPassword);
    return true;
  } catch (error) {
    console.error("Update password error:", error);
    throw error;
  }
}

// ============================================
// NOTES CRUD OPERATIONS
// ============================================

const PAGE_SIZE = 100;

/**
 * Transform an Appwrite document to our note format
 * @param {Object} doc - Appwrite document
 * @returns {Object} - Note object
 */
function toNote(doc) {
  return {
    id: doc.$id,
    title: doc.title,
    content: doc.content || "",
    tags: doc.tags || [],
    archived: doc.archived || false,
    createdAt: doc.$createdAt,
    updatedAt: doc.$updatedAt,
  };
}

/**
 * List the current user's own note documents.
 * Access control is enforced by Appwrite document-level permissions
 * (Document Security on the notes collection). Appwrite can still return
 * notes another user made readable to `any`/`users`, so results are scoped
 * to documents granting read to this user explicitly.
 * @param {Object} user - Current Appwrite user
 * @param {Array} queries - Extra Appwrite queries (filters/order)
 * @returns {Promise<Array>} - Array of Appwrite documents
 */
async function listUserNoteDocuments(user, queries = []) {
  const { Query } = window.Appwrite;
  const documents = [];
  let cursor = null;

  while (true) {
    const pageQueries = [...queries, Query.limit(PAGE_SIZE)];
    if (cursor) pageQueries.push(Query.cursorAfter(cursor));

    const response = await databases.listDocuments(
      CONFIG.databaseId,
      CONFIG.collectionId,
      pageQueries
    );

    documents.push(...response.documents);
    if (response.documents.length < PAGE_SIZE) break;
    cursor = response.documents[response.documents.length - 1].$id;
  }

  const ownerRead = `read("user:${user.$id}")`;
  return documents.filter((doc) => doc.$permissions?.includes(ownerRead));
}

/**
 * Get all notes from Appwrite database for the current user
 * @returns {Promise<Array>} - Array of note objects belonging to current user
 */
export async function getAllNotes() {
  try {
    const { Query } = window.Appwrite;

    const user = await getCurrentUser();
    if (!user) {
      console.error("No user logged in, cannot fetch notes");
      return [];
    }

    const documents = await listUserNoteDocuments(user, [
      Query.orderDesc("$createdAt"),
    ]);

    return documents.map(toNote);
  } catch (error) {
    console.error("Error fetching notes:", error);
    return [];
  }
}

/**
 * Create a new note in Appwrite
 * @param {Object} note - Note object with title, content, tags
 * @returns {Promise<Object>} - Created note object
 */
export async function createNote(note) {
  try {
    const { ID, Permission, Role } = window.Appwrite;

    // Get current user to associate note with them
    const user = await getCurrentUser();
    if (!user) {
      throw new Error("No user logged in, cannot create note");
    }

    const response = await databases.createDocument(
      CONFIG.databaseId,
      CONFIG.collectionId,
      ID.unique(),
      {
        // Use space character as placeholder for empty title (title is required in schema)
        // UI will show "Enter a title..." placeholder via CSS when title is whitespace-only
        title: note.title?.trim() || " ",
        content: note.content || "",
        tags: note.tags || [],
        archived: note.archived || false,
      },
      [
        // Set document-level permissions - only this user can access this note
        Permission.read(Role.user(user.$id)),
        Permission.update(Role.user(user.$id)),
        Permission.delete(Role.user(user.$id)),
      ]
    );

    return {
      id: response.$id,
      title: response.title,
      content: response.content,
      tags: response.tags,
      archived: response.archived,
      createdAt: response.$createdAt,
      updatedAt: response.$updatedAt,
    };
  } catch (error) {
    console.error("Error creating note:", error);
    throw error;
  }
}

/**
 * Update an existing note in Appwrite
 * @param {string} noteId - The note ID to update
 * @param {Object} updates - Object with fields to update
 * @returns {Promise<Object>} - Updated note object
 */
export async function updateNote(noteId, updates) {
  try {
    const response = await databases.updateDocument(
      CONFIG.databaseId,
      CONFIG.collectionId,
      noteId,
      {
        ...(updates.title !== undefined && { title: updates.title }),
        ...(updates.content !== undefined && { content: updates.content }),
        ...(updates.tags !== undefined && { tags: updates.tags }),
        ...(updates.archived !== undefined && { archived: updates.archived }),
      }
    );

    return {
      id: response.$id,
      title: response.title,
      content: response.content,
      tags: response.tags,
      archived: response.archived,
      createdAt: response.$createdAt,
      updatedAt: response.$updatedAt,
    };
  } catch (error) {
    console.error("Error updating note:", error);
    throw error;
  }
}

/**
 * Delete a note from Appwrite
 * @param {string} noteId - The note ID to delete
 * @returns {Promise<boolean>} - True if deleted successfully
 */
export async function deleteNote(noteId) {
  try {
    await databases.deleteDocument(
      CONFIG.databaseId,
      CONFIG.collectionId,
      noteId
    );
    return true;
  } catch (error) {
    console.error("Error deleting note:", error);
    throw error;
  }
}

/**
 * Toggle archive status of a note
 * @param {string} noteId - The note ID
 * @param {boolean} archived - New archive status
 * @returns {Promise<Object>} - Updated note object
 */
export async function archiveNote(noteId, archived) {
  return updateNote(noteId, { archived });
}

/**
 * Get a single note by ID
 * @param {string} noteId - The note ID
 * @returns {Promise<Object>} - Note object
 */
export async function getNote(noteId) {
  try {
    const response = await databases.getDocument(
      CONFIG.databaseId,
      CONFIG.collectionId,
      noteId
    );

    return {
      id: response.$id,
      title: response.title,
      content: response.content,
      tags: response.tags,
      archived: response.archived,
      createdAt: response.$createdAt,
      updatedAt: response.$updatedAt,
    };
  } catch (error) {
    console.error("Error fetching note:", error);
    throw error;
  }
}

/**
 * Search notes by title or content
 * @param {string} query - Search query
 * @returns {Promise<Array>} - Array of matching notes
 */
export async function searchNotes(query) {
  try {
    const { Query } = window.Appwrite;

    const user = await getCurrentUser();
    if (!user) {
      console.error("No user logged in, cannot search notes");
      return [];
    }

    const documents = await listUserNoteDocuments(user, [
      Query.or([
        Query.contains("title", query),
        Query.contains("content", query),
      ]),
      Query.orderDesc("$createdAt"),
    ]);

    return documents.map(toNote);
  } catch (error) {
    console.error("Error searching notes:", error);
    // Fallback: return all notes and filter client-side
    const allNotes = await getAllNotes();
    const lowerQuery = query.toLowerCase();
    return allNotes.filter(
      (note) =>
        note.title.toLowerCase().includes(lowerQuery) ||
        note.content.toLowerCase().includes(lowerQuery)
    );
  }
}

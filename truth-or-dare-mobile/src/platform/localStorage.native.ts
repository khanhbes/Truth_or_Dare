// Gives iOS and Android a synchronous `localStorage` (backed by SQLite), so the
// code shared with the web can read and write it exactly as it does in a browser.
// Import this before anything that reads `localStorage` while its module loads.
import 'expo-sqlite/localStorage/install';

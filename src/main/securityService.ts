/**
 * Placeholder security boundary.
 *
 * In a real system this is where you'd encrypt/decrypt message bodies
 * (e.g., AES-GCM) using keys derived per chat/user, and store only
 * ciphertext in SQLite.
 *
 * For this assessment, encrypt/decrypt are identity functions to keep:
 * - substring search (LIKE '%q%') working
 * - behavior easy to inspect
 */
export const SecurityService = {
  encrypt(plaintext: string): string {
    return plaintext
  },
  decrypt(ciphertext: string): string {
    return ciphertext
  }
}

export interface Users {
  rename(userId: string, name: string): Promise<void>;
  /** Removes the user and, by cascade, their sessions, logins and subscription row. */
  delete(userId: string): Promise<void>;
}

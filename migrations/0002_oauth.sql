-- Sign in with Google / Apple: one row per provider identity, linked to a user.
CREATE TABLE oauth_accounts (
  provider TEXT NOT NULL CHECK (provider IN ('google', 'apple')),
  subject TEXT NOT NULL,          -- the provider's stable user id (id_token "sub")
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email TEXT,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (provider, subject)
);
CREATE INDEX oauth_accounts_user ON oauth_accounts(user_id);

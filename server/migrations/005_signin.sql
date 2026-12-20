CREATE TABLE external_identities (
    provider TEXT NOT NULL, subject TEXT NOT NULL,
    user TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
    PRIMARY KEY(provider, subject), UNIQUE(provider, user)
);
CREATE TABLE signin_nonces (
    digest TEXT PRIMARY KEY, device TEXT NOT NULL, expires INTEGER NOT NULL
);
CREATE INDEX signin_nonce_expiry ON signin_nonces(expires);

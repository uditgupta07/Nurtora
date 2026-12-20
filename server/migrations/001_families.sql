-- Keys are opaque random values. Cross-family writes are also checked in services.
CREATE TABLE users (
 id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
 password TEXT, verified INTEGER NOT NULL DEFAULT 0, demo INTEGER NOT NULL,
 enabled INTEGER NOT NULL DEFAULT 1, preferences TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(preferences)),
 active_family TEXT REFERENCES families ON DELETE SET NULL, created INTEGER NOT NULL
);
CREATE TABLE families (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, owner TEXT NOT NULL UNIQUE REFERENCES users ON DELETE CASCADE
);
CREATE TABLE members (
 family TEXT NOT NULL REFERENCES families ON DELETE CASCADE,
 user TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
 role TEXT NOT NULL CHECK(role IN ('owner','parent','viewer','caregiver')), expires TEXT,
 PRIMARY KEY(family,user)
);
CREATE INDEX member_access ON members(user,expires);
CREATE TABLE consent_events (
 id INTEGER PRIMARY KEY, user TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
 purpose TEXT NOT NULL, version TEXT NOT NULL, granted INTEGER NOT NULL, created INTEGER NOT NULL
);
CREATE TABLE sessions (
 digest TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users ON DELETE CASCADE, expires INTEGER NOT NULL
);
CREATE INDEX session_expiration ON sessions(expires);
CREATE INDEX session_user ON sessions(user);
CREATE TABLE challenges (
 user TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
 purpose TEXT NOT NULL CHECK(purpose IN ('verify','reset')),
 digest TEXT NOT NULL, expires INTEGER NOT NULL, PRIMARY KEY(user,purpose)
);
CREATE TABLE invitations (
 digest TEXT PRIMARY KEY, family TEXT NOT NULL REFERENCES families ON DELETE CASCADE,
 role TEXT NOT NULL CHECK(role IN ('parent','viewer','caregiver')), expires TEXT, valid_until INTEGER NOT NULL
);
CREATE TABLE children (
 id TEXT PRIMARY KEY, family TEXT NOT NULL REFERENCES families ON DELETE CASCADE,
 name TEXT NOT NULL, dob TEXT NOT NULL, profile TEXT NOT NULL CHECK(json_valid(profile))
);
CREATE INDEX children_family ON children(family);
CREATE TABLE allergies (
 child TEXT NOT NULL REFERENCES children ON DELETE CASCADE, name TEXT NOT NULL COLLATE NOCASE,
 PRIMARY KEY(child,name)
);
-- Single child-scoped timeline, avoiding parallel tables with incompatible time and permission semantics.
CREATE TABLE records (
 id TEXT PRIMARY KEY, child TEXT NOT NULL REFERENCES children ON DELETE CASCADE,
 user TEXT REFERENCES users ON DELETE SET NULL,
 kind TEXT NOT NULL, at TEXT NOT NULL, title TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data))
);
CREATE INDEX timeline ON records(child,at DESC);
CREATE INDEX type_lookup ON records(child,kind,at DESC);
CREATE INDEX record_author ON records(user,kind);
CREATE TABLE messages (
 id TEXT PRIMARY KEY, child TEXT NOT NULL REFERENCES children ON DELETE CASCADE,
 user TEXT NOT NULL REFERENCES users ON DELETE CASCADE, at TEXT NOT NULL,
 question TEXT NOT NULL, answer TEXT NOT NULL CHECK(json_valid(answer)), mode TEXT NOT NULL, style TEXT NOT NULL,
 language TEXT NOT NULL, saved INTEGER NOT NULL DEFAULT 0, feedback TEXT NOT NULL DEFAULT ''
);
CREATE INDEX private_threads ON messages(user,child,at DESC);
CREATE TABLE subscriptions (
 family TEXT PRIMARY KEY REFERENCES families ON DELETE CASCADE,
 plan TEXT NOT NULL CHECK(plan IN ('Free','Premium','Family')),
 cycle TEXT NOT NULL CHECK(cycle IN ('monthly','annual')), changed INTEGER NOT NULL
);
CREATE TABLE audit (
 id INTEGER PRIMARY KEY, actor TEXT REFERENCES users ON DELETE SET NULL,
 action TEXT NOT NULL, created INTEGER NOT NULL
);
CREATE TABLE limits (
 bucket TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL
);
CREATE INDEX limits_expiry ON limits(expires);
CREATE TABLE reviews (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, url TEXT NOT NULL,
 category TEXT NOT NULL, audience TEXT NOT NULL, draft TEXT NOT NULL, status TEXT NOT NULL,
 reviewer TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', updated INTEGER NOT NULL
);
CREATE TABLE review_history (
 id INTEGER PRIMARY KEY, item TEXT NOT NULL REFERENCES reviews, status TEXT NOT NULL,
 reviewer TEXT NOT NULL, note TEXT NOT NULL, created INTEGER NOT NULL
);
CREATE TABLE flags (key TEXT PRIMARY KEY, enabled INTEGER NOT NULL);
INSERT INTO flags VALUES ('external_ai',1),('new_invites',1),('demo_access',1);

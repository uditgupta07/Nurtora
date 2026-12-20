-- One timer per child, independent of who is signed in or currently helping.
CREATE TABLE active_sleep (
 child TEXT PRIMARY KEY REFERENCES children ON DELETE CASCADE,
 id TEXT NOT NULL UNIQUE,
 started TEXT NOT NULL,
 label TEXT NOT NULL CHECK(label IN ('Nap','Night sleep')),
 author TEXT REFERENCES users ON DELETE SET NULL
);

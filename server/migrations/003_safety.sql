CREATE TABLE incident_actions (
 message TEXT PRIMARY KEY REFERENCES messages ON DELETE CASCADE,
 status TEXT NOT NULL CHECK(status IN ('triaged','closed','open')),
 changed INTEGER NOT NULL
);

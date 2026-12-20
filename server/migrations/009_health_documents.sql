-- No filenames or patient labels in the searchable index.
CREATE TABLE document_store (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1), proof BLOB NOT NULL
);
CREATE TABLE health_documents (
 id TEXT PRIMARY KEY,
 child TEXT NOT NULL REFERENCES children ON DELETE CASCADE,
 metadata BLOB NOT NULL,
 content BLOB NOT NULL
);
CREATE INDEX documents_by_child ON health_documents(child);

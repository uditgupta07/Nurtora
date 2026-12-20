-- NULL preserves the existing full shared-care grant. An empty array shares
-- no timeline categories. Parent and owner roles retain their existing access.
ALTER TABLE members ADD COLUMN categories TEXT CHECK(categories IS NULL OR (json_valid(categories) AND json_type(categories)='array'));
ALTER TABLE invitations ADD COLUMN categories TEXT CHECK(categories IS NULL OR (json_valid(categories) AND json_type(categories)='array'));

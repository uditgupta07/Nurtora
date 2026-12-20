-- Removing a scoped child revokes the grant. It must never widen to all children.
ALTER TABLE members ADD COLUMN scope TEXT REFERENCES children(id) ON DELETE CASCADE;
ALTER TABLE invitations ADD COLUMN scope TEXT REFERENCES children(id) ON DELETE CASCADE;
CREATE INDEX grant_scope ON members(scope);
CREATE INDEX invite_scope ON invitations(scope);

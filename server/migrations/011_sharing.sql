-- Keep the original scoped child as a foreign key, including its fail-closed cascade.
ALTER TABLE members ADD COLUMN siblings TEXT NOT NULL DEFAULT '[]';
ALTER TABLE invitations ADD COLUMN siblings TEXT NOT NULL DEFAULT '[]';
ALTER TABLE invitations ADD COLUMN public_id TEXT;
UPDATE invitations SET public_id=lower(hex(randomblob(16)));
CREATE UNIQUE INDEX invitation_management ON invitations(public_id);
ALTER TABLE members ADD COLUMN grant_id TEXT;
ALTER TABLE users ADD COLUMN settings_version INTEGER NOT NULL DEFAULT 0;
CREATE TRIGGER settings_changed AFTER UPDATE OF name, preferences ON users
BEGIN
    UPDATE users SET settings_version=settings_version+1 WHERE id=NEW.id;
END;

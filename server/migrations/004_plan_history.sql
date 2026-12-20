ALTER TABLE subscriptions ADD COLUMN coupon TEXT NOT NULL DEFAULT '';
ALTER TABLE subscriptions ADD COLUMN trialEnds TEXT;
CREATE TABLE plan_changes (
 id INTEGER PRIMARY KEY,
 family TEXT NOT NULL REFERENCES families ON DELETE CASCADE,
 plan TEXT NOT NULL, cycle TEXT NOT NULL, coupon TEXT NOT NULL,
 trialEnds TEXT, at TEXT NOT NULL
);
CREATE INDEX family_plan_history ON plan_changes(family,id DESC);

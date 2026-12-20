-- In local mode restrict reset code preview to the browser used for signup.
CREATE TABLE signup_devices (
 user TEXT PRIMARY KEY REFERENCES users ON DELETE CASCADE,
 digest TEXT NOT NULL,
 expires INTEGER NOT NULL
);

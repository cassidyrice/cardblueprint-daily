-- Lifetime free sample questions used before subscribing (never reset by clearing chat history).
ALTER TABLE users ADD COLUMN free_used INTEGER NOT NULL DEFAULT 0;

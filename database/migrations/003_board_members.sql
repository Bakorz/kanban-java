-- Apply after 001 and 002 with the migration authority. Existing boards remain private.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

CREATE TABLE kanban.board_members (
    board_id uuid NOT NULL REFERENCES kanban.boards(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    PRIMARY KEY (board_id, user_id)
);
CREATE INDEX board_members_user_id_idx ON kanban.board_members(user_id, board_id);

-- Every membership is an editor. Ownership remains in boards.owner_id.
-- The service disallows adding the owner; the FK checks account existence without auth SELECT.
ALTER TABLE kanban.board_members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON kanban.board_members FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON kanban.board_members TO kanban_runtime;
CREATE POLICY backend_access ON kanban.board_members TO kanban_runtime USING (true) WITH CHECK (true);

INSERT INTO kanban.schema_migrations(version) VALUES ('003_board_members');
COMMIT;

-- Append-only audit (FR-904, NFR-012, ARCHITECTURE 7.5): the runtime role keeps INSERT/SELECT from the default
-- privileges in infra/postgres/init/02-database.sql and loses UPDATE/DELETE. The owner role still can; the hash chain
-- (proposal) is what would detect that.
REVOKE UPDATE, DELETE, TRUNCATE ON "audit_events" FROM liver_care_app;

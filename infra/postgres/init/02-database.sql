-- Per-database part of the role setup (01-cluster.sql creates the roles). Docker init runs it on `liver_care`;
-- apps/api `test:int` runs it on each throwaway test database, so both get the same grants.
-- GRANT ... ON DATABASE takes no expression, hence format() for current_database().
DO $$
BEGIN
  EXECUTE format('GRANT CONNECT ON DATABASE %I TO liver_care_owner, liver_care_app', current_database());
  -- drizzle-kit migrate creates its journal schema (`drizzle`) on first run.
  EXECUTE format('GRANT CREATE ON DATABASE %I TO liver_care_owner', current_database());
END
$$;
ALTER SCHEMA public OWNER TO liver_care_owner;
GRANT USAGE ON SCHEMA public TO liver_care_app;

ALTER DEFAULT PRIVILEGES FOR ROLE liver_care_owner IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO liver_care_app;
ALTER DEFAULT PRIVILEGES FOR ROLE liver_care_owner IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO liver_care_app;

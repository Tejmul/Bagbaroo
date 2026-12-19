-- Local databases. The API connects as travel_api, which can read and write rows but cannot change the schema.
-- Migrations run as the owner (travel). Mirrors SECURITY.md section 11.
CREATE ROLE travel_api LOGIN PASSWORD 'travel_api_local_only';
CREATE DATABASE travel_test OWNER travel;

\connect travel
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO travel_api;
ALTER DEFAULT PRIVILEGES FOR ROLE travel IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO travel_api;
ALTER DEFAULT PRIVILEGES FOR ROLE travel IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO travel_api;

\connect travel_test
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO travel_api;
ALTER DEFAULT PRIVILEGES FOR ROLE travel IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO travel_api;
ALTER DEFAULT PRIVILEGES FOR ROLE travel IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO travel_api;

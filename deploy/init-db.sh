#!/bin/sh
# First start of the database only. The API connects as travel_api, which can read and write rows but cannot change
# the schema; migrations run as the owner (travel). Mirrors backend/docker/init-db.sql and SECURITY.md section 11.
set -e
psql -v ON_ERROR_STOP=1 --username travel --dbname travel -v api_password="$DB_API_PASSWORD" <<'SQL'
CREATE ROLE travel_api LOGIN PASSWORD :'api_password';
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO travel_api;
ALTER DEFAULT PRIVILEGES FOR ROLE travel IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO travel_api;
ALTER DEFAULT PRIVILEGES FOR ROLE travel IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO travel_api;
SQL

-- ==============================================================================
-- RECUSSIST - Oracle 21c Pluggable Database (XEPDB1) User Provisioning Script
-- Run as SYSDBA against the target PDB (XEPDB1).
-- Usage in SQL*Plus:
--   sqlplus / as sysdba @database/01_create_user.sql "<YOUR_STRONG_PASSWORD>"
-- ==============================================================================

ALTER SESSION SET CONTAINER = XEPDB1;

DEFINE app_password = '&1'

CREATE USER RECUSSIST IDENTIFIED BY "&app_password"
    DEFAULT TABLESPACE USERS
    TEMPORARY TABLESPACE TEMP
    QUOTA UNLIMITED ON USERS;

GRANT CREATE SESSION TO RECUSSIST;
GRANT CREATE TABLE TO RECUSSIST;
GRANT CREATE SEQUENCE TO RECUSSIST;
GRANT CREATE VIEW TO RECUSSIST;
GRANT CREATE PROCEDURE TO RECUSSIST;
GRANT CREATE TRIGGER TO RECUSSIST;

UNDEFINE app_password
EXIT;

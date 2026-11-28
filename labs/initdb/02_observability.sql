-- Used by the observability week (obs-w20): separate "shop" database with
-- pg_stat_statements. Runs once, when the data volume is first created.
CREATE DATABASE shop;
\connect shop
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;

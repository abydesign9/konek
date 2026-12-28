-- No keys or balances. Actual orders require production credentials, the
-- airtime release flag and the vendor availability checks.
INSERT INTO vendors(id,kind,priority,healthy,enabled,config)
VALUES ('vtpass','vtu',50,true,true,'{"services":["airtime"],"provider":"vtpass"}')
ON CONFLICT (id) DO NOTHING;

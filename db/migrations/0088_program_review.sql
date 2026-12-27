INSERT INTO admin_permissions (key,type_key,label)
VALUES ('programs.review','support','Review community applications and export applicant lists')
ON CONFLICT (key) DO NOTHING;
INSERT INTO admin_role_permissions (role_name,permission_key)
VALUES ('super_admin','programs.review') ON CONFLICT DO NOTHING;

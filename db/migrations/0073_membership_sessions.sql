-- Existing sessions are account-wide. Invalidate them on removal or role change
-- alongside 0067's grant, batch and scheduled instruction invalidation.
CREATE FUNCTION end_changed_member_sessions() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM sessions WHERE user_id=OLD.user_id;
  RETURN NEW;
END $$;
CREATE TRIGGER end_changed_member_sessions AFTER UPDATE OF status,role ON business_team_members
 FOR EACH ROW WHEN (OLD.status='active' AND (NEW.status IS DISTINCT FROM OLD.status OR NEW.role IS DISTINCT FROM OLD.role))
 EXECUTE FUNCTION end_changed_member_sessions();

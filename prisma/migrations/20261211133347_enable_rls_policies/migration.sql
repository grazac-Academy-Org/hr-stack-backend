DO $$
DECLARE
  tbl TEXT;
  tenant_tables TEXT[] := ARRAY[
    'Role',
    'WorkspaceMember',
    'Invite',
    'Employee',
    'LeaveRequest',
    'OnboardingChecklist',
    'Document',
    'CheckIn',
    'Survey'
  ];
BEGIN
  FOREACH tbl IN ARRAY tenant_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON %I;', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON %I
       USING ("workspaceId" = NULLIF(current_setting(''app.current_workspace_id'', true), ''''))
       WITH CHECK ("workspaceId" = NULLIF(current_setting(''app.current_workspace_id'', true), ''''));',
      tbl
    );
  END LOOP;
END $$;

ALTER TABLE "Workspace" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Workspace" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS workspace_isolation_policy ON "Workspace";
CREATE POLICY workspace_isolation_policy ON "Workspace"
  USING ("id" = NULLIF(current_setting('app.current_workspace_id', true), ''))
  WITH CHECK ("id" = NULLIF(current_setting('app.current_workspace_id', true), ''));
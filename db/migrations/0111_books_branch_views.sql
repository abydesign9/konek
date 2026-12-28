-- Per-member preferences have no effect on permissions or other workspaces.
CREATE TABLE business_books.branch_views(
 company uuid, branch uuid, actor uuid REFERENCES users, layout text NOT NULL CHECK(layout IN ('List','Grid')),
 muted text[] NOT NULL DEFAULT '{}',version int NOT NULL DEFAULT 1,PRIMARY KEY(company,branch,actor),
 FOREIGN KEY(company,branch) REFERENCES business_books.units(company,id));
REVOKE ALL ON business_books.branch_views FROM PUBLIC;
ALTER TABLE business_books.branch_views ENABLE ROW LEVEL SECURITY;

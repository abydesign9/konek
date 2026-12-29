"""Inventory App Router entry points without importing application code."""
from pathlib import Path
import csv,io,re,sys
root=Path(__file__).resolve().parents[1]
base=root/'src/app'
dest=root/'docs/konek-business/32-entry-points.csv'
out=io.StringIO()
writer=csv.writer(out,lineterminator='\n')
writer.writerow('route method source owner class boundary authority validation write retry budget proof dependency'.split())
details={
'/api/business/payment-tests':('40 writes/min','typed action, revision and test method','Business session, isolated test snapshot','demo/workflows.integration'),
'/api/auth/login':('network 30/15m and account 8/15m','8 KiB','password and product verification','auth/personal.integration'),
'/api/admin/login':('network 15/15m and account 5/15m','8 KiB','staff login with factor','admin/enrollment.integration plus earlier Preview'),
'/api/business/books':('1200/min service and actor 120 reads or 60 writes/min','2.9 MB streaming cap','session and Books role','books/booksRoutes.integration'),
'/api/v1/business/books/records':('network 120/min key 60/min tenant 300/min','page 1–9999 and explicit resource','sandbox key plus current owner and plan scope','books/workspaceFixture.integration'),
'/api/v1/business/books/invoices':('network 120/min key 60/min tenant 300/min','page 1–9999','sandbox key plus active owner grant','books/booksRoutes.integration'),
'/api/review-invoice':('network 30/min and link 60/min','512 bytes','link and optional session','books/booksRoutes.integration'),
'/api/review-quote':('network 30/min and link 60/min','512 bytes','quote link','books/booksRoutes.integration')}
for file in sorted([*base.rglob('route.ts'),*base.rglob('page.tsx'),root/'public/sw.js']):
 s=file.read_text()
 page=file.name=='page.tsx'
 route='/'+str(file.parent.relative_to(base)).replace('.','') if file.is_relative_to(base) else 'PWA'
 methods=['GET'] if page else ['install','activate','fetch','push','notificationclick'] if route=='PWA' else sorted(set(re.findall(r'\b(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)\b', '\n'.join(l for l in s.splitlines() if 'export ' in l)))) or ['REVIEW']
 owner='Admin' if '/admin' in route else 'Business' if '/business' in route else 'Platform'
 category='UI' if page else 'callback' if '/webhooks/' in route else 'scheduled' if '/cron/' in route or route=='/api/keepalive' else 'partner' if '/v1/' in route else 'worker' if route=='PWA' else 'HTTP'
 signals=lambda terms:', '.join(x for x in terms if x in s) or 'unverified'
 budget,validation,auth,test=details.get(route,(signals(['checkRateLimit','consume']),signals(['safeParse','parse','validate']),signals(['getSessionUserId','requireAdmin','requireVerifiedBusiness','requirePermission','CRON_SECRET']),'unmapped'))
 for method in methods:
  writer.writerow([route,method,str(file.relative_to(root)),owner,category,'workspace' if owner=='Business' else 'staff' if owner=='Admin' else 'review',auth,validation,signals(['withTransaction','query(','command(']),signals(['Idempotency-Key','idempotencyKey']),budget,test,'verify transitive guards and host limits'])
if '--check' in sys.argv:
 if not dest.exists() or dest.read_text()!=out.getvalue():sys.exit('Review changed routes and regenerate inventory')
else:dest.write_text(out.getvalue())

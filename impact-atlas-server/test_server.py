import tempfile, unittest
from pathlib import Path
from server import create_app
class AtlasTest(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.app=create_app(Path(self.tmp.name)/"test.sqlite3",secret="test-secret-which-is-longer-than-thirty-two",local=True)
        self.app.add_atlas_user("admin-test","SyntheticPassword12","Administrator")
        self.app.add_atlas_user("entry-test","SyntheticPassword12","Data Entry","Kenya")
        self.app.add_atlas_user("manager-test","SyntheticPassword12","Country Manager","Kenya")
        self.app.add_atlas_user("viewer-test","SyntheticPassword12","Viewer","Kenya")
        self.app.add_atlas_user("other-test","SyntheticPassword12","Country Manager","Zambia")
    def tearDown(self):self.tmp.cleanup()
    def login(self,name):
        c=self.app.test_client()
        t=c.get("/api/session").json["csrf"]
        r=c.post("/api/login",json={"username":name,"password":"SyntheticPassword12"},headers={"X-CSRF-Token":t})
        self.assertEqual(r.status_code,200)
        return c,{"X-CSRF-Token":r.json["csrf"]}
    def test_workflow(self):
        c,h=self.login("entry-test")
        m,mh=self.login("manager-test")
        v,vh=self.login("viewer-test")
        o,oh=self.login("other-test")
        a,ah=self.login("admin-test")
        data={"id":"TEST-1","country":"Kenya","site":"Fictional site","period":"2026-12","indicator":"Example","target":10,"actual":9}
        self.assertEqual(c.post("/api/records",json=data).status_code,403)
        self.assertEqual(v.post("/api/records",json=data,headers=vh).status_code,403)
        self.assertEqual(o.post("/api/records",json=data,headers=oh).status_code,403)
        self.assertEqual(c.post("/api/records",json=data,headers=h).status_code,201)
        self.assertEqual(c.post("/api/records",json=data,headers=h).status_code,409)
        self.assertEqual(o.get("/api/records").json["records"],[])
        self.assertEqual(c.patch("/api/records/TEST-1",json={"action":"submit","version":1},headers=h).status_code,200)
        self.assertEqual(c.patch("/api/records/TEST-1",json={"action":"approve","version":2},headers=h).status_code,403)
        self.assertEqual(m.patch("/api/records/TEST-1",json={"action":"approve","version":1},headers=mh).status_code,409)
        self.assertEqual(m.patch("/api/records/TEST-1",json={"action":"return","version":2},headers=mh).status_code,200)
        self.assertEqual(c.patch("/api/records/TEST-1",json={"action":"edit","version":3,"target":10,"actual":10},headers=h).status_code,200)
        self.assertEqual(c.patch("/api/records/TEST-1",json={"action":"submit","version":4},headers=h).status_code,200)
        self.assertEqual(m.patch("/api/records/TEST-1",json={"action":"approve","version":5},headers=mh).status_code,200)
        self.assertEqual(a.get("/api/records").json["records"][0]["state"],"Approved")
        self.assertEqual(len(a.get("/api/audit").json["events"]),6)
        self.assertEqual(v.get("/api/audit").status_code,403)
        self.assertEqual(c.post("/api/logout",json={},headers=h).status_code,200)
        self.assertEqual(c.get("/api/records").status_code,403)
if __name__=="__main__":unittest.main()
